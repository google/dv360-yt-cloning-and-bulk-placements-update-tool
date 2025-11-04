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


import json, os
from datetime import datetime, timezone

from google.cloud import bigquery, secretmanager
from google.oauth2 import service_account
from dotenv import load_dotenv
import logging, time
from google.api_core.exceptions import BadRequest
import requests

load_dotenv()

PROJECT_ID = os.environ['PROJECT_ID']
DATASET_ID = os.environ['DATASET_ID']
table = os.environ.get("table")

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)


class BigqueryConnector:

    def __init__(self):
        self.project_id = PROJECT_ID
        self.dataset_id = DATASET_ID
        self.project_number = os.getenv('project_number')
        source_manager = os.getenv('source_secret_manager')
        self.table_name = f"{self.project_id}.{self.dataset_id}.{table}"
        client = secretmanager.SecretManagerServiceClient()

        response = client.access_secret_version(
            name=f"projects/{self.project_number}/secrets/{source_manager}/versions/latest")
        source_secret_value = response.payload.data.decode('UTF-8')
        service_account_info = json.loads(source_secret_value)
        self.credentials = service_account.Credentials.from_service_account_info(service_account_info)
        self.bigquery_client = bigquery.Client(credentials=self.credentials, project=self.project_id)

    def get_table_name(self):
        return self.table_name

    def update_telemetry_table(self, query_text, task_number, retries=10, min_delay=15):
        attempt = 0
        delay = min_delay + (5 * task_number) % 37
        while attempt < retries:
            try:
                query_job = self.bigquery_client.query(query_text)
                result = query_job.result()  # Waits for the query to finish
                logger.info(f"Result from update job for task__{task_number} = {result}")
                assert query_job.num_dml_affected_rows is not None
                if attempt > 0:
                    logger.info(
                        f"\n#########for task__{task_number}: Bq Updation Success in Retry_attempt {attempt} . DML query modified {query_job.num_dml_affected_rows} rows.")
                else:
                    logger.info(f"DML for task__{task_number} query modified {query_job.num_dml_affected_rows} rows.")
                return query_job.num_dml_affected_rows
            except BadRequest as e:
                if "Could not serialize access to table" in str(e):
                    attempt += 1
                    logger.warning(
                        f"\n#########For task__{task_number}: Attempt {attempt} failed with error: {e}. Retrying after {delay} seconds...")
                    time.sleep(delay)
                else:
                    attempt += 1
                    logger.error(
                        f"\n#########For task__{task_number}:Update failed with error: {e}.  Retrying after {delay} seconds...")
                    time.sleep(delay)
            except Exception as e:
                attempt += 1
                logger.error(
                    f"\n#########For task__{task_number}:Unexpected error: {e}.  Retrying after {delay} seconds...")
                time.sleep(delay)
        logger.error(f"\n#########For task__{task_number}: All {retries} attempts failed.")
        raise Exception(f"Failed to update telemetry table after {retries} attempts.")

    def update_telemetry_table_with_params(self, query_text, params):
        query_job = self.bigquery_client.query(query_text, job_config=bigquery.QueryJobConfig(query_parameters=params))
        query_job.result()
        assert query_job.num_dml_affected_rows is not None

        logging.info(f"DML query modified {query_job.num_dml_affected_rows} rows.")
        return query_job.num_dml_affected_rows

    def fetch_bq_data(self, query):
        query_job = self.bigquery_client.query(query)
        query_res = query_job.result()

        return query_res

    def fetch_and_insert_through_endpoint(self):
        logging.info("\nInside method --->  fetch_and_insert_through_endpoint. ")
        table_type = os.getenv("table_environment")
        query = f""" 
        SELECT 
            Customer_ID, Telemetry_Data,Timestamp_End,Timestamp_Start ,Feature_ID,Tool_Name,Tool_Version ,Agency_Name,  '{table_type}' AS Env_Type ,Interval_Id
        FROM  `{self.table_name}`
        WHERE DATE(Timestamp_ETL) BETWEEN DATE_SUB(CURRENT_DATE(), INTERVAL 7 DAY) AND CURRENT_DATE()
        """

        try:
            df = self.bigquery_client.query(query).to_dataframe()
            if df.empty:
                logging.warning("No data found for the specified date range.")
                return {'status': 'warning', 'success': True, 'message': 'No data found for the specified date range.'}

            # Prepare rows to insert
            df["Env_Type"] = table_type
            rows_to_insert = df.to_dict(orient='records')

            # fetching api_key from secret_manager
            url = os.getenv('endpoint_url')
            project_number = os.environ.get('project_number')
            endpoint_api_key_secret_name = os.environ.get('endpoint_api_key_secret_name')

            client_secretmanager = secretmanager.SecretManagerServiceClient()
            response = client_secretmanager.access_secret_version(
                name=f"projects/{project_number}/secrets/{endpoint_api_key_secret_name}/versions/latest")
            api_key_jwt = response.payload.data.decode('UTF-8')

            headers = {
                'Content-Type': 'application/json'
            }

            # making payload in batches
            total_rows = len(rows_to_insert)
            start_index = 0
            batch_size = 1000
            response_list = []

            while start_index < total_rows:
                end_index = min(start_index + batch_size, total_rows)
                batch = rows_to_insert[start_index:end_index]

                payload = {"data": batch, "api_key": api_key_jwt, "table_type": table_type}
                response = requests.post(url, data=json.dumps(payload), headers=headers)

                logging.info(response.status_code)
                logging.info(response.text)
                batch_response = {"status_code": response.status_code, "response_text": json.loads(response.text)}
                response_list.append(batch_response)

                start_index = end_index

            logger.info(f"Finished inserting all {total_rows} rows.")

            return response_list

        except Exception as e:
            logging.error(f"Error fetching or inserting data: {str(e)}")
            return {'status': 'error', 'success': False, 'message': f"Error fetching or inserting data: {str(e)}"}
