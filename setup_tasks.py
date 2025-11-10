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

# Google Cloud Tasks Queue Creation (One-Time Steps) 
from google.cloud import tasks_v2
import os

def create_queue(project_id: str, location: str, queue_name: str):
    """
    Creates a Cloud Tasks queue.

     Args:
        project_id: The Google Cloud project ID.
        location: The location where the queue will be created (e.g., 'us-central1').
        queue_name: The name of the queue to create.
    Returns:
        The created Queue object.
    """
    parent = f'projects/{project_id}/locations/{location}'
    queue_path = f'{parent}/queues/{queue_name}'
    
    queue = {
        'name': queue_path,
        'rate_limits': {  
            'max_dispatches_per_second': 100,
            'max_concurrent_dispatches': 50,
        },
        'retry_config': {
            'max_attempts': 3,
            'max_doublings': 5,
        }
    }
    
    response = client.create_queue(parent=parent, queue=queue)
    print(f"Created queue: {response.name}")
    return response

# BigQuery Table Creation (One-Time Steps).

import os
from google.cloud import bigquery
from google.api_core import exceptions
client = bigquery.Client()
# PROJECT_ID = Your Project Id 
# DATASET_ID = Your BigQuery Dataset id
# TABLE_NAME = Your BigQuery Table name
table_id = f"{PROJECT_ID}.{DATASET_ID}.{TABLE_NAME}"
try:
   schema = [
       bigquery.SchemaField("advertiser_id", "INTEGER", mode="REQUIRED"),
       bigquery.SchemaField("last_upload_date", "DATE", mode="REQUIRED"),
       bigquery.SchemaField("upload_count", "INTEGER", mode="REQUIRED"),
   ]
   table = bigquery.Table(table_id, schema=schema)
   client.create_table(table)
   print(f"Table {table_id} created.")
except exceptions.Conflict:
   print(f"Table {table_id} already exists.")
except Exception as e:
   print(f"Failed to create or verify table {table_id}: {e}")
