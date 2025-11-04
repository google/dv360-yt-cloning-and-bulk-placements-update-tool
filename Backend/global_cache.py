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

import threading
from datetime import datetime, timedelta
import os
import io
import hashlib
import json
from flask import current_app

_MEMORY_CACHE = {}
_CACHE_LOCK = threading.Lock()


MEMORY_THRESHOLD = 3 * 1024 * 1024  # 3MB
CACHE_TTL = 600
CACHE_DIR = "C:\\temp\\sdf_cache" if os.name == 'nt' else "/tmp/sdf_cache"


os.makedirs(CACHE_DIR, exist_ok=True)


def get_cache_key(advertiser_id, io_id, user_email):
    unique_str = f"{advertiser_id}_{io_id}_{user_email}"
    cache_key = hashlib.md5(unique_str.encode()).hexdigest()
    current_app.logger.info(f"Cache key generated: {cache_key} from {unique_str}")
    return cache_key


def _is_expired(timestamp):
    if not timestamp:
        return True
    cache_time = datetime.fromisoformat(timestamp)
    return datetime.now() - cache_time > timedelta(seconds=CACHE_TTL)


def cache_data(cache_key, zip_data):
    data_size = len(zip_data)
    timestamp = datetime.now().isoformat()

    try:
        if data_size < MEMORY_THRESHOLD:
            current_app.logger.info(f"Caching to GLOBAL memory: {cache_key}, Size: {data_size} bytes")

            with _CACHE_LOCK:
                _MEMORY_CACHE[cache_key] = {
                    'data': zip_data,
                    'size': data_size,
                    'timestamp': timestamp,
                    'type': 'memory'
                }

            return True

        else:
            current_app.logger.info(f"Caching to filesystem: {cache_key}, Size: {data_size} bytes")

            file_path = os.path.join(CACHE_DIR, f"{cache_key}.zip")
            with open(file_path, 'wb') as f:
                f.write(zip_data)

            metadata_path = os.path.join(CACHE_DIR, f"{cache_key}.json")
            metadata = {
                'file_path': file_path,
                'size': data_size,
                'timestamp': timestamp,
                'type': 'filesystem'
            }

            with open(metadata_path, 'w') as f:
                json.dump(metadata, f)

            return True

    except Exception as e:
        current_app.logger.error(f"Cache write error for {cache_key}: {e}")
        return False


def get_cached_data(cache_key):
    try:
        with _CACHE_LOCK:
            if cache_key in _MEMORY_CACHE:
                cache_entry = _MEMORY_CACHE[cache_key]

                if _is_expired(cache_entry['timestamp']):
                    del _MEMORY_CACHE[cache_key]
                    current_app.logger.info(f"Expired memory cache: {cache_key}")
                    return None

                current_app.logger.info(f"GLOBAL memory cache hit: {cache_key}")
                return io.BytesIO(cache_entry['data'])

        metadata_path = os.path.join(CACHE_DIR, f"{cache_key}.json")
        if os.path.exists(metadata_path):
            with open(metadata_path, 'r') as f:
                metadata = json.load(f)

            if _is_expired(metadata['timestamp']):
                _cleanup_file_cache(cache_key)
                return None

            file_path = metadata['file_path']
            if os.path.exists(file_path):
                with open(file_path, 'rb') as f:
                    current_app.logger.info(f"Filesystem cache hit: {cache_key}")
                    return io.BytesIO(f.read())
            else:
                _cleanup_file_cache(cache_key)
                return None

        return None

    except Exception as e:
        current_app.logger.error(f"Cache read error for {cache_key}: {e}")
        return None


def _cleanup_file_cache(cache_key):
    try:
        file_path = os.path.join(CACHE_DIR, f"{cache_key}.zip")
        metadata_path = os.path.join(CACHE_DIR, f"{cache_key}.json")

        if os.path.exists(file_path):
            os.remove(file_path)
        if os.path.exists(metadata_path):
            os.remove(metadata_path)

    except Exception as e:
        current_app.logger.warning(f"File cleanup error for {cache_key}: {e}")


def cleanup_cache(cache_key):
    try:
        with _CACHE_LOCK:
            if cache_key in _MEMORY_CACHE:
                del _MEMORY_CACHE[cache_key]
                current_app.logger.info(f"Cleaned GLOBAL memory cache: {cache_key}")

        # Clean file cache
        _cleanup_file_cache(cache_key)
        current_app.logger.info(f"Cleaned file cache: {cache_key}")

    except Exception as e:
        current_app.logger.warning(f"Cache cleanup error for {cache_key}: {e}")


def get_cache_stats():
    try:
        memory_count = len(_MEMORY_CACHE)
        memory_size = sum(entry['size'] for entry in _MEMORY_CACHE.values())

        return {
            'memory_cache': {
                'count': memory_count,
                'size_mb': round(memory_size / (1024 * 1024), 2)
            },
            'global_cache': True
        }
    except Exception as e:
        return {'error': str(e)}
