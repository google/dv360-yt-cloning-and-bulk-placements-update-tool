"""
Copyright 2025 Google LLC
Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    https://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
"""


import os
import io
import traceback
import uuid
import json
import tempfile
import datetime
import zipfile
from google.api_core import exceptions as google_exceptions
from google.cloud.firestore_v1.base_query import FieldFilter
from flask import current_app, jsonify, request, Blueprint, send_file, make_response
from google.cloud import storage, firestore, tasks_v2, bigquery
from zoneinfo import ZoneInfo  # Requires Python 3.9+ or `tzdata` package
import global_cache
from repo.campaign_repo import Placement, Telemetry
from repo.onboard_repo import OnboardService

from routes.decorator import timing_calculator

uploadApi = Blueprint('upload', __name__, url_prefix='/api/upload')

# ENV vars (set these in App Engine)
PROJECT_ID = os.environ.get("PROJECT_ID")
DATASET_ID = os.environ.get("DATASET_ID")
TABLE_NAME = os.environ.get("TABLE_NAME")
TASK_LOCATION = os.environ.get("TASK_LOCATION")
TASK_QUEUE = os.environ.get("TASK_QUEUE")
WORKER_URL = os.environ.get("WORKER_URL")
cloud_run_url = os.environ.get("CLOUD_RUN_URL")
SERVICE_ACCOUNT_EMAIL = os.environ.get("SERVICE_ACCOUNT_EMAIL")
PENDING_BUCKET = os.environ.get("PENDING_BUCKET")
SDF_JOBS_COLLECTION = os.environ.get("SDF_JOBS_COLLECTION")

UPLOAD_TRACKER_TABLE = f"{PROJECT_ID}.{DATASET_ID}.{TABLE_NAME}"
DAILY_UPLOAD_LIMIT = 15

# clients
storage_client = storage.Client(project=PROJECT_ID)
firestore_client = firestore.Client(project=PROJECT_ID)
tasks_client = tasks_v2.CloudTasksClient()
bigquery_client = bigquery.Client(project=PROJECT_ID)


def upload_to_gcs_pending(local_path: str, bucket_name: str, pending_dir: str, dest_name: str,
                          job_id: str, user_email: str, advertiser_id: int) -> str:
    bucket = storage_client.bucket(bucket_name)
    object_name = f"{pending_dir}/{job_id}__{dest_name}"
    blob = bucket.blob(object_name)
    # set content type & custom metadata before upload
    blob.content_type = "text/csv"
    blob.metadata = {
        "job_id": job_id,
        "user_email": user_email,
        "advertiser_id": str(advertiser_id)
    }
    blob.upload_from_filename(local_path)
    return f"gs://{bucket_name}/{object_name}"


def create_job_doc(user_email: str, advertiser_id: int, io_id: str, file_name: str, gcs_path: str,
                   operation_id: str) -> str:
    job_id = str(uuid.uuid4())
    doc_ref = firestore_client.collection(SDF_JOBS_COLLECTION).document(job_id)
    now = datetime.datetime.utcnow()
    initial_expire_at = now + datetime.timedelta(days=1)
    doc_ref.set({
        "operation_id": operation_id,
        "user_email": user_email,
        "advertiser_id": advertiser_id,
        "io_id": io_id,
        "file_name": file_name,
        "gcs_path": gcs_path,
        "status": "queued",
        "created_at": datetime.datetime.utcnow(),
        "started_at": None,
        "finished_at": None,
        "error_message": None,
        "expireAt": initial_expire_at
    })
    return job_id


def create_initial_task(job_ids_in_order: list) -> str:
    parent = tasks_client.queue_path(PROJECT_ID, TASK_LOCATION, TASK_QUEUE)
    payload = json.dumps({
        "job_ids_in_order": job_ids_in_order,
        "current_index": 0  # Start with the first job
    }).encode("utf-8")

    task = {
        "http_request": {
            "http_method": tasks_v2.HttpMethod.POST,
            "url": WORKER_URL,
            "headers": {"Content-Type": "application/json"},
            "body": payload
        },
        'dispatch_deadline': datetime.timedelta(minutes=30)
    }

    if SERVICE_ACCOUNT_EMAIL:
        task["http_request"]["oidc_token"] = {
            "service_account_email": SERVICE_ACCOUNT_EMAIL,
            "audience": cloud_run_url
        }

    response = tasks_client.create_task(parent=parent, task=task)
    return response.name


def check_and_update_upload_count(advertiser_id: int, files_to_add: int) -> bool:
    if not UPLOAD_TRACKER_TABLE:
        current_app.logger.warning("UPLOAD_TRACKER_TABLE not configured. Skipping daily limit check.")
        return True

    try:
        pacific_tz = ZoneInfo("America/Los_Angeles")
        quota_day = datetime.datetime.now(pacific_tz).date()

    except Exception as e:
        current_app.logger.error(
            f"Failed to determine authoritative quota date for US/Pacific time: {e}. Allowing upload to proceed.")
        return True

    query = f"""
        SELECT last_upload_date, upload_count
        FROM `{UPLOAD_TRACKER_TABLE}`
        WHERE advertiser_id = @adv_id
    """
    job_config = bigquery.QueryJobConfig(
        query_parameters=[bigquery.ScalarQueryParameter("adv_id", "INT64", advertiser_id)]
    )
    current_count = 0
    try:
        results = list(bigquery_client.query(query, job_config=job_config).result())
        if results:
            row = results[0]
            if row.last_upload_date == quota_day:
                current_count = row.upload_count or 0
    except google_exceptions.NotFound:
        current_app.logger.info(f"Tracker table '{UPLOAD_TRACKER_TABLE}' not found. Skipping limit check.")
        return True
    except Exception as e:
        current_app.logger.error(f"Failed to read upload count from BigQuery: {e}. Allowing upload.")
        return True

    if current_count + files_to_add > DAILY_UPLOAD_LIMIT:
        current_app.logger.warning(
            f"Advertiser {advertiser_id} has reached the daily upload limit of {DAILY_UPLOAD_LIMIT}.")
        return False

    merge_sql = f"""
        MERGE `{UPLOAD_TRACKER_TABLE}` T
        USING (
            SELECT @adv_id AS advertiser_id, @today AS last_upload_date, @files_to_add AS count_to_add
        ) S ON T.advertiser_id = S.advertiser_id
        -- If a record exists and the date matches, increment the count.
        WHEN MATCHED AND T.last_upload_date = @today THEN
            UPDATE SET upload_count = T.upload_count + S.count_to_add
        -- If a record exists but the date is old, this is the first upload of the new day.
        -- This is the "refresh" logic that resets the count.
        WHEN MATCHED AND T.last_upload_date <> @today THEN
            UPDATE SET upload_count = S.count_to_add, last_upload_date = @today
        -- If no record exists for the advertiser, insert a new one.
        WHEN NOT MATCHED THEN
            INSERT (advertiser_id, last_upload_date, upload_count)
            VALUES (S.advertiser_id, S.last_upload_date, S.count_to_add)
    """
    job_config = bigquery.QueryJobConfig(
        query_parameters=[
            bigquery.ScalarQueryParameter("adv_id", "INT64", advertiser_id),
            bigquery.ScalarQueryParameter("today", "DATE", quota_day),
            bigquery.ScalarQueryParameter("files_to_add", "INT64", files_to_add),
        ]
    )
    try:
        bigquery_client.query(merge_sql, job_config=job_config).result()
        current_app.logger.info(f"Successfully updated upload count for advertiser {advertiser_id}.")
        return True
    except Exception as e:
        current_app.logger.error(f"Failed to update upload count in BigQuery: {e}. Allowing upload.")
        return True  # Fail open


@uploadApi.route("/job_status/<int:advertiser_id>/<string:io_id>", methods=["GET"])
@timing_calculator
def get_job_status(advertiser_id, io_id):
    """to check the status if user select the same io"""
    if not advertiser_id or not io_id:
        return jsonify({"error": "Missing advertiser_id or io_id"}), 400

    try:
        active_jobs_query = firestore_client.collection(SDF_JOBS_COLLECTION).where(
            filter=FieldFilter("advertiser_id", "==", advertiser_id)
        ).where(
            filter=FieldFilter("io_id", "==", io_id)
        ).where(
            filter=FieldFilter("status", "in", ["queued", "processing"])
        ).limit(1)
        if next(active_jobs_query.stream(), None):
            current_app.logger.info(f"Status check for IO {io_id}: A job is already in progress.")
            return jsonify({
                "status": "processing",
                "message": "A job for this Insertion Order is already in progress. Please wait for it to complete."
            }), 409
        else:
            return jsonify({"status": "ok", "message": "Ready for upload."}), 200

    except Exception as e:
        current_app.logger.error(f"Failed to query for active jobs for IO {io_id}: {e}")
        return jsonify({"error": "Could not verify job status. Please try again."}), 500


@uploadApi.route("/download_and_upload/<int:advertiser_id>", methods=["POST"])
@timing_calculator
def download_and_upload(advertiser_id):
    data = request.get_json()
    user_email = data.get("user_email")
    io_id = str(data.get("io_id") or "")
    operation_id = data.get("operationId")
    download_only = data.get("download_only", False)
    if not advertiser_id or not user_email or not operation_id:
        return jsonify({"error": "Missing advertiser_id or user_email"}), 400
    cache_key = global_cache.get_cache_key(advertiser_id, str(io_id), user_email)
    placement = Placement(user_email)
    temp_paths = {}

    try:
        buf = global_cache.get_cached_data(cache_key)
        if not buf:
            current_app.logger.info("Cache miss: downloading fresh SDF ZIP")
            final_zip = placement.download_sdf_and_modify_csv(advertiser_id, data)
            final_zip.seek(0)
        else:
            buf.seek(0)
            with zipfile.ZipFile(buf) as zf:
                csv_names = zf.namelist()
                if not csv_names:
                    raise Exception("No CSV found in cached ZIP")
                with zf.open(csv_names[0]) as csvf:
                    csv_text = io.StringIO(csvf.read().decode("utf-8"))
            final_zip = placement.modify_csv_new(csv_text, data.get('data', []), advertiser_id)
            final_zip.seek(0)

        zf = zipfile.ZipFile(final_zip, 'r')
        try:
            csv_files = [name for name in zf.namelist() if name.lower().endswith('.csv')]
            if not csv_files:
                raise Exception("No CSVs found in modified ZIP")
            num_files_in_request = len(csv_files)
            can_proceed = check_and_update_upload_count(
                advertiser_id=advertiser_id,
                files_to_add=num_files_in_request
            )
            if not can_proceed:
                final_zip.seek(0)
                current_app.logger.warning(
                    f"Advertiser {advertiser_id} has reached the daily upload limit. "
                    "Returning generated SDF for manual upload."
                )

                response = make_response(send_file(
                    final_zip,
                    mimetype='application/zip',
                    as_attachment=True,
                    download_name=f'modified_adgroup_sdf_{advertiser_id}_manual_upload.zip'
                ))
                response.status_code = 429
                error_message = (f"You have reached your daily SDF upload limit of {DAILY_UPLOAD_LIMIT} files. "
                                 "The generated SDF file is being downloaded for you to upload manually.")
                response.headers['X-Upload-Status'] = 'QuotaExceeded'
                response.headers['X-Upload-Message'] = error_message

                # Expose the custom headers so the frontend JavaScript can read them
                response.headers['Access-Control-Expose-Headers'] = 'X-Upload-Status, X-Upload-Message'

                return response

            def extract_seq(fname):
                base, _ = os.path.splitext(os.path.basename(fname))
                suffix = base.rsplit('_', 1)[-1]
                return int(suffix.replace('sdf', '')) if suffix.startswith('sdf') else 0

            csv_files.sort(key=extract_seq)

            for csv_name in csv_files:
                content = zf.read(csv_name)
                tmp = tempfile.NamedTemporaryFile(suffix=".csv", delete=False)
                tmp.write(content)
                tmp.flush()
                tmp.close()
                temp_paths[csv_name] = tmp.name
        finally:
            zf.close()

        timestamp = datetime.datetime.utcnow().strftime("%Y%m%d-%H%M%S")
        pending_dir = f"pending_SDF_{timestamp}"
        job_ids_in_order = []
        failed_jobs = []
        for csv_name, local_path in temp_paths.items():
            job_id = None
            try:
                job_id = create_job_doc(user_email, advertiser_id, io_id, csv_name, None, operation_id)
                dest_name = os.path.basename(csv_name)

                gs_path = upload_to_gcs_pending(local_path, PENDING_BUCKET, pending_dir, dest_name, job_id,
                                                user_email,
                                                advertiser_id)

                firestore_client.collection(SDF_JOBS_COLLECTION).document(job_id).update({"gcs_path": gs_path})
                job_ids_in_order.append(job_id)
            except Exception as e:
                error_msg = f"Failed during initial file preparation or GCS upload: {str(e)}"
                current_app.logger.error(f"Error processing {csv_name}: {error_msg}")
                failed_jobs.append({"file_name": csv_name, "error": error_msg})
                now = datetime.datetime.utcnow()
                initial_expire_at = now + datetime.timedelta(days=1)
                if job_id:
                    firestore_client.collection(SDF_JOBS_COLLECTION).document(job_id).update({
                        "status": "failed",
                        "error_message": error_msg,
                        "finished_at": now,
                        "expireAt": initial_expire_at
                    })
        if job_ids_in_order:
            try:
                task_name = create_initial_task(job_ids_in_order)
                current_app.logger.info(f"Started job chain with task {task_name} for {len(job_ids_in_order)} files.")
                return jsonify({
                    "status": "accepted",
                    "message": "Sequential upload process started.",
                    "job_ids": job_ids_in_order,
                    "initial_task_name": task_name
                }), 202
            except Exception as e:
                error_msg = f"Critical error: Failed to create Cloud Task to start the processing queue: {str(e)}"
                current_app.logger.error(error_msg)
                batch = firestore_client.batch()
                for job_id in job_ids_in_order:
                    job_ref = firestore_client.collection(SDF_JOBS_COLLECTION).document(job_id)
                    now = datetime.datetime.utcnow()
                    initial_expire_at = now + datetime.timedelta(days=1)
                    batch.update(job_ref, {
                        "status": "failed",
                        "error_message": "Failed to enqueue job for processing.",
                        "finished_at": now,
                        "expireAt": initial_expire_at
                    })
                batch.commit()
                return jsonify({"error": "Failed to start the upload process"}), 500
        else:
            if failed_jobs:
                return jsonify({
                    "status": "error",
                    "message": "All files failed during pre-processing. No jobs were started.",
                    "failures": failed_jobs
                }), 400
            return jsonify({"status": "no_files", "message": "No files to process."}), 200

    except Exception as e:
        current_app.logger.exception("download_and_upload failed")
        return jsonify({"error": str(e)}), 500

    finally:
        for path in temp_paths.values():
            try:
                if os.path.exists(path):
                    os.remove(path)
            except Exception:
                pass
        try:
            global_cache.cleanup_cache(cache_key)
        except Exception:
            pass


@uploadApi.route('/telemetry_placement', methods=['POST'])
@timing_calculator
def telemetry_placement():
    try:
        request_data = request.get_json()
        telemetry_data = request_data.get('details')

        onboard_instance = OnboardService()
        tel_obj = Telemetry(onboard_instance)

        result = tel_obj.load_telemetry_placement(telemetry_data)

        return jsonify(result), 200
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500
