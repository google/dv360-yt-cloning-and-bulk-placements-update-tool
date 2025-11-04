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
import time
import requests
import threading
from flask import current_app
from google.cloud import secretmanager
from google.oauth2 import service_account
from googleapiclient.discovery import build
from google.oauth2.credentials import Credentials
from dotenv import load_dotenv
from google.auth.transport.requests import Request
from google.auth import impersonated_credentials
from viewfromBq import token_in_database
from encryption import Encryption
import google

load_dotenv()
secret_name = os.environ.get("bq_secret")
project_number = os.environ.get("project_number")
api_service_name = os.environ.get("service_name")
api_version = os.environ.get("api_version")

ACCESS_TOKEN = None
TOKEN_EXPIRY = 0
LAST_USED_TIME = 0
TOKEN_IDLE_TIMEOUT = 30 * 60
TOKEN_LOCK = threading.Lock()

_onboard_service_cache = {}
_onboard_service_lock = threading.Lock()


class OnboardService:
    def __new__(cls, *args, **kwargs):
        """
        This ensures that only one instance is created and cached.
        """
        with _onboard_service_lock:
            instance = _onboard_service_cache.get("default")
            if instance:
                return instance
            instance = super(OnboardService, cls).__new__(cls)
            _onboard_service_cache["default"] = instance
            return instance

    def __init__(self):
        """
        The __init__ will still run every time OnboardService() is called.
        To avoid reinitializing multiple times, guard it.
        """
        if getattr(self, "_initialized", False):
            return

        self.api_service_name = os.environ.get("service_name")
        self.api_version = os.environ.get("api_version")

        self.user_credentials, self.project = google.auth.default(
            scopes=[
                'https://www.googleapis.com/auth/display-video',
                'https://www.googleapis.com/auth/display-video-user-management',
                'https://www.googleapis.com/auth/cloud-platform'
            ]
        )
        if not self.user_credentials.valid:
            self.user_credentials.refresh(Request())

        self.impersonated_credentials = self.impersonate_service_account(
            target_principal="test-video-ads@gatp-excellence.iam.gserviceaccount.com",
            target_scopes=[
                'https://www.googleapis.com/auth/display-video',
                'https://www.googleapis.com/auth/display-video-user-management',
                'https://www.googleapis.com/auth/cloud-platform'
            ]
        )

        self.discovery_url = 'https://displayvideo.googleapis.com/$discovery/rest?version=v4'

        self._initialized = True  # Prevent __init__ from running again

    def impersonate_service_account(self, target_principal, target_scopes, lifetime=3600):
        impersonated_creds = impersonated_credentials.Credentials(
            source_credentials=self.user_credentials,
            target_principal=target_principal,
            target_scopes=target_scopes,
            lifetime=lifetime
        )
        for scope in target_scopes:
            print(f"  - {scope}")
        return impersonated_creds

    def get_secret(self, secret_name):
        client_secretmanager = secretmanager.SecretManagerServiceClient(credentials=self.impersonated_credentials)
        response = client_secretmanager.access_secret_version(
            name=f"projects/{project_number}/secrets/{secret_name}/versions/latest"
        )
        secret_payload = response.payload.data.decode('UTF-8')
        return secret_payload

    def get_service(self):
        if self.impersonated_credentials:
            return build(
                api_service_name,
                api_version,
                credentials=self.impersonated_credentials,
                discoveryServiceUrl=self.discovery_url,
                cache_discovery=False
            )
        else:
            raise Exception("No valid credentials found")

    def fetch_user_id(self, service, email_id):
        email_filter = f'email:"{email_id}"'
        allowed_roles = {'ADMIN', 'ADMIN_PARTNER_CLIENT', 'STANDARD', 'STANDARD_PARTNER_CLIENT'}
        user_id = None
        page_token = None

        while True:
            user_response = service.users().list(filter=email_filter, pageToken=page_token, pageSize=200).execute()

            for user in user_response.get('users', []):
                for role in user.get('assignedUserRoles', []):
                    if role['userRole'] in allowed_roles:
                        user_id = user['userId']
                        return user_id, True

            # Update the page_token to fetch the next page
            page_token = user_response.get('nextPageToken')
            if not page_token:
                break

        return None, False

    def fetch_user_details(self, service, user_id):
        user_response = service.users().get(userId=user_id).execute()
        allowed_roles = {'ADMIN', 'ADMIN_PARTNER_CLIENT', 'STANDARD', 'STANDARD_PARTNER_CLIENT'}
        details_flag = False
        partner_list = []
        advertiser_list = []

        partner_ids = set()
        advertiser_ids = set()

        for role in user_response.get('assignedUserRoles', []):
            if role['userRole'] not in allowed_roles:
                continue

            if 'partnerId' in role:
                partner_ids.add(role['partnerId'])
                details_flag = True

            if 'advertiserId' in role:
                advertiser_ids.add(role['advertiserId'])

        batch = service.new_batch_http_request()

        def add_to_partner_list(request_id, response, exception):
            if exception is None:
                partner_list.append({
                    "name": response.get('displayName'),
                    "id": response.get('partnerId')
                })
            else:
                current_app.logger.error(f"Error fetching partner details for request {request_id}: {exception}")

        def add_to_advertiser_list(request_id, response, exception):
            if exception is None:
                advertiser_list.append({
                    "name": response.get('displayName'),
                    "id": response.get('advertiserId'),
                    "timezone": response.get('generalConfig', {}).get('timeZone', None),
                    "currency_code": response.get('generalConfig', {}).get('currencyCode', None),
                    "floodlight_config_Id": response.get('adServerConfig', {}).get('cmHybridConfig', {}).get(
                        'cmFloodlightConfigId', "")
                })
            else:
                current_app.logger.error(f"Error fetching advertiser details for request {request_id}: {exception}")

        for partner_id in partner_ids:
            batch.add(
                service.partners().get(partnerId=partner_id),
                callback=add_to_partner_list
            )
        for advertiser_id in advertiser_ids:
            batch.add(
                service.advertisers().get(advertiserId=advertiser_id),
                callback=add_to_advertiser_list
            )

        batch.execute()
        combined_data = {
            "partners": partner_list,
            "advertisers": advertiser_list
        }

        details_flag = bool(partner_list or advertiser_list)
        return combined_data, details_flag


class Onboard:
    onboard_service = OnboardService()

    def __init__(self, user_email=None):
        self.user_email = user_email
        self.access_token = None
        self.service = None  # Store the service instance here
        self.onboard_service = OnboardService()
        self.client_id = self.onboard_service.get_secret(os.environ.get("CLIENT_ID_NAME"))
        self.client_secret = self.onboard_service.get_secret(os.environ.get("CLIENT_SECRET_NAME"))
        self.refresh_token = None

    def get_user_credentials(self):
        """
        Thread-safe, uses global ACCESS_TOKEN cache.
        Uses self.refresh_token always — never global REFRESH_TOKEN.
        Also expires token if idle for TOKEN_IDLE_TIMEOUT seconds.
        """
        global ACCESS_TOKEN, TOKEN_EXPIRY, LAST_USED_TIME

        now = time.time()

        with TOKEN_LOCK:

            if ACCESS_TOKEN:
                idle_duration = now - LAST_USED_TIME

                if idle_duration >= TOKEN_IDLE_TIMEOUT:
                    print(f" Idle timeout exceeded. Clearing token cache.")
                    ACCESS_TOKEN = None
                    self.access_token = None
                    TOKEN_EXPIRY = 0
                    LAST_USED_TIME = 0

                elif now < TOKEN_EXPIRY:
                    self.access_token = ACCESS_TOKEN
                    LAST_USED_TIME = now
                    return ACCESS_TOKEN

            if not self.refresh_token:
                if not self.user_email:
                    raise Exception("User email is missing. Cannot fetch refresh token.")

                self.refresh_token = self.get_retrieve_refresh_token()

            if not self.refresh_token:
                raise Exception("No valid refresh token available.")

            url = "https://oauth2.googleapis.com/token"
            data = {
                "grant_type": "refresh_token",
                "client_id": self.client_id,
                "client_secret": self.client_secret,
                "refresh_token": self.refresh_token
            }
            response = requests.post(url, data=data)

            if response.status_code == 200:
                response_json = response.json()
                self.access_token = ACCESS_TOKEN = response_json.get("access_token")
                expires_in = response_json.get("expires_in", 1300)
                TOKEN_EXPIRY = time.time() + expires_in - 60  # buffer
                LAST_USED_TIME = time.time()

                return ACCESS_TOKEN

            else:
                raise Exception(f"Failed to get access token: {response.text}")

    def get_retrieve_refresh_token(self):
        """Fetch and decrypt the refresh token from DB."""
        try:

            refresh_token_encrypted = token_in_database(Email=self.user_email)
            if not refresh_token_encrypted:
                logging.warning(f"No refresh token found for user: {self.user_email}")
                return None

            refresh_token_data = Encryption.decrypt_message(refresh_token_encrypted)
            refresh_token_dict = json.loads(refresh_token_data)
            refresh_token = refresh_token_dict.get('refresh_token')

            if not refresh_token:
                logging.warning(f"Refresh token missing in decrypted data for user: {self.user_email}")
                return None

            return refresh_token

        except json.JSONDecodeError as e:
            logging.error(f"Failed to decode refresh token JSON for user {self.user_email}: {str(e)}")
            return None
        except Exception as e:
            logging.error(f"Unexpected error retrieving refresh token for user {self.user_email}: {str(e)}")
            return None

    def get_service(self):
        if not self.service:
            if not self.access_token:
                self.get_user_credentials()

            if self.access_token:
                credentials = Credentials(token=self.access_token)
                self.service = build(
                    api_service_name,
                    api_version,
                    credentials=credentials,
                    discoveryServiceUrl=self.onboard_service.discovery_url,
                    cache_discovery=False
                )
            else:
                raise Exception("Failed to create service; access token is missing.")
        return self.service

    def fetch_part_adv_list(self, partner_id):
        service = self.get_service()
        all_advertisers = []
        next_page_token = None

        while True:
            request = service.advertisers().list(
                partnerId=partner_id,
                pageSize=200,
                pageToken=next_page_token
            )
            response = request.execute()
            advertisers_list = [
                {
                    'Name': advertiser['displayName'],
                    'Id': advertiser['advertiserId'],
                    'timezone': advertiser['generalConfig'].get('timeZone', None),
                    'currency_code': advertiser['generalConfig'].get('currencyCode', None),
                    'Floodlight_config_Id': advertiser['adServerConfig'].get('cmHybridConfig', {}).get(
                        'cmFloodlightConfigId', "")
                }
                for advertiser in response.get('advertisers', [])
            ]

            all_advertisers.extend(advertisers_list)

            next_page_token = response.get('nextPageToken', None)
            if not next_page_token:
                break

        return all_advertisers

    def fetch_partner_name(self, advertiser_id):
        service = self.get_service()
        advertiser_details = service.advertisers().get(
            advertiserId=advertiser_id).execute()
        partner_id = advertiser_details['partnerId']
        partner_details = service.partners().get(
            partnerId=partner_id).execute()
        partner_name = partner_details['displayName']
        return partner_name, partner_id


def clear_token_cache():
    global ACCESS_TOKEN, TOKEN_EXPIRY, LAST_USED_TIME

    with TOKEN_LOCK:
        ACCESS_TOKEN = None
        TOKEN_EXPIRY = 0

        LAST_USED_TIME = 0

    return {
        "status": "success",
        "message": "Access token cache cleared successfully."
    }


def clear_access_token_if_idle():
    """
    Runs forever in background.
    Every 60s, checks idle duration.
    Clears ACCESS_TOKEN if idle for too long.
    """
    global ACCESS_TOKEN, TOKEN_EXPIRY, LAST_USED_TIME

    while True:
        time.sleep(60)  # Check every 60s
        now = time.time()

        with TOKEN_LOCK:
            if ACCESS_TOKEN:
                idle_duration = now - LAST_USED_TIME

                if idle_duration >= TOKEN_IDLE_TIMEOUT:
                    ACCESS_TOKEN = None
                    TOKEN_EXPIRY = 0
                    LAST_USED_TIME = 0
                else:
                    pass
            else:
                pass


def access_token_call(refresh_token_encrypted):
    global ACCESS_TOKEN, TOKEN_EXPIRY, LAST_USED_TIME
    try:
        refresh_token_data = Encryption.decrypt_message(refresh_token_encrypted)
        refresh_token_dict = json.loads(refresh_token_data)
        refresh_token = refresh_token_dict.get('refresh_token')
        url = "https://oauth2.googleapis.com/token"
        onboard_service = OnboardService()
        client_id = onboard_service.get_secret(os.environ.get("CLIENT_ID_NAME"))
        client_secret = onboard_service.get_secret(os.environ.get("CLIENT_SECRET_NAME"))
        data = {
            "grant_type": "refresh_token",
            "client_id": client_id,
            "client_secret": client_secret,
            "refresh_token": refresh_token
        }
        response = requests.post(url, data=data)

        if response.status_code == 200:
            response_json = response.json()
            ACCESS_TOKEN = response_json.get("access_token")
            expires_in = response_json.get("expires_in", 1300)
            TOKEN_EXPIRY = time.time() + expires_in - 60  # buffer
            LAST_USED_TIME = time.time()

            return ACCESS_TOKEN

        else:
            ACCESS_TOKEN = None
            TOKEN_EXPIRY = 0
            LAST_USED_TIME = 0
    except Exception as e:
        ACCESS_TOKEN = None
        TOKEN_EXPIRY = 0
        LAST_USED_TIME = 0