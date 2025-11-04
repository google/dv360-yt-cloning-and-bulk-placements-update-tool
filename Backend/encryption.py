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

from cryptography.fernet import Fernet
import os
from dotenv import load_dotenv
from routes.decorator import timing_calculator
from google.cloud import secretmanager

load_dotenv()


class Encryption:
    project_number = os.environ.get("project_number")
    encryption_key_name = os.environ.get("ENCRYPTION_KEY_NAME")

    client_secretmanager = secretmanager.SecretManagerServiceClient()
    response_encryption_key = client_secretmanager.access_secret_version \
        (name=f"projects/{project_number}/secrets/{encryption_key_name}/versions/latest")

    encryption_key = response_encryption_key.payload.data.decode('UTF-8')

    key = encryption_key.encode()

    def __init__(self):
        pass

    def generate_key(self):
        return Fernet.generate_key()

    @timing_calculator
    @staticmethod
    def encrypt_message(message):
        cipher_suite = Fernet(Encryption.key)
        encrypted_message = cipher_suite.encrypt(message.encode())
        return encrypted_message

    @timing_calculator
    @staticmethod
    def decrypt_message(encrypted_message):
        cipher_suite = Fernet(Encryption.key)
        decrypted_message = cipher_suite.decrypt(encrypted_message).decode()
        return decrypted_message
