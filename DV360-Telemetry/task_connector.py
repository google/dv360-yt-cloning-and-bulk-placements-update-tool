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


from google.cloud import tasks_v2, secretmanager
from google.oauth2 import service_account
from google.protobuf import timestamp_pb2
import json, os
import datetime


class Tasks:
    IN_SECONDS = 10
    project = os.environ['PROJECT_ID']

    client = secretmanager.SecretManagerServiceClient()
    response = client.access_secret_version(
        name=f"projects/{os.getenv('project_number')}/secrets/{os.getenv('source_secret_manager')}/versions/latest")
    source_secret_value = response.payload.data.decode('UTF-8')
    account_email = json.loads(source_secret_value)
    service_account_email = account_email['client_email']

    def __init__(self, queue, location='us-central1'):

        # Create a client.
        # Construct the fully qualified queue name.
        self.client = tasks_v2.CloudTasksClient()
        self.parent = self.client.queue_path(self.project, location, queue)

        # Construct the request body.
        self.task = {}

    def add_task(self, api_url, delay_s, payload):
        # Use the client to build and send the task.
        self.task = {
            "http_request": {  # Specify the type of request.
                "http_method": tasks_v2.HttpMethod.POST,
                # The full url path that the task will be sent to.
                "url": api_url,
                "oidc_token": {"service_account_email": self.service_account_email}
            }
        }

        if payload is not None:
            if isinstance(payload, dict):
                # Convert dict to JSON string
                payload = json.dumps(payload)
                # specify http content-type to application/json
                self.task["http_request"]["headers"] = {
                    "Content-type": "application/json"}

            # The API expects a payload of type bytes.
            converted_payload = payload.encode()

            # Add the payload to the request.
            self.task["http_request"]["body"] = converted_payload

        if self.IN_SECONDS is not None:
            if delay_s == 0:
                hold_off_time = delay_s
            else:
                hold_off_time = self.IN_SECONDS + delay_s
            # Convert "seconds from now" into an rfc3339 datetime string.
            d = datetime.datetime.utcnow() + datetime.timedelta(seconds=hold_off_time)

            # Create Timestamp protobuf.
            timestamp = timestamp_pb2.Timestamp()
            timestamp.FromDatetime(d)

            # Add the timestamp to the tasks.
            self.task["schedule_time"] = timestamp

        response = self.client.create_task(
            request={"parent": self.parent, "task": self.task})

        return response.name
