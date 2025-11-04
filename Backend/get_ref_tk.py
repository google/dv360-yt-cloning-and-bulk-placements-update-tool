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
import sys

from google.cloud import secretmanager
from google_auth_oauthlib.flow import InstalledAppFlow, Flow

PROJECT_ID = os.environ.get('PROJECT_ID')
project_number = os.environ.get("project_number")
client_id_name = os.environ.get("CLIENT_ID_NAME")
client_secret_name = os.environ.get("CLIENT_SECRET_NAME")
webclient_secret_name = os.environ.get("webclient_secret")

client_secretmanager = secretmanager.SecretManagerServiceClient()

response_google_client_id = client_secretmanager.access_secret_version \
    (name=f"projects/{project_number}/secrets/{client_id_name}/versions/latest")
response_client_secret = client_secretmanager.access_secret_version \
    (name=f"projects/{project_number}/secrets/{client_secret_name}/versions/latest")

CLIENT_ID = response_google_client_id.payload.data.decode('UTF-8')
CLIENT_SECRET = response_client_secret.payload.data.decode('UTF-8')

service = os.environ.get("service")
deployment_link = f"https://{service}-dot-{PROJECT_ID}.as.r.appspot.com"

def get_token_from_InstalledAppFlow():
    try:
        flow = InstalledAppFlow.from_client_config(
            {'installed': {
                'client_id': CLIENT_ID,
                'client_secret': CLIENT_SECRET,
                'redirect_uris': ["http://localhost:8080", "http://localhost:8080/"],
                'auth_uri': 'https://accounts.google.com/o/oauth2/auth',
                'token_uri': 'https://accounts.google.com/o/oauth2/token'
            }},
            scopes=['https://www.googleapis.com/auth/adwords',
                    'https://www.googleapis.com/auth/admanager',
                    'https://www.googleapis.com/auth/display-video'],
        )
        creds = flow.run_local_server(port=8080, access_type='offline', prompt='consent')

        return creds.refresh_token

    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        print(exc_type, fname, exc_tb.tb_lineno)
        return 'No token'


# Function to obtain authorization URL from Google OAuth Flow
client_secretmanager = secretmanager.SecretManagerServiceClient()

response = client_secretmanager.access_secret_version(
    name=f"projects/{project_number}/secrets/{webclient_secret_name}/versions/latest")
web_client_secret = response.payload.data.decode('UTF-8')
web_client_secret_config = json.loads(web_client_secret)

flow = Flow.from_client_config(
    web_client_secret_config,
    scopes=[
        'https://www.googleapis.com/auth/adwords',
        'https://www.googleapis.com/auth/spreadsheets',
        'https://www.googleapis.com/auth/userinfo.email',
        'openid',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/display-video'
    ],
    redirect_uri=f'{deployment_link}/api/callback',
)


def get_token_from_Flow():
    try:
        authorization_url, state = flow.authorization_url(prompt='consent')
        return authorization_url
    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        print(exc_type, fname, exc_tb.tb_lineno)
        return 'No token'


if __name__ == '__main__':
    get_token_from_Flow()
