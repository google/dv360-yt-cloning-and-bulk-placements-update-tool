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

import os, json
import pandas as pd
from google.oauth2 import service_account
from google.cloud import bigquery, secretmanager
from google.auth import default


backend_dir = os.path.dirname(os.path.abspath(__file__))
PROJECT_ID = os.environ.get('PROJECT_ID')
bq_secret_name = os.environ.get("bq_secret")
project_number = os.environ.get("project_number")


def send_to_Bigquery(dic, schema, table_id):

    client_secretmanager = secretmanager.SecretManagerServiceClient()
    response = client_secretmanager.access_secret_version(
        name=f"projects/{project_number}/secrets/{bq_secret_name}/versions/latest")
    bq_creds_secret = response.payload.data.decode('UTF-8')
    bq_creds_secret_info = json.loads(bq_creds_secret)

    credentials, project = default()

    dataset_id = os.environ.get("DATASET_ID")

    df = pd.DataFrame(dic)

    client = bigquery.Client(credentials=credentials, project=PROJECT_ID)

    # Create a BigQuery table if it doesn't exist
    table_ref = client.dataset(dataset_id).table(table_id)
    table = bigquery.Table(table_ref, schema=schema)
    client.create_table(table, exists_ok=True)

    # Write data to BigQuery table
    job_config = bigquery.LoadJobConfig(schema=schema)
    job = client.load_table_from_dataframe(df, table_ref, job_config=job_config)
    job.result()  # Wait for the job to complete

    print(f'Data loaded into {PROJECT_ID}:{dataset_id}.{table_id}')
