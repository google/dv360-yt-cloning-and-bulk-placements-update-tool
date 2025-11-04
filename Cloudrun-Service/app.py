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

from flask import Flask
import json
import os
import io
import time as time_module
import random
import traceback
import datetime
import zipfile
from flask import Flask, request, jsonify, current_app
from google.cloud import firestore, storage, tasks_v2
from google.cloud.firestore_v1 import FieldFilter
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload, MediaIoBaseDownload
from view import PROJECT_ID, TASK_LOCATION, TASK_QUEUE, VERIFY_OIDC, WORKER_URL, DATASET_ID, table_id, OnboardService
from google.cloud import bigquery
import hashlib
import requests

OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token"
API_SERVICE_NAME = os.environ.get("service_name")
API_VERSION = os.environ.get("api_version")
API_KEY = os.environ.get("dv360_api_key")
SERVICE_ACCOUNT_EMAIL = os.environ.get("SERVICE_ACCOUNT_EMAIL")
cloud_run_url = os.environ.get("CLOUD_RUN_URL")
firestore_client = firestore.Client()
storage_client = storage.Client()
tasks_client = tasks_v2.CloudTasksClient()
bigquery_client = bigquery.Client()
TELEMETRY_TABLE = f"{PROJECT_ID}.{DATASET_ID}.{table_id}"
SDF_JOBS_COLLECTION = os.environ.get("SDF_JOBS_COLLECTION")

app = Flask(__name__)

try:
    onboard_service = OnboardService()
    storage_client = storage.Client(credentials=onboard_service.impersonated_credentials)
    firestore_client = firestore.Client()
    tasks_client = tasks_v2.CloudTasksClient()
    bigquery_client = bigquery.Client()
    app.logger.info("Successfully initialized all Google Cloud clients.")
except Exception as e:
    app.logger.critical(f"FATAL: Failed to initialize services on startup: {e}", exc_info=True)
    onboard_service = None
    storage_client = None
    firestore_client = None
    tasks_client = None
    bigquery_client = None


def generate_download_signed_url_v4(bucket_name: str, blob_name: str) -> str:
    """Generates a v4 signed URL for downloading a blob, valid for 1 day."""
    if not storage_client:
        raise Exception("Storage client was not initialized on startup.")
    try:
        bucket = storage_client.bucket(bucket_name)
        blob = bucket.blob(blob_name)
        expiration_time = datetime.timedelta(days=1)

        url = blob.generate_signed_url(
            version="v4",
            expiration=expiration_time,
            method="GET",
        )
        return url
    except Exception as e:
        current_app.logger.exception(f"Failed to generate signed URL for gs://{bucket_name}/{blob_name}")
        return "URL generation failed. Please check logs."


def send_failure_notification(user_email: str, advertiser_id: str, insertion_order_id: str, error_message: str,
                              gcs_path: str):
    """Sends a notification for a SINGLE failed job (for non-quota errors)."""
    current_app.logger.info(f"Sending single-job failure notification to {user_email}")
    try:
        email_api_url = os.environ.get("EMAIL_API_URL")
        email_api_user = os.environ.get("EMAIL_API_USER")
        api_password = os.environ.get("EMAIL_API_PASSWORD_SECRET_NAME")
        template_id = os.environ.get("EMAIL_FAILURE_TEMPLATE_ID_SECRET_NAME")

        if not all([email_api_url, api_password, template_id]):
            current_app.logger.error("Email API env vars not configured. Skipping notification.")
            return

        _, rest = gcs_path.split("gs://", 1)
        bucket_name, blob_name = rest.split("/", 1)
        download_url = generate_download_signed_url_v4(bucket_name, blob_name)

        template_data = {
            "advertiser_id": advertiser_id,
            "insertion_order_id": insertion_order_id,
            "error_details": error_message,
            "download_link": download_url,
            "file_name": os.path.basename(gcs_path),
            "user_email": user_email
        }
        payload = {"body": {
            "from_email": "gdt-automations-support@groupm.tech",
            "from_name": "Automations Support",
            "reply_to_email": "gdt-automations-support@groupm.tech",
            "reply_to_name": "Automations Support",
            "to_email": [user_email],
            "cc_email": [],
            "template_data": template_data,
            "template_id": template_id
        }}

        response = requests.post(email_api_url, auth=(email_api_user, api_password), json=payload, timeout=60)
        response.raise_for_status()
        current_app.logger.info(f"Successfully sent single-job failure notification. Status: {response.status_code}")
    except Exception as e:
        current_app.logger.exception(f"Failed to send single-job failure notification: {e}")


def send_consolidated_failure_notification(user_email: str, advertiser_id: str, insertion_order_id: str,
                                           quota_error_message: str,
                                           cancelled_jobs_details: list):
    """Sends one email for multiple jobs cancelled due to a quota failure."""
    current_app.logger.info(
        f"Sending consolidated failure notification for {len(cancelled_jobs_details)} jobs to {user_email}")
    try:
        email_api_url = os.environ.get("EMAIL_API_URL")
        email_api_user = os.environ.get("EMAIL_API_USER", "usage_tracking")
        api_password = os.environ.get("EMAIL_API_PASSWORD_SECRET_NAME")
        template_id = os.environ.get(
            "EMAIL_CONSOLIDATED_FAILURE_TEMPLATE_ID_SECRET_NAME")

        if not all([email_api_url, api_password, template_id]):
            current_app.logger.error("Consolidated Email API env vars not configured. Skipping.")
            return

        files_to_download = []
        for job_data in cancelled_jobs_details:
            gcs_path = job_data.get("gcs_path")
            if not gcs_path: continue
            _, rest = gcs_path.split("gs://", 1)
            bucket_name, blob_name = rest.split("/", 1)
            files_to_download.append({
                "file_name": os.path.basename(gcs_path),
                "download_link": generate_download_signed_url_v4(bucket_name, blob_name)
            })

        if not files_to_download:
            current_app.logger.warning("No files with GCS paths found in cancelled jobs. Skipping email.")
            return

        template_data = {
            "advertiser_id": advertiser_id,
            "insertion_order_id": insertion_order_id,
            "error_details": quota_error_message,
            "user_email": user_email,
            "files": files_to_download
        }
        payload = {"body": {
            "from_email": "gdt-automations-support@groupm.tech",
            "from_name": "Automations Support",
            "reply_to_email": "gdt-automations-support@groupm.tech",
            "reply_to_name": "Automations Support",
            "to_email": [user_email],
            "cc_email": [],
            "template_data": template_data,
            "template_id": template_id
        }}
        response = requests.post(email_api_url, auth=(email_api_user, api_password), json=payload, timeout=60)
        response.raise_for_status()
        current_app.logger.info(f"Successfully sent consolidated failure notification. Status: {response.status_code}")
    except Exception as e:
        current_app.logger.exception(f"Failed to send consolidated failure notification: {e}")


def generate_interval_ids(advertiser_id: str, timestamp_start: str, timestamp_end: str, user_email: str) -> str:
    try:
        end_datetime = datetime.datetime.strptime(timestamp_end, "%Y-%m-%d %H:%M:%S")
        start_datetime = datetime.datetime.strptime(timestamp_start, "%Y-%m-%d %H:%M:%S")

        time_difference = end_datetime - start_datetime
        interval_key = f"{advertiser_id}_{user_email}"
        interval_hash = hashlib.md5(interval_key.encode()).hexdigest()[:8]

        interval_minutes = time_difference.total_seconds() / 60
        interval_id = f"{interval_hash}_{interval_minutes:.2f}"
        return interval_id
    except (ValueError, TypeError) as e:
        current_app.logger.error(f"Could not generate interval ID: {e}")
        return "error-generating-id"


def finalize_operation(operation_id: str):
    """
    Queries all jobs for an operation, determines the final status,
    and updates the master telemetry record in BigQuery.
    """
    current_app.logger.info(f"Finalizing operation: {operation_id}")
    final_timestamp = datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")

    try:
        jobs_query = firestore_client.collection(SDF_JOBS_COLLECTION).where(
            filter=FieldFilter("operation_id", "==", operation_id)
        )
        jobs = list(jobs_query.stream())

        if not jobs:
            current_app.logger.warning(f"Cannot finalize operation {operation_id}: No jobs found.")
            return

        total_jobs = len(jobs)
        done_jobs = sum(1 for job in jobs if job.to_dict().get("status") == "done")
        failed_jobs = sum(1 for job in jobs if job.to_dict().get("status") == "failed")

        final_status = "UNKNOWN"
        if failed_jobs == total_jobs and total_jobs > 0:
            final_status = "UPLOAD_FAILED"
        elif done_jobs == total_jobs and total_jobs > 0:
            final_status = "SUCCESS"
        elif failed_jobs > 0:
            final_status = "PARTIAL_SUCCESS"
        else:
            final_status = "INCOMPLETE"
            current_app.logger.warning(
                f"Finalizing operation {operation_id} with status INCOMPLETE. "
                f"(Done: {done_jobs}, Failed: {failed_jobs}, Total: {total_jobs})"
            )
        current_app.logger.info(f"Determined final status for operation {operation_id}: {final_status}")

        if not TELEMETRY_TABLE:
            current_app.logger.error("TELEMETRY_TABLE is not configured. Cannot update BigQuery.")
            return

        get_initial_data_query = f"""
            SELECT
                Timestamp_Start,
                User_Email,
                Customer_ID,
                Telemetry_Data  -- Fetch the full JSON string to modify it
            FROM `{TELEMETRY_TABLE}`
            WHERE JSON_VALUE(Telemetry_Data, '$.operation_id') = @operation_id
            LIMIT 1
        """
        job_config = bigquery.QueryJobConfig(
            query_parameters=[
                bigquery.ScalarQueryParameter("operation_id", "STRING", operation_id),
            ]
        )

        results = []
        max_retries = 3
        backoff = 5  # seconds
        for attempt in range(max_retries):
            query_job = bigquery_client.query(get_initial_data_query, job_config=job_config)
            results = list(query_job.result())
            if results:
                break  # Found the record, exit the loop

            current_app.logger.warning(
                f"Attempt {attempt + 1}/{max_retries}: No telemetry records found for operation_id: {operation_id}. Retrying in {backoff}s..."
            )
            time_module.sleep(backoff)
            backoff *= 2  # exponential backoff

        if not results:
            current_app.logger.error(
                f"After {max_retries} attempts, no telemetry records found in BigQuery for operation_id: {operation_id}. Cannot update.")
            return

        initial_data = results[0]
        timestamp_start = initial_data.Timestamp_Start
        user_email = initial_data.User_Email
        advertiser_id = initial_data.Customer_ID

        try:
            telemetry_data_dict = json.loads(initial_data.Telemetry_Data)
            telemetry_data_dict['status'] = final_status
            updated_telemetry_data_str = json.dumps(telemetry_data_dict)
        except (json.JSONDecodeError, TypeError) as e:
            current_app.logger.error(f"Failed to parse or modify Telemetry_Data for operation {operation_id}: {e}")
            # Fallback to a less ideal update if parsing fails, to at least update timestamps
            updated_telemetry_data_str = initial_data.Telemetry_Data

        final_interval_id = generate_interval_ids(
            advertiser_id, timestamp_start, final_timestamp, user_email
        )

        update_query = f"""
            UPDATE `{TELEMETRY_TABLE}`
            SET
                Timestamp_End = @timestamp_end,
                Timestamp_ETL = @timestamp_end,
                Interval_Id = @interval_id,
                Telemetry_Data = @telemetry_data  -- Use the modified string
            WHERE JSON_VALUE(Telemetry_Data, '$.operation_id') = @operation_id
        """
        job_config = bigquery.QueryJobConfig(
            query_parameters=[
                bigquery.ScalarQueryParameter("operation_id", "STRING", operation_id),
                bigquery.ScalarQueryParameter("timestamp_end", "STRING", final_timestamp),
                bigquery.ScalarQueryParameter("interval_id", "STRING", final_interval_id),
                bigquery.ScalarQueryParameter("telemetry_data", "STRING", updated_telemetry_data_str),
            ]
        )
        update_job = bigquery_client.query(update_query, job_config=job_config)
        update_job.result()

        current_app.logger.info(
            f"Successfully updated {update_job.num_dml_affected_rows} telemetry records for operation_id: {operation_id}")

    except Exception as e:
        current_app.logger.exception(f"An error occurred during finalization of operation {operation_id}: {e}")


def handle_quota_exceeded(job_ids_in_order: list, current_index: int, operation_id: str, error_message: str):
    """
   Updates the status of the failed job and all subsequent jobs in the chain
   to reflect a quota failure. This stops the chain from proceeding.
   """
    jobs_to_cancel = job_ids_in_order[current_index:]
    cancellation_message = "Cancelled due to quota limit hit by an earlier job in the chain."

    try:
        job_refs_to_get = [firestore_client.collection(SDF_JOBS_COLLECTION).document(job_id) for job_id in jobs_to_cancel]
        job_docs = firestore_client.get_all(job_refs_to_get)  # Efficiently fetch all docs

        cancelled_jobs_details = []
        user_email = None
        advertiser_id = None
        insertion_order_id = None

        for doc in job_docs:
            if doc.exists:
                job_data = doc.to_dict()
                cancelled_jobs_details.append(job_data)
                if not user_email: user_email = job_data.get("user_email")
                if not advertiser_id: advertiser_id = job_data.get("advertiser_id")
                if not insertion_order_id: insertion_order_id = job_data.get("io_id")
        if user_email and advertiser_id and cancelled_jobs_details:
            first_job_error_msg = f"The upload process was stopped due to a DV360 quota limit. The original error was: '{error_message}'. The following files were not uploaded and are available for manual download for the next 24 hours."
            send_consolidated_failure_notification(
                user_email, advertiser_id, insertion_order_id, first_job_error_msg, cancelled_jobs_details
            )
        else:
            current_app.logger.error(
                "Could not send consolidated email. Missing user_email, advertiser_id, or job details.")
    except Exception as e:
        current_app.logger.exception(f"Failed to gather job details for consolidated email: {e}")

    batch = firestore_client.batch()

    now = datetime.datetime.utcnow()
    ttl_days_failed = int(os.getenv("FAILED_JOB_TTL_DAYS", "1"))
    expire_at = now + datetime.timedelta(days=ttl_days_failed)

    for i, job_id in enumerate(jobs_to_cancel):
        job_ref = firestore_client.collection(SDF_JOBS_COLLECTION).document(job_id)
        if i == 0:
            update_data = {
                "status": "failed",
                "finished_at": datetime.datetime.utcnow(),
                "error_message": f"quota_exceeded: {error_message}",
                "expireAt": expire_at
            }
        else:
            update_data = {
                "status": "failed",
                "finished_at": datetime.datetime.utcnow(),
                "error_message": cancellation_message,
                "expireAt": expire_at
            }
        batch.update(job_ref, update_data)

    try:
        batch.commit()
        current_app.logger.info(f"Successfully marked {len(jobs_to_cancel)} jobs as failed due to quota error.")
        finalize_operation(operation_id)
    except Exception as e:
        current_app.logger.error(f"Failed to batch update job statuses for quota error: {e}")


def enqueue_next_task(job_ids_in_order: list, current_index: int, operation_id: str):
    next_index = current_index + 1
    if next_index >= len(job_ids_in_order):
        current_app.logger.info(f"Completed all {len(job_ids_in_order)} jobs in the chain.")
        finalize_operation(operation_id)
        return None

    parent = tasks_client.queue_path(PROJECT_ID, TASK_LOCATION, TASK_QUEUE)
    payload = json.dumps({
        "job_ids_in_order": job_ids_in_order,
        "current_index": next_index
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
    current_app.logger.info(f"Enqueued next task in chain: {response.name} for job index {next_index}")
    return response.name


class WorkerUploader:
    def __init__(self, user_email):
        self.user_email = user_email

    def _execute_with_retries(self, request, max_attempts=5):
        backoff = 1
        for attempt in range(max_attempts):
            try:
                return request.execute()
            except HttpError as e:
                status = getattr(e, 'status_code', None) or getattr(e, 'status', None) or None
                # googleapiclient HttpError might expose e.resp.status
                if not status:
                    try:
                        status = int(e.resp.status)
                    except Exception:
                        status = None

                if status == 429:
                    raise Exception("Upload quota exceeded (429).")

                if status == 503 or status == 500:
                    current_app.logger.warning(
                        f"Server error {status}, retry {attempt + 1}/{max_attempts} after {backoff}s"
                    )
                    time_module.sleep(backoff + random.random())
                    backoff = min(backoff * 2, 60)
                    continue
                raise

        raise Exception("Exceeded maximum retry attempts due to server errors.")

    def upload_sdf(self, advertiser_id: str, local_csv_path: str) -> dict:
        # Import here to avoid circular import
        from view import build_sdf_upload_service_for_user
        pilot_client = build_sdf_upload_service_for_user(self.user_email)

        filename = os.path.basename(local_csv_path)
        body = {"filename": filename, "advertiserId": str(advertiser_id)}
        media = MediaFileUpload(local_csv_path, mimetype="text/csv", resumable=False)

        try:
            upload_resp = pilot_client.advertisers().sdfuploadtasks().upload(
                advertiserId=str(advertiser_id), body=body, media_body=media, uploadType="media"
            ).execute()
        except HttpError as e:
            status = getattr(e, 'status_code', None) or getattr(e, 'status', None)
            if status == 429:
                raise Exception("Upload quota exceeded. Try again later.")
            raise

        operation_name = upload_resp.get("name")
        if not operation_name:
            raise Exception("Failed to start upload: no operation name returned")

        current_app.logger.info(f"[upload_sdf] Started upload task: {operation_name}")

        get_op = pilot_client.sdfuploadtasks().operations().get(name=operation_name)
        wait = 2
        start = time_module.time()
        max_duration = 25 * 60
        final_res = None

        while True:
            op = self._execute_with_retries(get_op)
            if op.get("done", False):
                if "error" in op:
                    err = op["error"]
                    raise Exception(f"Upload failed ({err.get('code')}): {err.get('message')}")
                final_res = op["response"].get("resourceName")
                break
            if time_module.time() - start > max_duration:
                raise Exception("Upload polling timed out after 25 minutes.")
            current_app.logger.debug(f"[upload_sdf] Not done; sleeping {wait}s...")
            time_module.sleep(wait)
            wait = min(wait * 3, 60)

        download_req = pilot_client.media().download_media(resourceName=final_res)
        out = io.BytesIO()
        downloader = MediaIoBaseDownload(out, download_req)
        done = False
        while not done:
            _, done = downloader.next_chunk()

        out.seek(0)
        results = {}
        with zipfile.ZipFile(out, "r") as zf:
            for name in zf.namelist():
                results[name] = zf.read(name).decode("utf-8")

        return results


@app.route("/process", methods=["POST"])
def worker_process():
    data = request.get_json(silent=True)
    if not data:
        return jsonify({"error": "missing JSON payload"}), 400

    job_ids_in_order = data.get("job_ids_in_order")
    current_index = data.get("current_index")

    if job_ids_in_order is None or current_index is None:
        return jsonify({"error": "missing job_ids_in_order or current_index"}), 400

    job_id = job_ids_in_order[current_index]
    if not job_id:
        return jsonify({"error": "missing job_id"}), 400

    if VERIFY_OIDC:
        try:
            from view import verify_oidc_token
            auth_header = request.headers.get("Authorization")
            decoded = verify_oidc_token(auth_header)
            current_app.logger.debug(f"Verified OIDC token: {decoded.get('email')}")
        except Exception as e:
            current_app.logger.exception("OIDC verification failed")
            return jsonify({"error": "unauthorized"}), 401

    job_ref = firestore_client.collection(SDF_JOBS_COLLECTION).document(job_id)
    job_doc = job_ref.get()
    if not job_doc.exists:
        current_app.logger.error(f"Job doc not found: {job_id}")
        return jsonify({"error": "job not found"}), 404

    job = job_doc.to_dict()

    try:
        transaction = firestore_client.transaction()

        @firestore.transactional
        def update_status_if_pending(transaction, job_ref_param):
            """
            Reads the job status and updates it to 'processing' only if it's 'queued'.
            This entire function runs as a single atomic operation.
            """
            snapshot = job_ref_param.get(transaction=transaction)
            if not snapshot.exists:
                return "deleted"

            current_status = snapshot.get("status")

            if current_status == "processing":
                return "already_processing"
            if current_status in ("done", "failed"):
                return current_status
            if current_status != "queued":
                return "invalid_status"

            transaction.update(job_ref_param, {
                "status": "processing",
                "started_at": datetime.datetime.utcnow()
            })
            return "processing"

        txn_status = update_status_if_pending(transaction, job_ref)

        if txn_status == "already_processing":
            current_app.logger.info(f"Job {job_id} is already being processed. Ignoring duplicate dispatch.")
            return jsonify({"status": "already_processing", "job_id": job_id}), 200
        if txn_status in ("done", "failed"):
            current_app.logger.info(f"Job {job_id} was already {txn_status}. Ignoring.")
            return jsonify({"status": txn_status, "job_id": job_id}), 200
        if txn_status == "deleted":
            current_app.logger.error(f"Job {job_id} was deleted during transaction. Aborting.")
            return jsonify({"error": "job deleted during processing"}), 404
        if txn_status != "processing":
            current_app.logger.error(f"Job {job_id} was in an unexpected status: {txn_status}")
            return jsonify({"error": f"unexpected job status: {txn_status}"}), 400

        current_app.logger.info(f"Atomically set job {job_id} to 'processing'.")

    except Exception as e:
        current_app.logger.exception(f"Failed to atomically set job {job_id} to processing")
        return jsonify({"error": "database transaction failed"}), 500
    operation_id = job.get("operation_id")
    gcs_path = job.get("gcs_path")
    user_email = job.get("user_email")
    advertiser_id = job.get("advertiser_id")
    insertion_order_id = job.get("io_id")

    now_for_failure = datetime.datetime.utcnow()
    ttl_days_failed = int(os.getenv("FAILED_JOB_TTL_DAYS", "1"))
    expire_at_for_failure = now_for_failure + datetime.timedelta(days=ttl_days_failed)

    if not all([gcs_path, user_email, advertiser_id, operation_id]):
        current_app.logger.error(f"Job {job_id} missing required fields in job doc.")
        job_ref.update({
            "status": "failed",
            "finished_at": datetime.datetime.utcnow(),
            "error_message": "job doc missing gcs_path/user_email/advertiser_id/operation_id",
            "expireAt": expire_at_for_failure
        })
        if operation_id:
            finalize_operation(operation_id)
        return jsonify({"error": "job doc incomplete"}), 400

    try:
        assert gcs_path.startswith("gs://")
        _, rest = gcs_path.split("gs://", 1)
        bucket_name, blob_path = rest.split("/", 1)
        bucket = storage_client.bucket(bucket_name)
        blob = bucket.blob(blob_path)
        local_tmp = f"/tmp/{os.path.basename(blob_path)}"
        current_app.logger.info(f"Downloading {gcs_path} to {local_tmp}")
        blob.download_to_filename(local_tmp)

        uploader = WorkerUploader(user_email)

        try:
            result = uploader.upload_sdf(advertiser_id, local_tmp)
        except Exception as e:
            msg = str(e)
            if "quota" in msg.lower() or "429" in msg:
                handle_quota_exceeded(job_ids_in_order, current_index, operation_id, msg)
                current_app.logger.error(f"Quota error while processing job {job_id}: {msg}")
                return jsonify({"status": "quota_exceeded", "job_id": job_id, "message": msg}), 200

            current_app.logger.exception(f"Transient error for job {job_id}: {msg}")
            job_ref.update({
                "status": "failed",
                "finished_at": datetime.datetime.utcnow(),
                "error_message": msg,
                "expireAt": expire_at_for_failure
            })
            raise

        now = datetime.datetime.utcnow()
        ttl_days = int(os.getenv("JOB_TTL_DAYS", "1"))
        expire_at = now + datetime.timedelta(days=ttl_days)

        result_files = list(result.keys()) if isinstance(result, dict) else []
        job_ref.update({
            "status": "done",
            "finished_at": now,
            "result_files": result_files,
            "error_message": None,
            "expireAt": expire_at
        })
        current_app.logger.info(f"Successfully processed {gcs_path}. It will be deleted by the GCS lifecycle policy.")
        enqueue_next_task(job_ids_in_order, current_index, operation_id)
        return jsonify({"status": "done", "job_id": job_id}), 200

    except Exception as e:
        tb = traceback.format_exc()
        error_message = str(e)
        current_app.logger.exception(f"Job {job_id} failed: {error_message}")
        try:
            job_ref.update({
                "status": "failed",
                "finished_at": datetime.datetime.utcnow(),
                "error_message": str(e),
                "expireAt": expire_at_for_failure
            })
            finalize_operation(operation_id)
            send_failure_notification(user_email, advertiser_id, insertion_order_id, error_message, gcs_path)
        except Exception as inner_e:
            current_app.logger.exception(f"Failed to update job doc or send notification on exception: {inner_e}")
        return jsonify({"error": str(e), "trace": tb}), 500


if __name__ == '__main__':
    app.run()
