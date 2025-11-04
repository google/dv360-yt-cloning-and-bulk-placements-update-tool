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

import sys
from flask import redirect, url_for, session, current_app
from flask_cors import CORS, cross_origin
from flask_oauthlib.client import OAuth
import os
from dotenv import load_dotenv
from google.cloud import bigquery
from google.oauth2 import service_account
import json
import tempfile
import time
from flask_compress import Compress

from routes.campaign import campaignApi
from upload import uploadApi

load_dotenv()

from sendtoBq import send_to_Bigquery
from viewfromBq import token_in_database
from encryption import Encryption
from datetime import datetime
from flask import Flask, jsonify, request
from routes.api_route import onboardApi
from get_ref_tk import get_token_from_InstalledAppFlow, flow
from google.cloud import secretmanager
from apscheduler.schedulers.background import BackgroundScheduler
from werkzeug.exceptions import HTTPException
from repo.onboard_repo import clear_access_token_if_idle

PROJECT_ID = os.environ.get('PROJECT_ID')
project_number = os.environ.get("project_number")
app_secret_key_name = os.environ.get("APP_SECRET_KEY_NAME")
client_id_name = os.environ.get("CLIENT_ID_NAME")
client_secret_name = os.environ.get("CLIENT_SECRET_NAME")
client_secretmanager = secretmanager.SecretManagerServiceClient()

app = Flask(__name__)
Compress(app)
CORS(app, supports_credentials=True, origins="*", allow_headers="*", methods=["GET", "POST", "PUT", "DELETE"])


def cleanup_old_temp_files():
    temp_dir = tempfile.gettempdir()
    current_time = time.time()

    for filename in os.listdir(temp_dir):
        if filename.startswith('sdf_') and filename.endswith('.json'):
            file_path = os.path.join(temp_dir, filename)
            try:
                file_age = current_time - os.path.getmtime(file_path)
                if file_age > 1800:
                    os.remove(file_path)
                    current_app.logger.info(f"Deleted old temp file: {file_path}")
            except Exception as e:
                current_app.logger.error(f"Failed to delete temp file {file_path}: {e}")


scheduler = BackgroundScheduler()
scheduler.add_job(cleanup_old_temp_files, 'interval', minutes=60)
scheduler.add_job(clear_access_token_if_idle, 'interval', minutes=60)
scheduler.start()


@app.errorhandler(HTTPException)
def handle_http_exception(e):
    current_app.logger.warning(f"HTTP Error: {e.description}")
    return jsonify({"error": e.description}), e.code


@app.errorhandler(Exception)
def handle_general_exception(e):
    current_app.logger.error(f"Unexpected Error: {str(e)}")
    return jsonify({"error": "An internal error occurred"}), 500


response_app_secret_key = client_secretmanager.access_secret_version \
    (name=f"projects/{project_number}/secrets/{app_secret_key_name}/versions/latest")
app_secret_key = response_app_secret_key.payload.data.decode('UTF-8')
app.secret_key = app_secret_key

app.register_blueprint(onboardApi)
app.register_blueprint(campaignApi)
app.register_blueprint(uploadApi)

response_google_client_id = client_secretmanager.access_secret_version \
    (name=f"projects/{project_number}/secrets/{client_id_name}/versions/latest")
response_client_secret = client_secretmanager.access_secret_version \
    (name=f"projects/{project_number}/secrets/{client_secret_name}/versions/latest")

google_client_id = response_google_client_id.payload.data.decode('UTF-8')
google_client_secret = response_client_secret.payload.data.decode('UTF-8')
google_redirect_uri = '/authorize'

oauth = OAuth(app)
google = oauth.remote_app(
    'google',
    consumer_key=google_client_id,
    consumer_secret=google_client_secret,
    request_token_params={
        'scope': 'email profile',
    },
    base_url='https://www.googleapis.com/oauth2/v1/',
    request_token_url=None,
    access_token_method='POST',
    access_token_url='https://accounts.google.com/o/oauth2/token',
    authorize_url='https://accounts.google.com/o/oauth2/auth',
)
from google.oauth2 import id_token
from google.auth.transport import requests


def decode_google_oauth_token(token):
    try:
        id_info = id_token.verify_oauth2_token(token, requests.Request())

        # Access token claims
        user_id = id_info['sub']
        user_email = id_info['email']
        user_name = id_info.get('name', 'Unknown')
        profile_photo_url = id_info.get('picture', None)

        return user_id, user_email, user_name, profile_photo_url
    except ValueError:
        return None, None, None, None


@app.route("/callback")
def callback():
    try:
        flow.fetch_token(authorization_response=request.url)

        credentials = flow.credentials
        credentials_new = json.loads(credentials.to_json())

        if credentials._id_token:
            user_id, user_email, user_name, profile_photo_url = decode_google_oauth_token(credentials._id_token)
        else:
            user_name = None
            user_email = None

        current_datetime = datetime.now()
        formatted_datetime = current_datetime.strftime("%Y-%m-%d %H:%M:%S")

        credentials_encrypted = Encryption.encrypt_message(credentials.to_json())

        dic = {
            "Client_Name": [f"{user_name}"],
            "Email": [f"{user_email}"],
            "Refresh_token": [credentials_encrypted],  # Storing byte data directly
            "Loaded_Time": [f"{formatted_datetime}"]
        }

        schema = [
            bigquery.SchemaField("Client_Name", "STRING"),
            bigquery.SchemaField("Email", "STRING"),
            bigquery.SchemaField("Refresh_token", "BYTES"),  # Using BYTES for byte data
            bigquery.SchemaField("Loaded_Time", "STRING")
        ]
        table_id = 'workspace'
        send_to_Bigquery(dic, schema, table_id)

        return 'Your credentials have been onboarded securely.<br>You can close this window !'
    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        error_msg = f"Error in callback: {str(e)}, Location: {exc_type}, {fname}, line {exc_tb.tb_lineno}"
        current_app.logger.error(error_msg)
        return jsonify({
            'error': str(e),
            'error_location': f"{exc_type}, {fname}, line {exc_tb.tb_lineno}"
        }), 500


@app.route('/', methods=['GET'])
@cross_origin()
def index():
    if 'google_token' in session:
        user = google.get('userinfo')
        return jsonify({'data': user.data})
    return redirect('/login')


@app.route('/login', methods=['GET'])
@cross_origin()
def login():
    return google.authorize(callback=url_for('authorized', _external=True))


@app.route('/login/authorized')
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def authorized():
    try:
        try:
            resp = google.authorized_response()
            if resp is None or resp.get('access_token') is None:
                return 'Access denied: reason={}, error={}'.format(
                    request.args['error_reason'],
                    request.args['error_description']
                )
            session['google_token'] = (resp['access_token'], '')
            user_info = google.get('userinfo').data
            user_email = user_info['email']
            user_name = user_info.get('name')
        except Exception as e:
            user_email = request.args.get('user_email')
            user_name = request.args.get('user_Name')

        Already_Present = 0
        refresh_token_encrypted = token_in_database(Email=user_email)

        if not refresh_token_encrypted:
            refresh_token_ads_scope = get_token_from_InstalledAppFlow()
            refresh_token_encrypted = Encryption.encrypt_message(refresh_token_ads_scope)
        else:
            Already_Present = 1

        current_datetime = datetime.now()
        formatted_datetime = current_datetime.strftime("%Y-%m-%d %H:%M:%S")

        dic = {
            "Client_Name": [f"{user_name}"],
            "Email": [f"{user_email}"],
            "Refresh_token": [refresh_token_encrypted],  # Storing byte data directly
            "Loaded_Time": [f"{formatted_datetime}"]
        }

        schema = [
            bigquery.SchemaField("Client_Name", "STRING"),
            bigquery.SchemaField("Email", "STRING"),
            bigquery.SchemaField("Refresh_token", "BYTES"),  # Using BYTES for byte data
            bigquery.SchemaField("Loaded_Time", "STRING")
        ]
        table_id = 'workspace'
        if not Already_Present:
            send_to_Bigquery(dic, schema, table_id)
        return jsonify({'success': True}), 200
    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        print(exc_type, fname, exc_tb.tb_lineno)
        return jsonify({'success': False, 'message': str(e)})


@app.route('/logout')
def logout():
    session.pop('google_token', None)
    return redirect(url_for('index'))


@google.tokengetter
def get_google_oauth_token():
    return session.get('google_token')


if __name__ == '__main__':
    app.run(debug=True)
