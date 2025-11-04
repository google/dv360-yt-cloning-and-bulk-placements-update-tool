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

import json
import os

from flask import logging
from google.cloud import bigquery, secretmanager
from google.oauth2 import service_account

from routes.decorator import timing_calculator

backend_dir = os.path.dirname(os.path.abspath(__file__))
PROJECT_ID = os.environ.get('PROJECT_ID')
bq_secret_name = os.environ.get("bq_secret")
project_number = os.environ.get("project_number")
DATASET_ID = os.environ.get("DATASET_ID")


def get_data_from_bq(query, project_id=PROJECT_ID):
    if not project_id:
        logging.error("get_data_from_bq: project_id is missing.")
        return None

    client = bigquery.Client(project=project_id)

    try:
        query_job = client.query(query)
        results = query_job.result()
    except Exception as e:
        print(f"error:{e}")
        results = None

    return results


@timing_calculator
def token_in_database(Email):
    query = f'''
    select Refresh_token 
    from `{PROJECT_ID}.{DATASET_ID}.workspace`
    where Email='{Email}'
    order by Loaded_Time Desc
    limit 1
    '''
    results = get_data_from_bq(query)

    token = None

    if results:
        for row in results:
            token = row.values()[0]

    return token


