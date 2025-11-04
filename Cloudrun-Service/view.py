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
import logging
import os
import requests
from flask import current_app
from google.cloud import bigquery
import requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from google.cloud import secretmanager
from google.auth import impersonated_credentials
from encryption import Encryption
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
import google
from google.auth.transport.requests import Request

PROJECT_ID = os.environ.get("PROJECT_ID")
project_number = os.environ.get("project_number")
TASK_LOCATION = os.environ.get("TASK_LOCATION")
TASK_QUEUE = os.environ.get("TASK_QUEUE")
WORKER_URL = os.environ.get("WORKER_URL")
cloud_run_url = os.environ.get("CLOUD_RUN_URL")
VERIFY_OIDC = os.environ.get("VERIFY_OIDC", "true").lower() in ("1", "true", "yes")
DATASET_ID = os.environ.get("DATASET_ID")
table_id = os.environ.get("TELEMETRY_TABLE")


def get_data_from_bq(query, query_params=None):
    client = bigquery.Client()
    try:
        job_config = bigquery.QueryJobConfig(query_parameters=query_params)
        query_job = client.query(query, job_config=job_config)
        return query_job.result()
    except Exception:
        current_app.logger.exception("BigQuery query failed")
        return None


def token_in_database(email: str) -> str | None:
    query = f'''
        SELECT Refresh_token
        FROM `{PROJECT_ID}.{DATASET_ID}.workspace`
        WHERE Email = @email
        ORDER BY Loaded_Time DESC
        LIMIT 1
    '''
    query_params = [
        bigquery.ScalarQueryParameter("email", "STRING", email)
    ]
    results = get_data_from_bq(query, query_params)
    if results:
        for row in results:
            return row.values()[0]
    return None


def get_refresh_token_for_user(user_email: str):
    token_encrypted = token_in_database(email=user_email)
    if not token_encrypted:
        return None
    decrypted = Encryption.decrypt_message(token_encrypted)
    payload = json.loads(decrypted)
    return payload.get("refresh_token")


def exchange_refresh_token_for_access_token(refresh_token: str, client_id: str, client_secret: str) -> dict:
    from app import OAUTH_TOKEN_URL
    data = {
        "grant_type": "refresh_token",
        "client_id": client_id,
        "client_secret": client_secret,
        "refresh_token": refresh_token
    }

    resp = requests.post(OAUTH_TOKEN_URL, data=data, timeout=30)
    resp.raise_for_status()
    return resp.json()


def build_sdf_upload_service_for_user(user_email: str):
    try:
        onboard_client = Onboard(user_email=user_email)
        pilot_client = onboard_client.get_sdf_upload_service()
        return pilot_client
    except Exception as e:
        current_app.logger.error(f"Failed to build service for user {user_email}: {e}")
        raise


def verify_oidc_token(auth_header):
    if not auth_header:
        raise Exception("Missing Authorization header")
    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise Exception("Invalid Authorization header format")
    token = parts[1]
    request = google_requests.Request()
    return id_token.verify_oauth2_token(token, request, audience=cloud_run_url)


class OnboardService:
    def __init__(self):
        self.api_service_name = os.environ.get("service_name")
        self.api_version = os.environ.get("api_version")
        self.project_number = os.environ.get("project_number")

        self.user_credentials, self.project = google.auth.default(
            scopes=['https://www.googleapis.com/auth/cloud-platform']
        )
        if not self.user_credentials.valid:
            self.user_credentials.refresh(Request())
        self.target_principal = os.environ.get("SERVICE_ACCOUNT_EMAIL")
        self.impersonated_credentials = impersonated_credentials.Credentials(
            source_credentials=self.user_credentials,
            target_principal=self.target_principal,
            target_scopes=['https://www.googleapis.com/auth/cloud-platform'],
            lifetime=3600
        )

    def get_secret(self, secret_name: str) -> str:
        """Fetches a secret from Secret Manager using impersonated credentials."""
        client = secretmanager.SecretManagerServiceClient(credentials=self.impersonated_credentials)
        name = f"projects/{self.project_number}/secrets/{secret_name}/versions/latest"
        response = client.access_secret_version(name=name)
        return response.payload.data.decode('UTF-8')


class Onboard:
    def __init__(self, user_email: str):
        if not user_email:
            raise ValueError("Onboard class must be initialized with a user_email.")
        self.user_email = user_email
        self.onboard_service = OnboardService()

    def _get_refresh_token(self) -> str:
        """Fetches and decrypts the user's refresh token from BigQuery."""
        refresh_token_encrypted = token_in_database(email=self.user_email)
        if not refresh_token_encrypted:
            raise Exception(f"No refresh token found for user: {self.user_email}")
        try:
            refresh_token_data = Encryption.decrypt_message(refresh_token_encrypted)
            refresh_token_dict = json.loads(refresh_token_data)
            refresh_token = refresh_token_dict.get('refresh_token')
            if not refresh_token:
                raise Exception(f"Refresh token missing in decrypted data for user: {self.user_email}")
            return refresh_token
        except Exception as e:
            logging.error(f"Failed to get/decrypt refresh token for {self.user_email}: {e}")
            raise

    def _get_access_token(self) -> str:
        """
        Performs the OAuth token exchange. This is now called every time it's
        needed, ensuring a fresh token without relying on a faulty cache.
        """
        refresh_token = self._get_refresh_token()
        client_id = self.onboard_service.get_secret(os.environ.get("CLIENT_ID_NAME"))
        client_secret = self.onboard_service.get_secret(os.environ.get("CLIENT_SECRET_NAME"))

        response = requests.post(
            "https://oauth2.googleapis.com/token",
            data={
                "grant_type": "refresh_token",
                "client_id": client_id,
                "client_secret": client_secret,
                "refresh_token": refresh_token
            },
            timeout=300
        )
        response.raise_for_status()
        return response.json()["access_token"]

    def get_sdf_upload_service(self):
        """
        Builds a new DV360 service client with SDF Upload pilot endpoints.
        This is the primary method your worker should call.
        """
        access_token = self._get_access_token()
        api_key = self.onboard_service.get_secret(os.environ.get("dv360_api_key"))
        if not api_key:
            raise Exception("Must supply API key for pilot Discovery.")

        creds = Credentials(token=access_token)
        discovery_url = (
            "https://displayvideo.googleapis.com/"
            f"$discovery/rest?version=v4&labels=SDF_UPLOAD_ALPHA&key={api_key}"
        )
        return build(
            os.environ.get("service_name"),
            os.environ.get("api_version"),
            credentials=creds,
            discoveryServiceUrl=discovery_url
        )
