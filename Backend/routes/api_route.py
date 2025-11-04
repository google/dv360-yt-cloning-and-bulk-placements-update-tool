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

import asyncio
import hashlib
import logging
import re
import os
import pandas as pd
from google.cloud import secretmanager
import csv, json

from datetime import datetime, date, timezone
from flask import Flask, jsonify, Blueprint, request
from flask_cors import CORS, cross_origin
from googleapiclient.discovery import build
from google.cloud import bigquery
from google.oauth2 import service_account
from encryption import Encryption
from get_ref_tk import get_token_from_Flow
from repo.onboard_repo import Onboard, OnboardService ,clear_token_cache, access_token_call, ACCESS_TOKEN, TOKEN_EXPIRY, LAST_USED_TIME
from sendtoBq import send_to_Bigquery
from viewfromBq import  token_in_database
# from spreadsheet.spreadsheet_creation import *
from flask import render_template_string, send_file, request
import io
import zipfile
import sys
from get_ref_tk import get_token_from_InstalledAppFlow, flow
from google.oauth2 import id_token
from google.auth.transport import requests
import time
from urllib.parse import urlparse, parse_qs
from routes.decorator import timing_calculator, timing_calculator_async

current_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.dirname(current_dir)

PROJECT_ID = os.environ.get('PROJECT_ID')
TOOL_ID = os.environ.get('TOOL_ID')
TOOL_NAME = os.environ.get('TOOL_NAME')
TOOL_VERSION = os.environ.get('TOOL_VERSION')

bq_secret_name = os.environ.get("bq_secret")
project_number = os.environ.get("project_number")
DATASET_ID = os.environ.get("DATASET_ID")
TOOL_AGENCY_NAME = os.environ.get('TOOL_AGENCY_NAME')

client_secretmanager = secretmanager.SecretManagerServiceClient()

response = client_secretmanager.access_secret_version(
    name=f"projects/{project_number}/secrets/{bq_secret_name}/versions/latest")
bq_creds_secret = response.payload.data.decode('UTF-8')
bq_creds_secret_info = json.loads(bq_creds_secret)
credentials = service_account.Credentials.from_service_account_info(bq_creds_secret_info)

onboardApi = Blueprint("onboardApi", __name__, url_prefix='/api')


@onboardApi.route('/login/authorized')
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def authorized():
    """
    Handle authorization endpoint for user login.

    This function checks if a refresh token exists for the given user email.
    If not, it initiates the OAuth flow to obtain authorization URL for user consent.

    Returns:
        JSON response indicating the status of authorization.
    """
    global ACCESS_TOKEN, TOKEN_EXPIRY, LAST_USED_TIME
    try:
        user_email = request.args.get('user_email')

        refresh_token_encrypted = token_in_database(Email=user_email)

        if not refresh_token_encrypted:
            authorization_url = get_token_from_Flow()
            return jsonify({'status': 'pending', 'authorization_url': authorization_url})

        access_token_call(refresh_token_encrypted)

        return jsonify({'status': 'complete', 'success': True}), 200
    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        return jsonify({'status': 'error', 'success': False, 'message': str(e)})


def decode_google_oauth_token(token):
    try:
        id_info = id_token.verify_oauth2_token(token, requests.Request())

        user_id = id_info['sub']
        user_email = id_info['email']
        user_name = id_info.get('name', 'Unknown')
        profile_photo_url = id_info.get('picture', None)

        return user_id, user_email, user_name, profile_photo_url
    except ValueError:
        # Token is invalid
        return None, None, None, None


# Function to handle callback after user consent
@onboardApi.route("/callback")
@cross_origin(
    supports_credentials=True,
    origins="*",
    allow_headers=["Accept", "Content-Type", "Authorization"],
    methods=["GET", "POST", "PUT", "DELETE"]
)
def callback():
    """
    Handle callback endpoint after user authorization.

    This function fetches the OAuth token from the authorization_url after user consent,
    It extracts user credentials, encrypts them and then
    sends the encrypted credentials to BigQuery for storage.

    Returns:
        HTML response with a script to notify and close the authorization window.
    """
    try:

        # Fetch OAuth token from callback URL
        flow.fetch_token(authorization_response=request.url)
        credentials = flow.credentials
        json.loads(credentials.to_json())

        # Decode user credentials from Google OAuth token
        if credentials._id_token:
            user_id, user_email, user_name, profile_photo_url = decode_google_oauth_token(credentials._id_token)
        else:
            user_name = None
            user_email = None

        # Get current datetime for logging
        current_datetime = datetime.now()
        formatted_datetime = current_datetime.strftime("%Y-%m-%d %H:%M:%S")

        # Encrypt credentials before storage
        credentials_encrypted = Encryption.encrypt_message(credentials.to_json())

        # Prepare data dictionary for BigQuery insertion
        dic = {
            "Client_Name": [f"{user_name}"],
            "Email": [f"{user_email}"],
            "Refresh_token": [credentials_encrypted],
            "Loaded_Time": [f"{formatted_datetime}"]
        }

        # Define BigQuery schema for data insertion
        schema = [
            bigquery.SchemaField("Client_Name", "STRING"),
            bigquery.SchemaField("Email", "STRING"),
            bigquery.SchemaField("Refresh_token", "BYTES"),
            bigquery.SchemaField("Loaded_Time", "STRING")
        ]
        table_id = 'workspace'

        # Send data to BigQuery for storage
        send_to_Bigquery(dic, schema, table_id)

        # Return HTML response to notify and close the authorization window
        return '''
        <html>
        <body>
            <script>
                // Notify the original window
                window.opener.postMessage('Your credentials have been onboarded securely.', '*');
                // Close this window
                window.close();
            </script>
            Authorization complete! You can close this window now.
        </body>
        </html>
        '''

    except Exception as e:
        # Handle any exceptions and return error response
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        return jsonify({'error': str(e), 'error location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"})


@timing_calculator
def create_spreadsheet(creds, title):
    from googleapiclient.discovery import build
    from googleapiclient.errors import HttpError
    try:
        service = build("sheets", "v4", credentials=creds)
        spreadsheet = {"properties": {"title": title}}
        spreadsheet = (
            service.spreadsheets()
            .create(body=spreadsheet, fields="spreadsheetId")
            .execute()
        )
        return spreadsheet.get("spreadsheetId")
    except HttpError as error:
        print(f"An error occurred: {error}")
        return error


api_service_name = "youtube"
api_version = os.environ.get('YouTube_api_version')
onboard_service = OnboardService()
api_key = onboard_service.get_secret(os.environ.get("youtube_api_key_name"))
youtube = build(api_service_name, api_version, developerKey=api_key)


# Function to get video details from YouTube API
def get_video_details(video_id):
    request = youtube.videos().list(
        id=video_id,
        part="statistics,topicDetails,snippet,contentDetails",
    )
    response = request.execute()
    return response


# Route to handle video details request
@onboardApi.route('/video-details', methods=['POST'])
def video_details():
    try:
        request_data = request.get_json()
        video_id = request_data.get('videoID')
        if not video_id:
            return jsonify({'error': 'videoID is required'}), 400

        # Get video details from YouTube API
        response = get_video_details(video_id)

        # Extract duration from response
        duration = response['items'][0]['contentDetails']['duration']

        # Process duration string
        hours, minutes, seconds = 0, 0, 0
        duration_components = duration.split('PT')[1]

        if 'H' in duration_components:
            hours = int(duration_components.split('H')[0])
            duration_components = duration_components.split('H')[1]

        if 'M' in duration_components:
            if 'H' not in duration_components:
                minutes = int(duration_components.split('M')[0])
                duration_components = duration_components.split('M')[1]
            else:
                minutes = int(duration_components.split('H')[1].split('M')[0])
                duration_components = duration_components.split('M')[1]

        if 'S' in duration_components:
            if 'M' not in duration_components:
                seconds = int(duration_components.split('S')[0])
            else:
                seconds = int(duration_components.split('M')[1].split('S')[0])

        total_seconds = hours * 3600 + minutes * 60 + seconds

        # Prepare response
        response_data = {
            'total_seconds': total_seconds
        }

        return jsonify(response_data)

    except KeyError as e:
        return jsonify({'error': f'KeyError: {e}'}), 400
    except ValueError as e:
        return jsonify({'error': f'ValueError: {e}'}), 400
    except Exception as e:
        return jsonify({'error': f'An unexpected error occurred: {e}'}), 500

@onboardApi.route('/video-duration_multiple', methods=['POST'])
def video_details_multiple():
    try:
        request_data = request.get_json()
        video_ids_input = request_data.get('video_ids')
        if not video_ids_input:
            return jsonify({'error': 'video_ids is required'}), 400

        if not isinstance(video_ids_input, list):
            return jsonify({'error': 'video_ids should be a list'}), 400

        response_data = []
        invalid_video_ids = {}

        for video in video_ids_input:
            video_id = extract_video_id(video)
            try:
                response = get_video_details(video_id)
                # Check if the video exists and has contentDetails
                if 'items' in response and response['items'] and 'contentDetails' in response['items'][0]:
                    duration = response['items'][0]['contentDetails']['duration']
                    hours, minutes, seconds = 0, 0, 0
                    duration_components = duration.split('PT')[1]

                    if 'H' in duration_components:
                        hours = int(duration_components.split('H')[0])
                        duration_components = duration_components.split('H')[1]

                    if 'M' in duration_components:
                        if 'H' not in duration_components:
                            minutes = int(duration_components.split('M')[0])
                            duration_components = duration_components.split('M')[1]
                        else:
                            minutes = int(duration_components.split('H')[1].split('M')[0])
                            duration_components = duration_components.split('M')[1]

                    if 'S' in duration_components:
                        if 'M' not in duration_components:
                            seconds = int(duration_components.split('S')[0])
                        else:
                            seconds = int(duration_components.split('M')[1].split('S')[0])

                    total_seconds = hours * 3600 + minutes * 60 + seconds
                    response_data.append({video_id: total_seconds})
                else:
                    invalid_video_ids[video_id] = "Invalid or not found"
            except Exception:
                invalid_video_ids[video_id] = "Invalid or not found"

        # Return both valid and invalid video IDs as per expected response
        return jsonify(response_data + [{"invalid_videoIds": invalid_video_ids}])

    except KeyError as e:
        return jsonify({'error': f'KeyError: {e}'}), 400
    except ValueError as e:
        return jsonify({'error': f'ValueError: {e}'}), 400
    except Exception as e:
        return jsonify({'error': f'An unexpected error occurred: {e}'}), 500


def extract_video_id(video_input):
    """
    Extracts and returns the video ID from a URL or returns the input if it's already an ID.
    """
    if isinstance(video_input, str) and video_input.startswith("http"):
        parsed_url = urlparse(video_input)
        query_params = parse_qs(parsed_url.query)
        # Standard YouTube URL: extract 'v' parameter
        video_id = query_params.get("v")
        if video_id:
            return video_id[0]
        else:
            # For shortened URLs like 'youtu.be/VIDEO_ID'
            return parsed_url.path.strip("/")
    else:
        return video_input



def extract_handle(input_str):
    url_pattern = r"(https?://)?(www\.)?youtube\.com/@([^/]+)"
    match = re.search(url_pattern, input_str)
    if match:
        return match.group(3)  # Extract the handle part
    return input_str  # Return the input as it is if it doesn't match the URL pattern


# Route to fetch channel IDs
@onboardApi.route('/get_channel_ids', methods=['POST'])
def get_channel_ids():
    # Get handles from request
    request_data = request.get_json()
    handles = request_data.get('handles', [])

    if not handles:
        return jsonify({'error': 'handles is required'}), 400

    # Process handles
    cleaned_handles = [extract_handle(handle) for handle in handles]

    # channel_ids = {}
    channel_ids_list = []

    for handle in cleaned_handles:
        youtube_request = youtube.channels().list(
            part='id',
            forHandle=handle
            # forUsername=handle
        )

        response = youtube_request.execute()

        if 'items' in response and response['items']:
            channel_id = response['items'][0]['id']
            channel_ids_list.append({'handle': handle, 'channel_id': channel_id})
        else:
            channel_ids_list.append({'handle': handle, 'channel_id': 'Not Found'})

    return jsonify(channel_ids_list)


def csv_to_json(csv_file, encoding='utf-8'):
    data = []
    with open(csv_file, 'r', encoding=encoding) as file:
        reader = csv.DictReader(file)
        for row in reader:
            data.append(row)
        return json.dumps(data)


@onboardApi.route('/get_automated_rules', methods=['GET', 'POST'])
def update_script():
    # Receive inputs from the frontend
    data = request.get_json()
    input_data = data.get('automatedRulesPayload')

    # Extract input values from the list of dictionaries
    campaign_type = input_data[0].get('campaignType', '').strip()
    conditions = input_data[0].get('conditions', '').strip().lower()
    criteria = input_data[0].get('criteria', '').strip()
    value = input_data[0].get('value', '').strip()
    date_range = input_data[0].get('dateRange', '').strip().upper()
    user_email = input_data[0].get('userEmail', '').strip()
    # action = input_data[0].get('action', '').strip().lower()
    action = input_data[0].get('action', '').split()[0].lower()

    # Read the script file
    js_file_path = os.path.join(backend_dir, 'routes/automated_rules.js')
    with open(js_file_path, 'r') as scriptFile:
        template_script = scriptFile.read()

    # Render the script template with received values
    modified_content = render_template_string(
        template_script,
        campaignType=campaign_type,
        conditions=conditions,
        criteria=criteria,
        value=value,
        dateRange=date_range,
        userEmail=user_email,
        action=action
    )

    # Create a zip archive with the modified script
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'a', zipfile.ZIP_DEFLATED, False) as zip_file:
        zip_file.writestr('automated_rules.js', modified_content)
    zip_buffer.seek(0)

    # Send the zip file as a response
    return send_file(
        zip_buffer,
        mimetype='application/zip',
        as_attachment=True,
        download_name='updated_automated_rules.zip'
    )



@onboardApi.route('/login/fetch_list')
@timing_calculator
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def fetch_list():
    email_id = request.args.get('user_email')
    ob = OnboardService()

    # Authenticate if necessary
    # if ob.user_credentials is None:
    #     ob.authenticate_service_account()

    service = ob.get_service()
    user_id, is_allowed = ob.fetch_user_id(service, email_id)
    if not is_allowed:
        return jsonify({"is_allowed": False})

    if user_id:
        combined_details, details_flag = ob.fetch_user_details(service, user_id)
        # return jsonify({'details': combined_details, 'flag': details_flag, 'is_allowed': True})
        return jsonify({'details': combined_details, 'is_allowed': True})
    else:
        return jsonify({"is_allowed": False})


@onboardApi.route('/login/fetch_part_adv_list')
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def fetch_part_adv_list():
    partner_id = request.args.get('partner_id')
    user_email = request.args.get('user_email')

    if not partner_id or not user_email:
        return jsonify({"status": "error", "message": "partner_id and user_email are required."}), 400

    # refresh_token = retrieve_refresh_token(user_email)
    # if not refresh_token:
    #     return jsonify({"status": "error", "message": "Invalid user or missing refresh token."}), 401

    # ob = Onboard(refresh_token=refresh_token)
    ob = Onboard(user_email=user_email)

    try:
        advertisers_list = ob.fetch_part_adv_list(partner_id)
        return jsonify({'partAdvList': advertisers_list})
    except Exception as e:
        return jsonify({"status": "error", "message": f"An error occurred: {str(e)}"}), 500


def check_record_exists(identifier, table_data, customer_id):
    client = bigquery.Client(project=PROJECT_ID)
    query = f"""
            SELECT 1
            FROM `{table_data}`
            WHERE LOWER(Identifier) = LOWER(@identifier) AND LOWER(Customer_ID) = LOWER(@customer_id)
            LIMIT 1
        """
    query_params = [bigquery.ScalarQueryParameter("identifier", "STRING", identifier),
                    bigquery.ScalarQueryParameter("customer_id", "STRING", customer_id)]
    job_config = bigquery.QueryJobConfig(
        query_parameters=query_params
    )
    query_job = client.query(query, job_config=job_config)
    result = query_job.result()
    return len(list(result)) > 0


def update_timestamp_generation(identifier, table_data):
    client = bigquery.Client(project=PROJECT_ID)
    current_datetime_utc = datetime.now(timezone.utc)
    formatted_datetime = current_datetime_utc.strftime("%Y-%m-%d %H:%M:%S")

    query = f"""
        UPDATE `{table_data}`
        SET Timestamp_End = @timestamp_end
        WHERE Identifier = @identifier
    """

    query_params = [
        bigquery.ScalarQueryParameter("identifier", "STRING", identifier),
        bigquery.ScalarQueryParameter("timestamp_end", "STRING", formatted_datetime)
    ]

    job_config = bigquery.QueryJobConfig(
        query_parameters=query_params
    )
    query_job = client.query(query, job_config=job_config)
    query_job.result()


def retrieve_refresh_token(user_email):
    """Fetch and decrypt the refresh token from the database."""
    try:
        refresh_token_encrypted = token_in_database(Email=user_email)
        if not refresh_token_encrypted:
            logging.warning(f"No refresh token found for user: {user_email}")
            return None

        refresh_token_data = Encryption.decrypt_message(refresh_token_encrypted)
        refresh_token_dict = json.loads(refresh_token_data)
        refresh_token = refresh_token_dict.get('refresh_token')

        if not refresh_token:
            logging.warning(f"Refresh token is missing in decrypted data for user: {user_email}")
            return None

        return refresh_token

    except json.JSONDecodeError as e:
        logging.error(f"Failed to decode refresh token JSON for user {user_email}: {str(e)}")
        return None
    except Exception as e:
        logging.error(f"Unexpected error retrieving refresh token for user {user_email}: {str(e)}")
        return None


@onboardApi.route('/login/fetch_partner_name')
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def fetch_partner_name():
    advertiser_id = request.args.get('advertiser_id')
    user_email = request.args.get('user_email')
    # refresh_token = retrieve_refresh_token(user_email)
    # ob = Onboard(refresh_token=refresh_token)
    ob = Onboard(user_email=user_email)
    partner_name, partner_id = ob.fetch_partner_name(advertiser_id)

    return jsonify({
        'partnerName': partner_name,
        'partnerId': partner_id
    })


@onboardApi.route('/login/get_secret')
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def get_secret():
    client = secretmanager.SecretManagerServiceClient()
    secret_name = 'projects/gatp-excellence/secrets/ENCRYPTION_KEY_telemetry/1/latest'
    response = client.access_secret_version(name=secret_name)
    secret = response.payload.data.decode('UTF-8')
    return jsonify({'secret': secret})

@onboardApi.route('/clear_token_cache_api',methods=['POST'])
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def clear_token_cache_api():

    """
    API endpoint to clear the global access token cache.
    """
    result = clear_token_cache()
    return jsonify(result), 200

if __name__ == '__main__':
    pass