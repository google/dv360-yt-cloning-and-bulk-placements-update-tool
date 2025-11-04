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
import csv
import hashlib
import io
import json
import os
import sys
import zipfile
import logging
import random
from io import StringIO, BytesIO
from zoneinfo import ZoneInfo
from datetime import datetime, time, timedelta
import time as time_module
import aiohttp
import pandas as pd
import requests
from google.cloud import secretmanager, bigquery
from googleapiclient.errors import HttpError
from flask import jsonify, current_app, request
import global_cache
from repo.onboard_repo import OnboardService
from repo.onboard_repo import Onboard
from googleapiclient.http import MediaFileUpload, MediaIoBaseDownload

project_number = os.environ.get("project_number")
service_name = os.environ.get("service_name")
api_version = os.environ.get("api_version")
PROJECT_ID = os.environ.get('PROJECT_ID')
TOOL_VERSION = os.environ.get("TOOL_VERSION_DV360")
dataset_id = os.environ.get("DATASET_ID")
table_id = os.environ.get("TELEMETRY_TABLE_ID")
TOOL_NAME = os.environ.get('TOOL_NAME_DV360')
TOOL_AGENCY_NAME = os.environ.get("TOOL_AGENCY_NAME")


logger = logging.getLogger(__name__)

USE_CUSTOM = "Use custom"
LANGUAGES = {'ar': 1019,
             'bg': 1020,
             'bn': 1056,
             'ca': 1038,
             'zh_CN': 1017,
             'zh_TW': 1018,
             'hr': 1039,
             'cs': 1021,
             'da': 1009,
             'nl': 1010,
             'English': 1000,
             'es': 1003,
             'et': 1043,
             'tl': 1042,
             'fi': 1011,
             'fr': 1002,
             'de': 1001,
             'el': 1022,
             'gu': 1072,
             'iw': 1027,
             'Hindi': 1023,
             'hu': 1024,
             'is': 1026,
             'id': 1025,
             'it': 1004,
             'ja': 1005,
             'kn': 1086,
             'ko': 1012,
             'lv': 1028,
             'lt': 1029,
             'ml': 1098,
             'mr': 1101,
             'ms': 1102,
             'no': 1013,
             'fa': 1064,
             'pl': 1030,
             'pt': 1014,
             'ro': 1032,
             'ru': 1031,
             'sr': 1035,
             'sk': 1033,
             'sl': 1034,
             'sv': 1015,
             'ta': 1130,
             'te': 1131,
             'th': 1044,
             'tr': 1037,
             'uk': 1036,
             'ur': 1041,
             'vi': 1040
             }


class Campaign:

    def __init__(self, user_email):
        self.user_email = user_email
        self.onboard = Onboard(user_email=self.user_email)
        self.service = self.onboard.get_service()

    def campaign_creation(self, advertiser_id, request_body):

        request = self.service.advertisers().campaigns().create(advertiserId=str(advertiser_id), body=request_body)
        response = request.execute()
        campaign_id = response['campaignId']
        display_name = response['displayName']
        return campaign_id, display_name

    @staticmethod
    def update_campaign_id_list(campaigns, campaign_ids_list):
        for campaign in campaigns:
            campaign_id = campaign["campaignId"]
            campaign_ids_list.append(campaign_id)

    def fetch_campaign_list(self, advertiser_id):
        try:
            all_campaigns = []
            campaign_ids_list = []

            request = self.service.advertisers().campaigns().list(advertiserId=str(advertiser_id), pageSize=200,
                                                                  orderBy="entityStatus")
            response = request.execute()
            if not response:
                return {"message": "No response from API"}

            campaigns = response.get("campaigns", [])
            if not campaigns:
                return {"message": "No campiagns found"}

            next_page_token = response.get("nextPageToken", "")

            self.update_campaign_id_list(campaigns, campaign_ids_list)
            all_campaigns.extend(campaigns)
            count = 1

            while next_page_token != "":
                request = self.service.advertisers().campaigns().list(advertiserId=str(advertiser_id), pageSize=200,
                                                                      pageToken=next_page_token, orderBy="entityStatus")
                response = request.execute()

                campaigns = response["campaigns"]
                next_page_token = response.get("nextPageToken", "")

                self.update_campaign_id_list(campaigns, campaign_ids_list)
                all_campaigns.extend(campaigns)
                count += 1

            def format_status(status):
                if status == "ENTITY_STATUS_SCHEDULED_FOR_DELETION":
                    return "Scheduled for Deletion"
                else:
                    return status.split("_")[-1].capitalize()

            filtered_campaign_list = [
                {
                    "campaignId": campaign["campaignId"],
                    "displayName": campaign["displayName"],
                    "advertiserId": campaign["advertiserId"],
                    "entityStatus": format_status(campaign["entityStatus"]),
                    "endDate": self.format_date(
                        campaign.get("campaignFlight", {})
                        .get("plannedDates", {})
                        .get("endDate", {})
                    )
                }
                for campaign in all_campaigns
            ]
            return filtered_campaign_list
        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            return jsonify({'error': str(e), 'error location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"})

    def format_date(self, date_dict):
        if date_dict and all(k in date_dict for k in ('month', 'day', 'year')):
            # Format month/day/year to mm/dd/yyyy
            return f"{date_dict['month']:02d}/{date_dict['day']:02d}/{date_dict['year']}"
        else:
            return ""

    def fetch_campaign(self, advertiser_id, campaign_id):
        try:
            def format_status(status):
                return status.split("_")[-1].capitalize()

            def format_date(date_dict):
                if all(k in date_dict for k in ('month', 'day', 'year')):
                    return f"{date_dict['month']:02d}/{date_dict['day']:02d}/{date_dict['year']}"
                else:
                    return ""

            def format_goal(goal):
                return goal.split("_")[-1]

            request = self.service.advertisers().campaigns().get(advertiserId=str(advertiser_id),
                                                                 campaignId=str(campaign_id))
            response = request.execute()
            displayName = response.get("displayName", "")
            entityStatus = format_status(response.get("entityStatus", ""))
            campaignGoal = response["campaignGoal"].get("campaignGoalType", "")
            performanceGoal = format_goal(response["campaignGoal"]["performanceGoal"].get("performanceGoalType", ""))

            budgetSpent = response["campaignFlight"].get("plannedSpendAmountMicros", 0)
            budgetAmount = int(budgetSpent) / 1000000 if budgetSpent else 0
            start_date = response["campaignFlight"]["plannedDates"].get("startDate", {})
            end_date = response["campaignFlight"]["plannedDates"].get("endDate", {})

            # Extract frequency cap details
            frequencyCap = response.get("frequencyCap", {})
            unlimited = frequencyCap.get("unlimited", False)
            # timeUnit = format_status(frequencyCap.get("timeUnit", ""))  # earlier changes
            raw_time_unit = frequencyCap.get("timeUnit", "")
            if raw_time_unit == "TIME_UNIT_LIFETIME":
                raw_time_unit = "TIME_UNIT_MONTHS"
            timeUnit = format_status(raw_time_unit)
            timeUnitCount = frequencyCap.get("timeUnitCount", "")
            maxImpressions = frequencyCap.get("maxImpressions", "")

            formatted_start_date = format_date(start_date)
            formatted_end_date = format_date(end_date)

            result = {
                "displayName": displayName,
                "entityStatus": entityStatus,
                "startDate": formatted_start_date,
                "endDate": formatted_end_date,
                "campaignGoal": campaignGoal,
                "performanceGoal": performanceGoal,
                "budget": budgetAmount,
            }
            if unlimited:
                result["frequencyCap"] = {
                    "unlimited": True
                }
            else:
                result["frequencyCap"] = {
                    "timeUnit": timeUnit,
                    "timeUnitCount": timeUnitCount,
                    "maxImpressions": maxImpressions
                }
            performanceGoalAmountMicros = response["campaignGoal"]["performanceGoal"].get("performanceGoalAmountMicros")
            if performanceGoalAmountMicros is not None:
                result["performanceGoalAmountMicros"] = int(performanceGoalAmountMicros) / 1000000

            performanceGoalPercentageMicros = response["campaignGoal"]["performanceGoal"].get(
                "performanceGoalPercentageMicros")
            if performanceGoalPercentageMicros is not None:
                result["performanceGoalPercentageMicros"] = int(performanceGoalPercentageMicros) / 10000

            return result

        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            return jsonify({'error': str(e), 'error location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"})


class LineItem:
    def __init__(self, user_email):
        self.user_email = user_email
        self.onboard = Onboard(user_email=self.user_email)
        self.service = self.onboard.get_service()

    def download_sdf_and_modify(self, advertiser_id, io_id):
        try:
            request_body = {
                "advertiserId": advertiser_id,
                "parentEntityFilter": {
                    "fileType": ["FILE_TYPE_AD_GROUP"],
                    "filterType": "FILTER_TYPE_INSERTION_ORDER_ID",
                    "filterIds": [io_id]
                }
            }
            request = self.service.sdfdownloadtasks().create(body=request_body)
            response = request.execute()

            operation_name = response.get("name")
            if not operation_name:
                raise Exception("Failed to initiate SDF download task. Operation name missing in response.")

            max_retries = 15
            retry_count = 0

            while retry_count < max_retries:
                poll_request = self.service.sdfdownloadtasks().operations().get(name=operation_name)
                operation = poll_request.execute()

                if operation.get("done", False):
                    if "error" in operation:
                        error = operation["error"]
                        error_message = f"SDF download task failed: Code {error.get('code')}, Message: {error.get('message')}"
                        raise Exception(error_message)

                    if "response" in operation:
                        resource_name = operation["response"].get("resourceName")
                        if resource_name:
                            logger.info(f"Resource Name: {resource_name}")
                            break
                        else:
                            raise Exception("Resource name missing in completed operation response.")
                    else:
                        raise Exception("Operation marked as done but neither error nor response present.")

                retry_count += 1
                time_module.sleep(10)

            if retry_count >= max_retries:
                raise Exception("SDF download task timed out after 5 minutes.")
            download_request = self.service.media().download_media(resourceName=resource_name)
            out_stream = io.BytesIO()
            downloader = MediaIoBaseDownload(out_stream, download_request)

            done = False
            while not done:
                status, done = downloader.next_chunk()
                current_app.logger.debug(f"Download progress: {int(status.progress() * 100)}%")

            out_stream.seek(0)
            with zipfile.ZipFile(out_stream) as zf:
                csv_files = zf.namelist()
                if not csv_files:
                    raise Exception("No files found in the downloaded ZIP.")

                csv_filename = csv_files[0]
                with zf.open(csv_filename) as csv_file:
                    csv_data = io.StringIO(csv_file.read().decode('utf-8'))
                    result_json = self.modify_csv(csv_data)
                    return result_json

        except Exception as e:
            error_msg = f"Error during SDF processing: {str(e)}"
            current_app.logger.error(error_msg)
            raise Exception(error_msg)

    def modify_csv(self, csv_data):
        try:
            csv_data.seek(0)
            df = pd.read_csv(csv_data)

            with open('sdf_headers.json') as f:
                headers = json.load(f)
            ad_group_headers = headers['ad_group_headers']
            line_item_details = []
            grouped = df.groupby("Line Item Id")

            for line_item_id, group in grouped:
                line_item_info = {
                    "lineItemId": line_item_id,
                    "Name": group["Line Item Name"].iloc[0],
                    "adGroups": []
                }
                for _, row in group.iterrows():
                    ad_group_info = {}
                    for key in ad_group_headers:
                        value = row.get(key, None)
                        ad_group_info[key] = "" if pd.isna(value) else value

                    line_item_info["adGroups"].append(ad_group_info)

                line_item_details.append(line_item_info)

            return {"lineItemDetails_temp": line_item_details}

        except Exception as e:
            raise Exception(f"Error processing CSV to nested structure: {str(e)}")

    def fetch_category_data(self, advertiser_id):
        result = []
        next_page_token = None

        while True:
            request = self.service.targetingTypes().targetingOptions().list(
                targetingType='TARGETING_TYPE_CATEGORY',
                advertiserId=advertiser_id,
                pageSize=200,
                pageToken=next_page_token
            )

            response = request.execute()

            targeting_options = response.get("targetingOptions", [])

            for option in targeting_options:
                category_details = option.get("categoryDetails", {})
                display_name = category_details.get("displayName", "")
                targeting_option_id = option.get("targetingOptionId", "")
                result.append({
                    "displayName": display_name,
                    "targetingOptionId": targeting_option_id
                })

            next_page_token = response.get("nextPageToken", None)
            if not next_page_token:
                break

        return result

    def format_display_name(self, geo_region_details):
        display_name = geo_region_details.get('displayName', '')
        geo_region_type = geo_region_details.get('geoRegionType', '')

        if geo_region_type == "GEO_REGION_TYPE_DMA_REGION":
            display_name = f"{display_name} (DMA Region)"
        elif geo_region_type == "GEO_REGION_TYPE_CITY_REGION":
            display_name = f"{display_name} (City Region)"
        elif geo_region_type.startswith("GEO_REGION_TYPE_"):
            region_type_suffix = geo_region_type.replace("GEO_REGION_TYPE_", "").replace("_", " ").title()
            display_name = f"{display_name} ({region_type_suffix})"
        return display_name

    def fetch_search_terms(self, advertiser_id, geo_region_query):
        request_body = {
            "geoRegionSearchTerms": {
                "geoRegionQuery": geo_region_query
            },
            "advertiserId": advertiser_id
        }

        response = self.service.targetingTypes().targetingOptions().search(
            targetingType="TARGETING_TYPE_GEO_REGION",
            body=request_body
        ).execute()
        search_results = []
        for option in response.get('targetingOptions', []):
            geo_region_details = option.get('geoRegionDetails', {})

            formatted_display_name = self.format_display_name(geo_region_details)
            search_results.append({
                "display_name": formatted_display_name,
                "targetingOptionId": option['targetingOptionId']
            })
        return search_results

    def fetch_google_audiences_batch(self, service, advertiser_id, page_size, next_page_token):
        request = service.googleAudiences().list(
            advertiserId=str(advertiser_id),
            pageSize=page_size,
            pageToken=next_page_token
        )
        response = request.execute()
        return response

    def fetch_google_audiences_list(self, advertiser_id):
        service = self.onboard.get_service()
        result = []
        next_page_token = ""

        while True:
            response = self.fetch_google_audiences_batch(service, advertiser_id, 200, next_page_token)
            audiences = response.get('googleAudiences', [])
            next_page_token = response.get('nextPageToken', "")

            result.extend(
                {
                    "displayName": audience['displayName'],
                    "googleAudienceId": audience['googleAudienceId'],
                    "googleAudienceType": audience['googleAudienceType']
                }
                for audience in audiences
            )

            if not next_page_token:
                break

        return result

    def fetch_category_targeting_batch(self, service, advertiser_id, page_size, next_page_token):
        request = service.targetingTypes().targetingOptions().list(
            targetingType="TARGETING_TYPE_CATEGORY",
            advertiserId=str(advertiser_id),
            pageSize=page_size,
            pageToken=next_page_token
        )

        try:
            response = request.execute()
        except Exception as e:
            current_app.logger.error(f"Error fetching category targeting batch: {str(e)}")
            return {}

        return response

    def fetch_category_targeting(self, advertiser_id):
        service = self.onboard.get_service()
        result = []
        next_page_token = ""

        while True:
            response = self.fetch_category_targeting_batch(service, advertiser_id, 200, next_page_token)
            audiences = response.get('targetingOptions', [])
            next_page_token = response.get('nextPageToken', "")

            result.extend(
                {
                    "displayName": audience.get('categoryDetails', {}).get('displayName', "Unknown"),
                    "targetingOptionId": audience.get('targetingOptionId', "Unknown"),
                    "targetingType": audience.get('targetingType', "Unknown")
                }
                for audience in audiences
            )
            if not next_page_token:
                break

        return result

    def fetch_all_lineitem_targeting(self, advertiser_id, line_item_ids):
        targeting_types = [
            "TARGETING_TYPE_LANGUAGE",
            "TARGETING_TYPE_KEYWORD",
            "TARGETING_TYPE_NEGATIVE_KEYWORD_LIST",
            "TARGETING_TYPE_GEO_REGION",
            "TARGETING_TYPE_DEVICE_TYPE",
            "TARGETING_TYPE_DAY_AND_TIME",
            "TARGETING_TYPE_SENSITIVE_CATEGORY_EXCLUSION"
        ]

        lineitem_targeting_data = {}

        failed_requests = {}
        max_retries = 5
        backoff_factor = 1

        def handle_language_details(request_id, targeting_option):
            languageDetails = targeting_option['languageDetails']
            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {"includedTargetingOptionId": ""}
            lineitem_targeting_data[request_id]["includedTargetingOptionId"] += languageDetails.get('targetingOptionId',
                                                                                                    '') + ";"

        def handle_keyword_details(request_id, targeting_option):
            keywordDetails = targeting_option['keywordDetails']
            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {"excludedTargetingOptionId": ""}
            if keywordDetails.get("negative", False):
                lineitem_targeting_data[request_id]["excludedTargetingOptionId"] += keywordDetails.get('keyword',
                                                                                                       '') + ";"

        def handle_negative_keyword_list_details(request_id, targeting_option):
            negativeKeywordListDetails = targeting_option['negativeKeywordListDetails']
            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {"negativeKeywordListId": ""}
            lineitem_targeting_data[request_id]["negativeKeywordListId"] += negativeKeywordListDetails.get(
                'negativeKeywordListId', '') + ";"

        def handle_geo_region_details(request_id, targeting_option):
            geo_region_details = targeting_option.get('geoRegionDetails', {})

            display_name = geo_region_details.get('displayName', "")
            targeting_option_id = geo_region_details.get('targetingOptionId', "")

            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {
                    "Geography Targeting - Include": [],
                    "Geography Targeting - Exclude": []
                }

            is_excluded = targeting_option.get('geoRegionDetails', {}).get('negative',
                                                                           False)

            geo_entry = {
                "display_name": display_name,
                "targetingOptionId": targeting_option_id
            }

            if is_excluded:
                lineitem_targeting_data[request_id]["Geography Targeting - Exclude"].append(geo_entry)
            else:
                lineitem_targeting_data[request_id]["Geography Targeting - Include"].append(geo_entry)

        def handle_device_type_details(request_id, targeting_option):
            deviceTypeDetails = targeting_option['deviceTypeDetails']
            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {"deviceTypeTargetingOptionIds": ""}
            lineitem_targeting_data[request_id]["deviceTypeTargetingOptionIds"] += targeting_option.get(
                'assignedTargetingOptionId', '') + ";"

        def handle_day_and_time_details(request_id, targeting_option):
            dayAndTimeDetails = targeting_option['dayAndTimeDetails']
            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {"dayAndTimeDetails": []}

            if 'startHour' not in dayAndTimeDetails:
                dayAndTimeDetails['startHour'] = 0

            dayAndTimeDetails['timeZoneResolution'] = \
                dayAndTimeDetails.get('timeZoneResolution', '').split('_')[-1].capitalize()

            lineitem_targeting_data[request_id]['dayAndTimeDetails'].append({
                "dayOfWeek": dayAndTimeDetails['dayOfWeek'],
                "startHour": dayAndTimeDetails['startHour'],
                "endHour": dayAndTimeDetails['endHour'],
                "timeZoneResolution": dayAndTimeDetails['timeZoneResolution']
            })

            lineitem_targeting_data[request_id]['dayAndTimeDetails'] = sorted(
                lineitem_targeting_data[request_id]['dayAndTimeDetails'],
                key=lambda x: (x['dayOfWeek'], x['startHour'])
            )

        SENSITIVE_CATEGORY_MAPPING = {
            "SENSITIVE_CATEGORY_EMBEDDED_VIDEO": "Embedded Videos",
            "SENSITIVE_CATEGORY_LIVE_STREAMING_VIDEO": "Live Streaming"
        }

        def handle_sensitive_category_details(request_id, targeting_option):
            sensitive_category_details = targeting_option.get('sensitiveCategoryExclusionDetails', {})
            excluded_category_raw = sensitive_category_details.get('excludedSensitiveCategory', '')
            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {"excludedTargetingOptionId": ""}
            if excluded_category_raw:
                # Map the raw API value to the desired UI value, defaulting to the original if not found
                ui_value = SENSITIVE_CATEGORY_MAPPING.get(excluded_category_raw, excluded_category_raw)
                lineitem_targeting_data[request_id]["excludedTargetingOptionId"] += f"{ui_value};"

        TARGETING_HANDLERS = {
            'languageDetails': handle_language_details,
            'keywordDetails': handle_keyword_details,
            'negativeKeywordListDetails': handle_negative_keyword_list_details,
            'geoRegionDetails': handle_geo_region_details,
            'deviceTypeDetails': handle_device_type_details,
            'dayAndTimeDetails': handle_day_and_time_details,
            'sensitiveCategoryExclusionDetails': handle_sensitive_category_details
        }

        def callback(request_id, response, exception):
            if exception:
                status_code = exception.resp.status if hasattr(exception, 'resp') else None
                if status_code == 429:
                    if failed_requests.get(request_id, 0) < max_retries:
                        failed_requests[request_id] = failed_requests.get(request_id, 0) + 1
                    else:
                        current_app.logger.warning(
                            f"Max retries exceeded for targeting type {request_id}. Skipping..."
                        )
                else:
                    current_app.logger.error(
                        f"Non-retryable error for targeting type {request_id}. Skipping..."
                    )
            else:
                if isinstance(response, dict):
                    assigned_targeting_options = response.get('assignedTargetingOptions', [])
                    if isinstance(assigned_targeting_options, list):
                        for targeting_option in assigned_targeting_options:
                            for key, handler in TARGETING_HANDLERS.items():
                                if key in targeting_option:
                                    handler(request_id, targeting_option)
                                    break
                    else:
                        current_app.logger.error(
                            f"Unexpected 'assignedTargetingOptions' format in response for {request_id}"
                        )
                else:
                    current_app.logger.error(
                        f"Invalid response format for request_id {request_id}: "
                        f"Expected a dictionary, got {type(response)}"
                    )
            if request_id not in lineitem_targeting_data:
                lineitem_targeting_data[request_id] = {
                    "includedTargetingOptionId": "",
                    "excludedTargetingOptionId": "",
                    "negativeKeywordListId": "",
                    "deviceTypeTargetingOptionIds": "",
                    "dayAndTimeDetails": [],
                    "Geography Targeting - Include": [],
                    "Geography Targeting - Exclude": [],
                }

        all_requests = []

        for line_item_id in line_item_ids:
            for targeting_type in targeting_types:
                request = self.service.advertisers().lineItems().targetingTypes().assignedTargetingOptions().list(
                    advertiserId=str(advertiser_id),
                    lineItemId=str(line_item_id),
                    targetingType=targeting_type
                )
                all_requests.append(
                    (request, callback, f"{line_item_id}-{targeting_type}"))  # Append tuple without keywords

        def execute_batches(requests_list):
            MAX_REQUESTS_PER_BATCH = 50
            batches = [requests_list[i:i + MAX_REQUESTS_PER_BATCH] for i in
                       range(0, len(requests_list), MAX_REQUESTS_PER_BATCH)]
            for batch_requests in batches:
                batch = self.service.new_batch_http_request()
                for request, callback, request_id in batch_requests:  # Unpack the tuple
                    batch.add(request, callback=callback, request_id=request_id)
                batch.execute()
                time_module.sleep(1)

        execute_batches(all_requests)

        retry_attempt = 1
        while failed_requests and retry_attempt <= max_retries:
            sleep_time = backoff_factor * (2 ** (retry_attempt - 1)) + random.uniform(0, 1)
            time_module.sleep(sleep_time)

            retry_requests = []
            for request_id in list(failed_requests.keys()):
                line_item_id, targeting_type = request_id.split('-')
                request = self.service.advertisers().lineItems().targetingTypes().assignedTargetingOptions().list(
                    advertiserId=str(advertiser_id),
                    lineItemId=str(line_item_id),
                    targetingType=targeting_type
                )
                retry_requests.append((request_id, request))

            failed_requests.clear()
            execute_batches(retry_requests)
            retry_attempt += 1

        if failed_requests:
            current_app.logger.warning(
                f"Some requests failed after {max_retries} retries: {list(failed_requests.keys())}"
            )
        return lineitem_targeting_data

    def fetch_line_item_list(self, advertiser_id, insertion_order_id, next_page_token=None):
        all_line_items = []
        line_item_ids_list = []
        new_next_page_token = None
        try:
            filter_string = f'insertionOrderId="{insertion_order_id}"' if insertion_order_id else None
            request = self.service.advertisers().lineItems().list(
                advertiserId=str(advertiser_id),
                filter=filter_string,
                pageSize=3,
                pageToken=next_page_token if next_page_token else None,
                orderBy="lineItemId"
            )
            response = request.execute()

            line_items = response.get("lineItems", [])
            new_next_page_token = response.get("nextPageToken", None)

            all_line_items.extend(line_items)
            line_item_ids_list.extend(line_item['lineItemId'] for line_item in line_items)
            lineitem_targeting_data = self.fetch_all_lineitem_targeting(advertiser_id, line_item_ids_list)

            detailed_line_items = []
            for line in all_line_items:
                try:
                    line_item_id = line["lineItemId"]
                    flight = line.get("flight", {})
                    date_range = flight.get("dateRange", {})
                    start_date = date_range.get("startDate", {})
                    end_date = date_range.get("endDate", {})

                    # Extract frequency cap details
                    frequency_cap = line.get("frequencyCap", {})
                    unlimited = frequency_cap.get("unlimited", False)

                    if unlimited:
                        frequency_cap_details = {
                            "unlimited": True
                        }
                    else:
                        frequency_cap_details = {
                            "timeUnit": self.format_status_new(frequency_cap.get("timeUnit") or ""),
                            "timeUnitCount": frequency_cap.get("timeUnitCount"),
                            "maxImpressions": frequency_cap.get("maxImpressions")
                        }

                    viewFrequencyCap = line.get("youtubeAndPartnersSettings", {}).get("viewFrequencyCap", {})
                    unlimited = viewFrequencyCap.get("unlimited", False)

                    if unlimited:
                        viewFrequencyCap_details = {
                            "unlimited": True
                        }

                    else:
                        viewFrequencyCap_details = {
                            "timeUnit": self.format_status_new(viewFrequencyCap.get("timeUnit") or ""),
                            "timeUnitCount": viewFrequencyCap.get("timeUnitCount"),
                            "maxViews": viewFrequencyCap.get("maxViews")
                        }

                    pacing = line.get("pacing", {})
                    daily_max_micros = int(pacing.get("dailyMaxMicros", 0)) / 1000000
                    pacing_period = pacing.get("pacingPeriod", "").replace("PACING_PERIOD_", "").lower().capitalize()
                    pacing_type = "Even" if pacing.get("pacingType") == "PACING_TYPE_EVEN" else "ASAP" if pacing.get(
                        "pacingType") == "PACING_TYPE_ASAP" else pacing.get("pacingType")

                    youtube_and_partners_settings = line.get("youtubeAndPartnersSettings", {})
                    inventory_source_settings = youtube_and_partners_settings.get("inventorySourceSettings", {})

                    formatted_inventory_source_settings = self.format_inventory_source_settings(
                        inventory_source_settings)
                    
                    line_item_type = line.get("lineItemType", "")
                    if line_item_type.startswith("LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_"):
                        subtype_parts = line_item_type.split("_")[
                                        6:]
                        raw_subtype = "_".join(subtype_parts)
                        subtype = self.format_status(raw_subtype)
                    else:
                        subtype = None

                    language_targeting_include = lineitem_targeting_data.get(
                        f"{line_item_id}-TARGETING_TYPE_LANGUAGE", {}).get("includedTargetingOptionId", "")

                    keyword_targeting_exclude = lineitem_targeting_data.get(
                        f"{line_item_id}-TARGETING_TYPE_KEYWORD", {}).get("excludedTargetingOptionId", "")

                    negative_targeting_exclude = lineitem_targeting_data.get(
                        f"{line_item_id}-TARGETING_TYPE_NEGATIVE_KEYWORD_LIST", {}).get("negativeKeywordListId", "")

                    geography_targeting_include = lineitem_targeting_data.get(
                        f"{line_item_id}-TARGETING_TYPE_GEO_REGION", {}).get("Geography Targeting - Include", [])

                    geography_targeting_exclude = lineitem_targeting_data.get(
                        f"{line_item_id}-TARGETING_TYPE_GEO_REGION", {}).get("Geography Targeting - Exclude", [])

                    day_and_time_details = lineitem_targeting_data.get(
                        f"{line_item_id}-TARGETING_TYPE_DAY_AND_TIME", {}).get("dayAndTimeDetails", "")

                    device_type_details = lineitem_targeting_data.get(
                        f"{line_item_id}-TARGETING_TYPE_DEVICE_TYPE", {}).get("deviceTypeTargetingOptionIds", "")

                    sensitive_category_data = lineitem_targeting_data.get(f"{line_item_id}-TARGETING_TYPE_SENSITIVE_CATEGORY_EXCLUSION", {})
                    category_details = sensitive_category_data.get("excludedTargetingOptionId", "")

                    detailed_line_items.append({
                        "displayName": line["displayName"],
                        "lineItemId": line_item_id,
                        "entityStatus": self.format_status_new(line.get("entityStatus", "")),
                        "lineItemType": "TrueView" if line_item_type.startswith(
                            "LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_") else line_item_type,
                        "subtype": subtype,
                        "startDate": self.format_date(start_date),
                        "endDate": self.format_date(end_date),
                        "updateTime": line["updateTime"],
                        "frequencyCap": frequency_cap_details,
                        "viewFrequencyCap_details": viewFrequencyCap_details,
                        "inventorySourceSettings": formatted_inventory_source_settings,
                        "Inventory Mode": self.category_targeting(line.get("contentCategory", "Standard")),
                        "Language Targeting - Include": language_targeting_include,  # Use targeting data
                        "Keyword Targeting - Exclude": keyword_targeting_exclude,
                        "Keyword List Targeting - Exclude": negative_targeting_exclude,
                        "dayAndTimeDetails": day_and_time_details,
                        "deviceType": device_type_details,
                        "categoryDetails": category_details,
                        "Geography Targeting - Include": geography_targeting_include,
                        "Geography Targeting - Exclude": geography_targeting_exclude,
                        "pacing": {
                            "dailyMaxMicros": daily_max_micros,
                            "pacingPeriod": pacing_period,
                            "pacingType": pacing_type
                        }
                    })
                except KeyError as e:
                    current_app.logger.error(f"KeyError while processing line item {line.get('lineItemId')}: {e}")
                except Exception as e:
                    current_app.logger.error(f"Error while processing line item {line.get('lineItemId')}: {e}")

            return detailed_line_items, new_next_page_token
        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            error_message = f"{exc_type}, {fname}, {exc_tb.tb_lineno}"
            current_app.logger.critical(f"Error: {str(e)}, Location: {error_message}")
            return [], None

    def category_targeting(self, category):
        if category:
            return category.split("_")[-1].capitalize()
        else:
            return "Standard"

    def format_status_new(self, status):
        return status.split("_")[-1].capitalize()

    def format_status(self, status):
        if not status:
            return None

        status = status.upper()

        if status == "NON_SKIPPABLE":
            return "Non Skippable"
        elif status == "SKIPPABLE":
            return "Skippable"
        else:
            return status.replace("_", " ").capitalize()

    def format_inventory_source_settings(self, inventory_source_settings):
        settings = []
        if inventory_source_settings.get("includeYoutubeVideoPartners"):
            settings.append("Video Partners")
        if inventory_source_settings.get("includeYoutube"):
            settings.append("YouTube")
        if inventory_source_settings.get("includeGoogleTv"):
            settings.append("Google TV")

        formatted_settings = ";".join(settings)
        if formatted_settings:
            formatted_settings += ";"

        return formatted_settings

    def adgroup_format(self, adgroup):
        """Returns the human-readable ad group format based on the given adgroup data.

        Args:
          adgroup: A dictionary containing ad group information, including the 'adGroupFormat' key.

        Returns:
          A string representing the ad group format, or None if the format is unknown.
        """

        format_map = {
            'AD_GROUP_FORMAT_REACH': 'Efficient reach',
            'AD_GROUP_FORMAT_BUMPER': 'Bumper',
            'AD_GROUP_FORMAT_NON_SKIPPABLE_IN_STREAM': 'Non skippable',
            'AD_GROUP_FORMAT_RESPONSIVE': 'Responsive',
            'AD_GROUP_FORMAT_VIDEO_DISCOVERY': 'In-feed video',
            'AD_GROUP_FORMAT_IN_STREAM': 'In-stream',
        }

        return format_map.get(adgroup.get('adGroupFormat'))

    def format_date(self, date_dict):
        if all(k in date_dict for k in ('month', 'day', 'year')):
            return f"{date_dict['month']:02d}/{date_dict['day']:02d}/{date_dict['year']}"
        else:
            return ""

    def update_io_id_list(self, line_items, line_item_ids_list):
        for item in line_items:
            line_item_ids_list.append(item['lineItemId'])

    def fetch_adgroup_list(self, advertiser_id, line_item_ids):
        adgroup_list = []
        adgroup_ids_list = []
        try:
            max_filter_length = 500
            batch = []
            current_length = 0

            for line_item_id in line_item_ids:
                id_length = len(f'lineItemId="{line_item_id}" OR ')
                if current_length + id_length > max_filter_length:
                    self._fetch_adgroups_for_batch(self.service, advertiser_id, batch, adgroup_list, adgroup_ids_list)
                    batch = []
                    current_length = 0
                batch.append(line_item_id)
                current_length += id_length
            if batch:
                self._fetch_adgroups_for_batch(self.service, advertiser_id, batch, adgroup_list, adgroup_ids_list)

            filter_adgroup_list = []

            for adgroup in adgroup_list:
                adgroup_id = adgroup['adGroupId']
                adgroup_dict = {
                    "displayName": adgroup['displayName'],
                    "adGroupId": adgroup_id,
                    "lineItemId": adgroup['lineItemId'],
                    "adGroupFormat": self.adgroup_format(adgroup),
                    "entityStatus": self.format_status_new(adgroup.get("entityStatus", "")),
                    "bid": int(
                        adgroup.get("bidStrategy", {}).get("youtubeAndPartnersBid", {}).get("value", "0")) / 1000000,
                }

                filter_adgroup_list.append(adgroup_dict)

            return filter_adgroup_list
        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            error_message = f"{exc_type}, {fname}, {exc_tb.tb_lineno}"
            current_app.logger.critical(f"Error: {str(e)}, Location: {error_message}")
            return []

    def _fetch_adgroups_for_batch(self, service, advertiser_id, batch, adgroup_list, adgroup_ids_list):
        try:
            filter_query = " OR ".join([f"lineItemId={id}" for id in batch])
            request = service.advertisers().adGroups().list(
                advertiserId=str(advertiser_id),
                pageSize=200,
                filter=filter_query
            )
            response = request.execute()
            adgroups = response.get('adGroups', [])
            if not adgroups:
                current_app.logger.info(f"No ad groups found for filter: {filter_query}")
            else:
                adgroup_list.extend(adgroups)
                adgroup_ids_list.extend([adgroup['adGroupId'] for adgroup in adgroups])

            nextPageToken = response.get('nextPageToken', "")

            while nextPageToken:
                try:
                    request = service.advertisers().adGroups().list(
                        advertiserId=str(advertiser_id),
                        pageSize=200,
                        filter=filter_query,
                        pageToken=nextPageToken
                    )
                    response = request.execute()

                    adgroups = response.get('adGroups', [])
                    if not adgroups:
                        current_app.logger.debug(f"No additional ad groups found for filter: {filter_query}")
                    else:
                        adgroup_list.extend(adgroups)
                        adgroup_ids_list.extend([adgroup['adGroupId'] for adgroup in adgroups])

                    nextPageToken = response.get('nextPageToken', "")
                except Exception as e:
                    current_app.logger.error(f"Error while handling pagination: {str(e)}")

        except Exception as e:
            current_app.logger.error(f"Error in fetching ad groups for batch: {str(e)}")

    def fetch_adgroup_ads_list(self, advertiser_id, adgroup_ids):
        adgroup_ads_list = []
        adgroup_ads_ids_list = []
        try:
            max_filter_length = 500
            batch = []
            current_length = 0

            for adgroup_id in adgroup_ids:
                id_length = len(f"adGroupId={adgroup_id} OR ")
                if current_length + id_length > max_filter_length:
                    self._fetch_adgroup_ads_for_batch(self.service, advertiser_id, batch, adgroup_ads_list,
                                                      adgroup_ads_ids_list)
                    batch = []
                    current_length = 0
                batch.append(adgroup_id)
                current_length += id_length

            # Fetch remaining batch
            if batch:
                self._fetch_adgroup_ads_for_batch(self.service, advertiser_id, batch, adgroup_ads_list,
                                                  adgroup_ads_ids_list)
            possible_ad_types = ['bumperAd', 'inStreamAd', 'videoDiscoverAd', 'videoPerformanceAd', 'nonSkippableAd']

            filter_adgroup_ads_list = [
                {
                    "displayName": adGroupAd['displayName'],
                    "adGroupAdId": adGroupAd['adGroupAdId'],
                    "adGroupId": adGroupAd['adGroupId'],
                    "entityStatus": self.format_status_new(adGroupAd.get("entityStatus", "")),

                    "youtubeVideoId": (
                        adGroupAd.get('videoPerformanceAd', {}).get('videos', [{}])[0].get('id', "")
                        if 'videoPerformanceAd' in adGroupAd else
                        adGroupAd.get('videoDiscoverAd', {}).get('video', {}).get('id', "")
                        if 'videoDiscoverAd' in adGroupAd else
                        next(
                            (
                                adGroupAd.get(ad_type, {}).get('commonInStreamAttribute', {}).get('video', {}).get('id',
                                                                                                                   "")
                                for ad_type in possible_ad_types if
                                ad_type != 'videoDiscoverAd' and adGroupAd.get(ad_type)
                            ),
                            ""
                        )
                    ),
                    "finalUrl": (
                        adGroupAd.get('videoPerformanceAd', {}).get('finalUrl', "")
                        if 'videoPerformanceAd' in adGroupAd else
                        next(
                            (
                                adGroupAd.get(ad_type, {}).get('commonInStreamAttribute', {}).get('finalUrl', "")
                                for ad_type in possible_ad_types if
                                ad_type != 'videoDiscoverAd' and adGroupAd.get(ad_type)
                            ),
                            ""
                        )
                    ),
                    "actionButtonLabel": adGroupAd.get('videoPerformanceAd', {}).get('actionButtonLabels', [""])[0]
                    if 'videoPerformanceAd' in adGroupAd else
                    next(
                        (
                            adGroupAd.get(ad_type, {}).get('commonInStreamAttribute', {}).get('actionButtonLabel', "")
                            for ad_type in possible_ad_types if adGroupAd.get(ad_type) and ad_type != 'videoDiscoverAd'
                        ),
                        ""
                    ),
                    "actionHeadline": (
                        adGroupAd.get('videoPerformanceAd', {}).get('headlines', [""])[0]
                        if 'videoPerformanceAd' in adGroupAd else
                        next(
                            (adGroupAd.get(ad_type, {}).get('commonInStreamAttribute', {}).get('actionHeadline', "")
                             for ad_type in possible_ad_types if
                             ad_type != 'videoDiscoverAd' and adGroupAd.get(ad_type)),
                            ""
                        )
                    ),
                    "displayUrl": (
                        ""
                        if 'videoDiscoverAd' in adGroupAd else
                        next(
                            (adGroupAd.get(ad_type, {}).get('commonInStreamAttribute', {}).get('displayUrl', "")
                             for ad_type in possible_ad_types if
                             ad_type != 'videoDiscoverAd' and adGroupAd.get(ad_type)),
                            ""
                        )
                    ),
                    "headline": (
                        adGroupAd.get('videoDiscoverAd', {}).get('headline', "") if 'videoDiscoverAd' in adGroupAd else
                        adGroupAd.get('videoPerformanceAd', {}).get('longHeadlines',
                                                                    [""])[0] if 'videoPerformanceAd' in adGroupAd else
                        ""
                    ),
                    "description1": (
                        adGroupAd.get('videoDiscoverAd', {}).get('description1',
                                                                 "") if 'videoDiscoverAd' in adGroupAd else
                        adGroupAd.get('videoPerformanceAd', {}).get('descriptions',
                                                                    [""])[0] if 'videoPerformanceAd' in adGroupAd else
                        ""
                    ),
                    "description2": adGroupAd.get('videoDiscoverAd', {}).get('description2', ""),
                    "thumbnail": adGroupAd.get('videoDiscoverAd', {}).get('thumbnail', "")
                }
                for adGroupAd in adgroup_ads_list
            ]

            return filter_adgroup_ads_list
        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            error_message = f"{exc_type}, {fname}, {exc_tb.tb_lineno}"
            current_app.logger.critical(f"Error: {str(e)}, Location: {error_message}")
            return []  # Return an empty list instead of a Response object

    def _fetch_adgroup_ads_for_batch(self, service, advertiser_id, batch, adgroup_ads_list, adgroup_ads_ids_list):
        filter_query = " OR ".join([f"adGroupId={id}" for id in batch])

        request = service.advertisers().adGroupAds().list(advertiserId=str(advertiser_id), pageSize=200,
                                                          filter=filter_query)

        response = request.execute()

        adGroupAds = response.get('adGroupAds', [])
        adgroup_ads_list.extend(adGroupAds)
        adgroup_ads_ids_list.extend([adGroupAd['adGroupAdId'] for adGroupAd in adGroupAds])
        nextPageToken = response.get('nextPageToken', "")

        while nextPageToken:
            request = service.advertisers().adGroupAds().list(advertiserId=str(advertiser_id), pageSize=200,
                                                              filter=filter_query, pageToken=nextPageToken)
            response = request.execute()
            adGroupAds = response.get('adGroupAds', [])
            adgroup_ads_list.extend(adGroupAds)
            adgroup_ads_ids_list.extend([adGroupAd['adGroupAdId'] for adGroupAd in adGroupAds])
            nextPageToken = response.get('nextPageToken', "")


class InsertionOrder:

    def __init__(self, user_email):
        self.user_email = user_email
        self.onboard = Onboard(user_email=self.user_email)
        self.service = self.onboard.get_service()

    def create_insertion_order(self, advertiser_id, campaign_id, request_body):

        retry_count = 0
        while retry_count <= 5:
            try:
                formatted_request_body = self.format_request_body(request_body, campaign_id)

                request = self.service.advertisers().insertionOrders().create(
                    advertiserId=str(advertiser_id),
                    body=formatted_request_body
                )
                response = request.execute()

                insertion_order_id = response['insertionOrderId']
                display_name = response['displayName']
                return insertion_order_id, display_name

            except HttpError as e:
                if e.resp.status == 429:
                    time_module.sleep(2 ** retry_count)
                    retry_count += 1
                    if retry_count > 5:
                        raise Exception(f"Exceeded retry limit after multiple attempts. Last error: {e}")
                else:
                    current_app.logger.error(f"Unhandled HTTP Error {e.resp.status}: {e.reason}")
                    raise e

            except Exception as ex:
                current_app.logger.error(f"An error occurred while creating an insertion order: {str(ex)}")
                raise ex

    def fetch_io_targeting(self, advertiser_id, insertion_order_id):
        targeting_types = [
            "TARGETING_TYPE_AGE_RANGE",
            "TARGETING_TYPE_GENDER",
            "TARGETING_TYPE_PARENTAL_STATUS",
            "TARGETING_TYPE_HOUSEHOLD_INCOME",
            "TARGETING_TYPE_AUDIENCE_GROUP",
            "TARGETING_TYPE_CATEGORY",
            "TARGETING_TYPE_KEYWORD",
            "TARGETING_TYPE_NEGATIVE_KEYWORD_LIST",
            "TARGETING_TYPE_APP",
            "TARGETING_TYPE_CHANNEL",
            "TARGETING_TYPE_URL",
            "TARGETING_TYPE_DAY_AND_TIME",
            "TARGETING_TYPE_GEO_REGION",
            "TARGETING_TYPE_LANGUAGE",
            "TARGETING_TYPE_VIEWABILITY",
            "TARGETING_TYPE_DIGITAL_CONTENT_LABEL_EXCLUSION",
            "TARGETING_TYPE_SENSITIVE_CATEGORY_EXCLUSION",
            "TARGETING_TYPE_ENVIRONMENT",
            "TARGETING_TYPE_DEVICE_TYPE"
        ]

        io_targeting_data = {}

        # Add requests to batch
        for targeting_type in targeting_types:
            retry_count = 0
            next_page_token = None
            while True:
                try:
                    request = self.service.advertisers().insertionOrders().targetingTypes().assignedTargetingOptions().list(
                        advertiserId=str(advertiser_id),
                        insertionOrderId=str(insertion_order_id),
                        targetingType=targeting_type,
                        pageSize=200,
                        pageToken=next_page_token
                    )

                    # Execute the request sequentially
                    response = request.execute()

                    # Process the response data
                    io_targeting_data[targeting_type] = io_targeting_data.get(targeting_type, []) + response.get(
                        'assignedTargetingOptions', [])
                    # Check if there is a next page token
                    next_page_token = response.get("nextPageToken")
                    if not next_page_token:
                        break

                except HttpError as e:
                    if e.resp.status == 429:
                        time_module.sleep(2 ** retry_count)  # Exponential backoff
                        retry_count += 1
                        if retry_count > 5:
                            raise Exception(
                                f"Exceeded retry limit for {targeting_type} after multiple attempts. Last error: {e}")
                    else:
                        current_app.logger.error(
                            f"Unhandled HTTP Error {e.resp.status} for {targeting_type}: {e.reason}")
                        raise e
                except Exception as ex:
                    current_app.logger.error(f"An error occurred for {targeting_type}: {str(ex)}")
                    raise ex

        payload = self.format_targeting_data(io_targeting_data)

        return payload

    def format_targeting_data(self, io_targeting_data):

        formatted_data = {
            "insertionOrderTargetingData": [{
                "Demographic Targeting Gender": "",
                "Demographic Targeting Age": "",
                "Demographic Targeting Household Income": "",
                "Demographic Targeting Parental Status": "",
                "Affinity & In Market Targeting - Exclude": "",
                "Affinity & In Market Targeting - Include": "",
                "Audience Targeting - Include": "",
                "Audience Targeting - Exclude": "",
                "Category Targeting - Include": "",
                "Category Targeting - Exclude": "",
                "Keyword Targeting - Include": "",
                "Keyword Targeting - Exclude": "",
                "Keyword List Targeting - Exclude": "",
                "App Targeting - Exclude": "",
                "App Targeting - Include": "",
                "Channel Targeting - Exclude": "",
                "Channel Targeting - Include": "",
                "Site Targeting - Exclude": "",
                "Site Targeting - Include": "",
                "Language Targeting - Exclude": "",
                "Language Targeting - Include": "",
                "Brand Safety Sensitivity Setting": USE_CUSTOM,
                "Brand Safety Custom Settings": "",
                "Device Targeting - Include": "",
                "Device Targeting - Exclude": "",
                "Environment Targeting": "",
                "Digital Content Labels - Exclude": "",
                "Viewability Targeting Active View": "",
                "Geography Targeting - Include": [],
                "Geography Targeting - Exclude": [],
                "dayAndTimeDetails": []
            }]
        }

        # Mapping dictionaries for demographic details
        age_range_mapping = {
            'AGE_RANGE_18_24': "18-24", 'AGE_RANGE_25_34': "25-34", 'AGE_RANGE_35_44': "35-44",
            'AGE_RANGE_45_54': "45-54", 'AGE_RANGE_55_64': "55-64", 'AGE_RANGE_65_UP': "65+",
            'AGE_RANGE_UNKNOWN': "Unknown"
        }
        gender_mapping = {
            'GENDER_MALE': "Male", 'GENDER_FEMALE': "Female", 'GENDER_UNKNOWN': "Unknown"
        }
        parental_status_mapping = {
            'PARENTAL_STATUS_PARENT': "Parent", 'PARENTAL_STATUS_NOT_A_PARENT': "Not a parent",
            'PARENTAL_STATUS_UNKNOWN': "Unknown"
        }
        household_income_mapping = {
            "HOUSEHOLD_INCOME_TOP_10_PERCENT": "Top 10%", "HOUSEHOLD_INCOME_TOP_11_TO_20_PERCENT": "11-20%",
            "HOUSEHOLD_INCOME_TOP_21_TO_30_PERCENT": "21-30%", "HOUSEHOLD_INCOME_TOP_31_TO_40_PERCENT": "31-40%",
            "HOUSEHOLD_INCOME_TOP_41_TO_50_PERCENT": "41-50%", "HOUSEHOLD_INCOME_LOWER_50_PERCENT": "Lower 50%",
            "HOUSEHOLD_INCOME_UNKNOWN": "Unknown"
        }
        brand_safety_mapping = {
            "SENSITIVE_CATEGORY_DOWNLOADS_SHARING": "Downloads & Sharing",
            "SENSITIVE_CATEGORY_SUGGESTIVE": "Suggestive",
            "SENSITIVE_CATEGORY_PROFANITY": "Profanity",
            "SENSITIVE_CATEGORY_POLITICS": "Politics",
            "SENSITIVE_CATEGORY_SENSITIVE_SOCIAL_ISSUES": "Sensitive social issues",
            "SENSITIVE_CATEGORY_ADULT": "Sexual",
            "SENSITIVE_CATEGORY_TRANSPORTATION_ACCIDENTS": "Transportation Accidents",
            "SENSITIVE_CATEGORY_ALCOHOL": "Alcohol",
            "SENSITIVE_CATEGORY_DEROGATORY": "Derogatory",
            "SENSITIVE_CATEGORY_DRUGS": "Drugs",
            "SENSITIVE_CATEGORY_TOBACCO": "Tobacco",
            "SENSITIVE_CATEGORY_VIOLENCE": "Violence",
            "SENSITIVE_CATEGORY_WEAPONS": "Weapons",
            "SENSITIVE_CATEGORY_GAMBLING": "Gambling",
            "SENSITIVE_CATEGORY_TRAGEDY": "Tragedy",
            "SENSITIVE_CATEGORY_RELIGION": "Religion",
            "SENSITIVE_CATEGORY_SHOCKING": "Shocking"
        }
        device_mapping = {
            "DEVICE_TYPE_COMPUTER": "30000",
            "DEVICE_TYPE_SMART_PHONE": "30001",
            "DEVICE_TYPE_TABLET": "30002",
            "DEVICE_TYPE_CONNECTED_TV": "30004",
            "DEVICE_TYPE_CONNECTED_DEVICE": "30007"
        }

        environment_mapping = {
            "ENVIRONMENT_WEB_OPTIMIZED": "Web",
            "ENVIRONMENT_APP": "App"
        }

        digital_content_label_exclusion_mapping = {
            "CONTENT_RATING_TIER_GENERAL": "G",
            "CONTENT_RATING_TIER_PARENTAL_GUIDANCE": "PG",
            "CONTENT_RATING_TIER_TEENS": "T",
            "CONTENT_RATING_TIER_MATURE": "MA",
            "CONTENT_RATING_TIER_UNRATED": "?"
        }

        viewability_mapping = {
            "VIEWABILITY_90_PERCENT_OR_MORE": "0.9",
            "VIEWABILITY_80_PERCENT_OR_MORE": "0.8",
            "VIEWABILITY_70_PERCENT_OR_MORE": "0.7",
            "VIEWABILITY_60_PERCENT_OR_MORE": "0.6",
            "VIEWABILITY_50_PERCENT_OR_MORE": "0.5",
            "VIEWABILITY_40_PERCENT_OR_MORE": "0.4",
            "VIEWABILITY_30_PERCENT_OR_MORE": "0.3",
            "VIEWABILITY_20_PERCENT_OR_MORE": "0.2",
            "VIEWABILITY_10_PERCENT_OR_MORE": "0.1"
        }

        dayTime_mapping = {
            "TIME_ZONE_RESOLUTION_END_USER": "Local",
            "TIME_ZONE_RESOLUTION_ADVERTISER": "Advertiser"
        }

        # Helper function to append options to the formatted data
        def append_to_formatted_data(key, value, is_negative=False):
            target_key = f"{key} - Exclude" if is_negative else f"{key} - Include"
            if value:
                formatted_data["insertionOrderTargetingData"][0][target_key] += value + ";"

        # Define function handlers for each targeting type
        def handle_gender(genderOption):
            mapped_value = gender_mapping.get(genderOption['genderDetails']['gender'])
            if mapped_value:
                return mapped_value

        def handle_age_range(ageOptions):
            lowest = None
            highest = None
            has_unknown = False
            has_65_plus = False

            for ageOption in ageOptions:
                age_range = ageOption['ageRangeDetails']['ageRange']
                mapped_value = age_range_mapping.get(age_range)

                if age_range:
                    if age_range == 'AGE_RANGE_UNKNOWN':
                        has_unknown = True
                    elif age_range == 'AGE_RANGE_65_PLUS':
                        has_65_plus = True
                    else:
                        # Extract numeric values for non-65+ ranges
                        start_age, end_age = map(int, mapped_value.split('-'))
                        if lowest is None or start_age < lowest:
                            lowest = start_age
                        if highest is None or end_age > highest:
                            highest = end_age

            # Check if we should increment the highest value
            if lowest is not None and highest is not None and not has_65_plus:
                highest += 1  # Increment highest by 1 unless 65+ is present

            # If 65+ is present, override highest to "+"
            if has_65_plus:
                highest = "+"

            # If no valid age range data exists, return an empty string
            if lowest is None and highest is None and not has_unknown and not has_65_plus:
                return ""

            # Prepare unknown status
            unknown_status = "True" if has_unknown else "False"

            # Final output check
            if has_65_plus:
                return f"{lowest};+;{unknown_status};"

            return f"{lowest};{highest};{unknown_status};"

        def handle_parental_status(parentalOption):
            mapped_value = parental_status_mapping.get(parentalOption['parentalStatusDetails']['parentalStatus'])
            if mapped_value:
                return mapped_value

        def handle_household_income(houseHoldOptions):
            # Initialize variables for lowest, highest, and unknown
            has_unknown = False
            household_income_values = []
            # Process each household income option
            if houseHoldOptions:
                for houseHoldOption in reversed(houseHoldOptions):
                    income = houseHoldOption['householdIncomeDetails']['householdIncome']
                    mapped_value = household_income_mapping.get(income)

                    if mapped_value:
                        if income == 'HOUSEHOLD_INCOME_UNKNOWN':
                            has_unknown = True
                        else:
                            household_income_values.append(mapped_value)
                lowestValue, highestValue = household_income_values[0], household_income_values[-1]

                unknown_status = "True" if has_unknown else "False"
                return f"{lowestValue};{highestValue};{unknown_status};"

        def handle_audience_group(audienceOption):
            audience_group_details = audienceOption.get('audienceGroupDetails', {})
            excluded_ids = [setting['googleAudienceId'] for setting in
                            audience_group_details.get('excludedGoogleAudienceGroup', {}).get('settings', [])]
            included_ids = [setting['googleAudienceId'] for setting in
                            audience_group_details.get('includedGoogleAudienceGroup', {}).get('settings', [])]
            append_to_formatted_data("Affinity & In Market Targeting", ";".join(excluded_ids), is_negative=True)
            append_to_formatted_data("Affinity & In Market Targeting", ";".join(included_ids))

        def handle_category(categoryOption):
            targeting_option_id = categoryOption['categoryDetails']['targetingOptionId']
            is_negative = categoryOption['categoryDetails'].get('negative', False)
            append_to_formatted_data("Category Targeting", targeting_option_id, is_negative)

        def handle_keyword(keywordOption):
            targeting_keyword = keywordOption['keywordDetails']['keyword']
            if targeting_keyword:
                is_negative = keywordOption['keywordDetails'].get('negative', False)
                append_to_formatted_data("Keyword Targeting", targeting_keyword, is_negative)

        def handle_negative_keyword_list(negativeKeywordOption):
            negative_keyword = negativeKeywordOption['negativeKeywordListDetails']['negativeKeywordListId']
            if negative_keyword:
                append_to_formatted_data("Keyword List Targeting", negative_keyword, is_negative=True)

        def handle_app(appOption):
            app = appOption['appDetails']['appId']
            if app:
                is_negative = appOption['appDetails'].get('negative', False)
                append_to_formatted_data("App Targeting", app, is_negative)

        def handle_channel(channelOption):
            channel_id = channelOption['channelDetails']['channelId']
            if channel_id:
                is_negative = channelOption['channelDetails'].get('negative', False)
                append_to_formatted_data("Channel Targeting", channel_id, is_negative)

        def handle_url(UrlOption):
            url = UrlOption['urlDetails']['url']
            if url:
                is_negative = UrlOption['urlDetails'].get('negative', False)
                append_to_formatted_data("Site Targeting", url, is_negative)

        def handle_language(languageOption):
            language_id = languageOption['languageDetails']['targetingOptionId']
            if language_id:
                formatted_data["insertionOrderTargetingData"][0]["Language Targeting - Include"] += language_id + ";"

        def handle_sensitive_category_exclusion(brandSafteyOption):
            brand_safety = brandSafteyOption['sensitiveCategoryExclusionDetails']['excludedSensitiveCategory']
            if brand_safety:
                mapped_brand_safety = brand_safety_mapping.get(brand_safety)
                if formatted_data["insertionOrderTargetingData"][0].get("Brand Safety Custom Settings") is None:
                    formatted_data["insertionOrderTargetingData"][0]["Brand Safety Custom Settings"] = ""
                if mapped_brand_safety:
                    formatted_data["insertionOrderTargetingData"][0][
                        "Brand Safety Custom Settings"] += mapped_brand_safety + ";"

        def handle_device_targeting(deviceOption):
            device = deviceOption['deviceTypeDetails']['deviceType']

            if device:
                mapped_device = device_mapping.get(device)

                # Add mapped_device to "Device Targeting - Include"
                if mapped_device:
                    formatted_data["insertionOrderTargetingData"][0][
                        "Device Targeting - Include"] += mapped_device + ";"

                # Prepare the set of excluded devices
                excluded_devices = []
                for key, value in device_mapping.items():
                    if value != mapped_device and value not in formatted_data["insertionOrderTargetingData"][0][
                        "Device Targeting - Include"]:
                        excluded_devices.append(value)

                # Join excluded devices into a string
                formatted_data["insertionOrderTargetingData"][0][
                    "Device Targeting - Exclude"] = ";".join(excluded_devices) + ";"

        def handle_environment(environmentOption):
            environment_value = environmentOption['environmentDetails']['environment']
            if environment_value:
                mapped_environment = environment_mapping.get(environment_value)
                if formatted_data["insertionOrderTargetingData"][0].get("Environment Targeting") is None:
                    formatted_data["insertionOrderTargetingData"][0]["Environment Targeting"] = ""
                if mapped_environment:
                    formatted_data["insertionOrderTargetingData"][0][
                        "Environment Targeting"] += mapped_environment + ";"

        def handle_digital_content_labels_to_exclude(labelsExcludeOption):
            labels_exclude_Option = labelsExcludeOption['digitalContentLabelExclusionDetails'][
                'excludedContentRatingTier']
            if labels_exclude_Option:
                mapped_labels_exclude = digital_content_label_exclusion_mapping.get(labels_exclude_Option)
                if formatted_data["insertionOrderTargetingData"][0].get("Digital Content Labels - Exclude") is None:
                    formatted_data["insertionOrderTargetingData"][0]["Digital Content Labels - Exclude"] = ""
                if mapped_labels_exclude:
                    formatted_data["insertionOrderTargetingData"][0][
                        "Digital Content Labels - Exclude"] += mapped_labels_exclude + ";"

        def handle_viewability(viewabilityOption):
            viewability_option = viewabilityOption['viewabilityDetails']['viewability']
            if viewability_option:
                mapped_viewability = viewability_mapping.get(viewability_option)
                if formatted_data["insertionOrderTargetingData"][0].get("Viewability Targeting Active View") is None:
                    formatted_data["insertionOrderTargetingData"][0]["Viewability Targeting Active View"] = ""
                if mapped_viewability:
                    formatted_data["insertionOrderTargetingData"][0][
                        "Viewability Targeting Active View"] = mapped_viewability

        def handle_geo_targeting(geoOption):
            geo_region_details = geoOption.get('geoRegionDetails', {})
            is_negative = geo_region_details.get('negative', False)
            formatted_display_name = self.geo_display_name(geo_region_details)
            targeting_option_id = geo_region_details.get('targetingOptionId')
            # Prepare the structured data
            entry = {
                "display_name": f"{formatted_display_name};",
                "targetingOptionId": f"{targeting_option_id};"
            }
            # Append the entry to the list under the appropriate key
            key = "Geography Targeting - Exclude" if is_negative else "Geography Targeting - Include"
            formatted_data["insertionOrderTargetingData"][0][key].append(entry)

        def handle_day_and_time(dayAndTimeOption):
            dayAndTimeDetails = dayAndTimeOption.get('dayAndTimeDetails', {})

            # Extracting necessary details from dayAndTimeDetails
            startHour = dayAndTimeDetails.get('startHour', 0)
            endHour = dayAndTimeDetails.get('endHour', 0)  # Add endHour extraction
            dayOfWeek = dayAndTimeDetails.get('dayOfWeek')  # Get day of the week
            timeZoneKey = dayAndTimeDetails.get('timeZoneResolution')  # Get timezone key

            # Map using the specific key from dayAndTimeDetails
            timeZoneResolution = dayTime_mapping.get(timeZoneKey) if timeZoneKey else None

            # Create the result dictionary with all relevant details
            dayTimeResult = {
                "dayOfWeek": dayOfWeek,
                "startHour": startHour,
                "endHour": endHour,
                "timeZoneResolution": timeZoneResolution
            }

            # Check if insertionOrderTargetingData exists in formatted_data
            formatted_data["insertionOrderTargetingData"][0]["dayAndTimeDetails"].append(dayTimeResult)

        # Define a mapping of targeting types to handlers
        targeting_handlers = {
            'TARGETING_TYPE_GENDER': handle_gender,
            'TARGETING_TYPE_AGE_RANGE': handle_age_range,
            'TARGETING_TYPE_HOUSEHOLD_INCOME': handle_household_income,
            'TARGETING_TYPE_PARENTAL_STATUS': handle_parental_status,
            'TARGETING_TYPE_AUDIENCE_GROUP': handle_audience_group,
            'TARGETING_TYPE_CATEGORY': handle_category,
            'TARGETING_TYPE_KEYWORD': handle_keyword,
            'TARGETING_TYPE_NEGATIVE_KEYWORD_LIST': handle_negative_keyword_list,
            'TARGETING_TYPE_APP': handle_app,
            'TARGETING_TYPE_CHANNEL': handle_channel,
            'TARGETING_TYPE_URL': handle_url,
            'TARGETING_TYPE_LANGUAGE': handle_language,
            'TARGETING_TYPE_SENSITIVE_CATEGORY_EXCLUSION': handle_sensitive_category_exclusion,
            'TARGETING_TYPE_DEVICE_TYPE': handle_device_targeting,
            'TARGETING_TYPE_ENVIRONMENT': handle_environment,
            'TARGETING_TYPE_DIGITAL_CONTENT_LABEL_EXCLUSION': handle_digital_content_labels_to_exclude,
            'TARGETING_TYPE_VIEWABILITY': handle_viewability,
            'TARGETING_TYPE_GEO_REGION': handle_geo_targeting,
            'TARGETING_TYPE_DAY_AND_TIME': handle_day_and_time

        }

        # Iterate through io_targeting_data and call appropriate handler
        for targeting_type, targeting_options in io_targeting_data.items():
            options_list = []
            handler = targeting_handlers.get(targeting_type)  # Get the handler for this targeting type

            if handler:
                if targeting_type == 'TARGETING_TYPE_AGE_RANGE':
                    result = handle_age_range(targeting_options)  # Pass the list of age options
                    if result:
                        formatted_data["insertionOrderTargetingData"][0]["Demographic Targeting Age"] = result
                elif targeting_type == 'TARGETING_TYPE_HOUSEHOLD_INCOME':
                    result = handle_household_income(targeting_options)
                    if result:
                        formatted_data["insertionOrderTargetingData"][0][
                            "Demographic Targeting Household Income"] = result
                else:
                    for option in targeting_options:
                        result = handler(option)
                        if result:
                            options_list.append(result)

                    # Handle demographic targeting fields
                    if targeting_type in ['TARGETING_TYPE_GENDER', 'TARGETING_TYPE_PARENTAL_STATUS']:
                        key_map = {
                            'TARGETING_TYPE_GENDER': "Demographic Targeting Gender",
                            'TARGETING_TYPE_PARENTAL_STATUS': "Demographic Targeting Parental Status"
                        }
                        if options_list:
                            formatted_data["insertionOrderTargetingData"][0][key_map[targeting_type]] = ";".join(
                                options_list) + ";"
                        else:
                            # Set empty if no data
                            formatted_data["insertionOrderTargetingData"][0][key_map[targeting_type]] = ""

        return formatted_data

    def format_request_body(self, ui_request_body, campaign_id):

        # Determine the correct KPI field to use
        kpi_type = ui_request_body["kpi"]["kpiType"]
        kpi_amount = ui_request_body["kpi"].get("kpiAmountMicros", "")
        kpi_percentage = ui_request_body["kpi"].get("kpiPercentageMicros", "")

        kpi_field = {}
        if kpi_type in ["KPI_TYPE_CPM", "KPI_TYPE_CPC", "KPI_TYPE_CPA", "KPI_TYPE_CPIAVC", "KPI_TYPE_VCPM"]:
            kpi_field = {
                "kpiType": kpi_type,
                "kpiAmountMicros": int(float(kpi_amount) * 1000000) if kpi_amount else 0
            }
        elif kpi_type in ["KPI_TYPE_CTR", "KPI_TYPE_VIEWABILITY", "KPI_TYPE_CLICK_CVR", "KPI_TYPE_IMPRESSION_CVR",
                          "KPI_TYPE_VTR", "KPI_TYPE_AUDIO_COMPLETION_RATE", "KPI_TYPE_VIDEO_COMPLETION_RATE"]:
            kpi_field = {
                "kpiType": kpi_type,
                "kpiPercentageMicros": int(float(kpi_percentage) * 10000) if kpi_percentage else 0
            }

        # Construct the pacing dictionary with conditional inclusion of dailyMaxMicros
        pacing_dict = {
            "pacingType": f"PACING_TYPE_{ui_request_body['pacing']['pacingType'].upper()}",
            "pacingPeriod": f"PACING_PERIOD_{ui_request_body['pacing']['pacingPeriod'].upper()}"
        }
        if "dailyMaxMicros" in ui_request_body["pacing"]:
            pacing_dict["dailyMaxMicros"] = ui_request_body["pacing"]["dailyMaxMicros"]

        # Dynamically construct the transformed request body
        transformed_request_body = {
            "campaignId": str(campaign_id),
            "optimizationObjective": ui_request_body.get("optimizationObjective"),
            "budget": {
                "budgetUnit": ui_request_body["budget"]["budgetUnit"],
                "automationType": ui_request_body["budget"]["automationType"],
                "budgetSegments": ui_request_body["budget"]["budgetSegments"]
            },
            "displayName": ui_request_body.get("displayName"),
            "entityStatus": f"ENTITY_STATUS_{ui_request_body.get('entityStatus').upper()}",
            "pacing": pacing_dict,
            "kpi": kpi_field,
        }
        # Handle the frequencyCap logic
        if ui_request_body["frequencyCap"].get("unlimited", False):
            transformed_request_body["frequencyCap"] = {
                "unlimited": True
            }
        else:
            # Extract the time unit
            time_unit = ui_request_body["frequencyCap"].get("timeUnit")
            if not time_unit:
                raise ValueError("Time unit is missing in the frequency cap.")

            # Ensure the time unit is correctly formatted
            if not time_unit.startswith("TIME_UNIT_"):
                time_unit = f"TIME_UNIT_{time_unit.upper()}"

            time_unit_count = ui_request_body["frequencyCap"].get("timeUnitCount")
            if time_unit_count is None:
                raise ValueError("Time unit count is missing in the frequency cap.")
            transformed_request_body["frequencyCap"] = {
                "timeUnit": time_unit,
                "timeUnitCount": time_unit_count,
                "maxImpressions": ui_request_body["frequencyCap"].get("maxImpressions")
            }
        current_app.logger.debug("Formatted insertion order body: %s", transformed_request_body)

        return transformed_request_body

    def get_dynamic_channel_data(self, partnerId, advertiser_id):

        all_channels = []
        next_page_token = None
        retry_count_partner = 0
        while retry_count_partner <= 5:
            try:
                requestPartner = self.service.partners().channels().list(
                    partnerId=str(partnerId),
                    pageSize=200,
                    pageToken=next_page_token
                )
                responsePartner = requestPartner.execute()
                channels = [{"channelId": channel["channelId"], "displayName": channel["displayName"]}
                            for channel in responsePartner.get("channels", [])]

                all_channels.extend(channels)
                next_page_token = responsePartner.get("nextPageToken")
                if not next_page_token:
                    break
            except HttpError as e:
                if e.resp.status == 429:
                    time_module.sleep(2 ** retry_count_partner)

                    retry_count_partner += 1
                    if retry_count_partner > 5:  # Max retries
                        raise Exception(f"Exceeded retry limit after multiple attempts. Last error: {e}")
                else:
                    current_app.logger.error(f"Unhandled HTTP Error {e.resp.status}: {e.reason}")
                    raise e
        # Fetch data for Advertiser channels
        next_page_token = None
        retry_count_advertiser = 0
        while retry_count_advertiser <= 5:
            try:

                requestAdvertiser = self.service.advertisers().channels().list(
                    advertiserId=str(advertiser_id),
                    pageSize=200,
                    pageToken=next_page_token
                )
                responseAdvertiser = requestAdvertiser.execute()
                channelsAdvertiser = [{"channelId": channel["channelId"], "displayName": channel["displayName"]}
                                      for channel in responseAdvertiser.get("channels", [])]
                all_channels.extend(channelsAdvertiser)
                next_page_token = responseAdvertiser.get("nextPageToken")
                if not next_page_token:
                    break
            except HttpError as e:
                if e.resp.status == 429:
                    time_module.sleep(2 ** retry_count_advertiser)

                    retry_count_advertiser += 1
                    if retry_count_advertiser > 5:  # Max retries reached
                        raise Exception("Exceeded retry limit after 5 attempts")
                else:
                    raise e

        return all_channels

    def get_dynamic_negative_keyword_data(self, advertiser_id):

        all_negative_keywords = []  # List to store all channel data
        next_page_token = None  # Initialize the nextPageToken as None for the first request
        retry_count = 0
        while retry_count <= 5:
            try:
                requestAdvertiser = self.service.advertisers().negativeKeywordLists().list(
                    advertiserId=str(advertiser_id),
                    pageSize=200,
                    pageToken=next_page_token
                )
                responseAdvertiser = requestAdvertiser.execute()
                negative_keyword = [{"negativeKeywordListId": negativeKeywordLists["negativeKeywordListId"],
                                     "displayName": negativeKeywordLists["displayName"]}
                                    for negativeKeywordLists in responseAdvertiser.get("negativeKeywordLists", [])]
                all_negative_keywords.extend(negative_keyword)
                next_page_token = responseAdvertiser.get("nextPageToken")
                if not next_page_token:
                    break
            except HttpError as e:
                if e.resp.status == 429:
                    time_module.sleep(2 ** retry_count)

                    retry_count += 1
                    if retry_count > 5:
                        raise Exception(f"Exceeded retry limit after multiple attempts. Last error: {e}")
                else:
                    current_app.logger.error(f"Unhandled HTTP Error {e.resp.status}: {e.reason}")
                    raise e

        return all_negative_keywords

    def get_dynamic_audience_list(self, advertiser_id):

        retry_count = 0
        next_page_token = None
        all_audiences_list = []
        allowed_audience_types = {'GOOGLE_AUDIENCE_TYPE_IN_MARKET',
                                  'GOOGLE_AUDIENCE_TYPE_AFFINITY'}  # Set of allowed types

        while retry_count <= 5:
            try:
                request = self.service.googleAudiences().list(
                    advertiserId=str(advertiser_id),
                    pageSize=200,
                    pageToken=next_page_token
                )
                response = request.execute()

                # Filter and append only the audiences with the desired googleAudienceType
                audiences = response.get('googleAudiences', [])
                filtered_audiences = [
                    audience for audience in audiences
                    if audience.get('googleAudienceType') in allowed_audience_types
                ]

                all_audiences_list.extend(filtered_audiences)

                next_page_token = response.get("nextPageToken")
                if not next_page_token:
                    break
            except HttpError as e:
                if e.resp.status == 429:
                    time_module.sleep(2 ** retry_count)

                    retry_count += 1
                    if retry_count > 5:  # Max retries
                        raise Exception(f"Exceeded retry limit after multiple attempts. Last error: {e}")
                else:
                    current_app.logger.error(f"Unhandled HTTP Error {e.resp.status}: {e.reason}")
                    raise e
        return all_audiences_list

    @staticmethod
    def update_io_id_list(insertion_orders, insertion_order_ids_list):
        for io in insertion_orders:
            io_id = io["insertionOrderId"]
            insertion_order_ids_list.append(io_id)

    def fetch_insertion_order_list(self, advertiser_id, campaign_id):
        try:
            all_insertion_orders = []
            insertion_order_ids_list = []

            filter_string = f"campaignId = \"{campaign_id}\"" if campaign_id else None
            request = self.service.advertisers().insertionOrders().list(advertiserId=str(advertiser_id),
                                                                        filter=filter_string,
                                                                        pageSize=200, orderBy="entityStatus")
            response = request.execute()

            # Check if response is empty
            if not response:
                return {"message": "No response from API"}

            insertion_orders = response.get("insertionOrders", [])

            # Check if there are any insertion orders
            if not insertion_orders:
                return {"message": "No insertion orders found"}

            next_page_token = response.get("nextPageToken", "")

            self.update_io_id_list(insertion_orders, insertion_order_ids_list)
            all_insertion_orders.extend(insertion_orders)
            count = 1

            while next_page_token != "":
                request = self.service.advertisers().insertionOrders().list(advertiserId=str(advertiser_id),
                                                                            pageSize=200,
                                                                            filter=filter_string,
                                                                            pageToken=next_page_token,
                                                                            orderBy="entityStatus")
                response = request.execute()

                insertion_orders = response.get("insertionOrders", [])
                next_page_token = response.get("nextPageToken", "")

                if insertion_orders:
                    self.update_io_id_list(insertion_orders, insertion_order_ids_list)
                    all_insertion_orders.extend(insertion_orders)
                    count += 1

            def format_status(status):
                return status.split("_")[-1].capitalize()

            filtered_insertion_orders = [
                {
                    "campaignId": insertion_order["campaignId"],
                    "displayName": insertion_order["displayName"],
                    "insertionOrderId": insertion_order["insertionOrderId"],
                    "entityStatus": format_status(insertion_order["entityStatus"])
                }
                for insertion_order in all_insertion_orders
            ]

            return filtered_insertion_orders

        except Exception as e:
            # Handle any exceptions and return error response
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            return {"error": str(e), "error_location": f"{exc_type}, {fname}, {exc_tb.tb_lineno}"}

    def fetch_insertion_order(self, advertiser_id, insertion_order_id):

        # API to fetch the insertion order details based on advertiser id and insertion order id
        request = self.service.advertisers().insertionOrders().get(advertiserId=str(advertiser_id),
                                                                   insertionOrderId=str(insertion_order_id))
        response = request.execute()

        def format_date(date_dict):
            return {
                "day": date_dict.get('day', 0),
                "month": date_dict.get('month', 0),
                "year": date_dict.get('year', 0)
            }

        def format_status(status):
            if status == "ASAP":
                return "ASAP"
            return status.split("_")[-1].capitalize()

        campaign_id = response.get("campaignId", "")

        # Extract budget details
        budget = response.get('budget', {})
        automationType = budget.get("automationType", "")
        budgetUnit = budget.get("budgetUnit", "")
        budget_segments = budget.get('budgetSegments', [])
        formatted_budget_segments = []

        for segment in budget_segments:
            start_date = segment.get('dateRange', {}).get('startDate', {})
            end_date = segment.get('dateRange', {}).get('endDate', {})
            budget_amount_micros = segment.get('budgetAmountMicros', "")

            try:
                budget_amount_micros = int(budget_amount_micros) / 1000000
            except (ValueError, TypeError):
                budget_amount_micros = 0

            formatted_budget_segments.append({
                'budgetAmountMicros': budget_amount_micros,
                'dateRange': {
                    'startDate': format_date(start_date),
                    'endDate': format_date(end_date)
                },

            })

        displayName = response.get("displayName", "")
        entityStatus = format_status(response.get("entityStatus", ""))

        pacing = response.get("pacing", {})
        pacing_type = format_status(pacing.get("pacingType", ""))
        pacing_period = format_status(pacing.get("pacingPeriod", ""))
        dailyMaxMicros = pacing.get("dailyMaxMicros", "") if pacing_period == "PACING_PERIOD_DAILY" else ""
        kpi = response.get("kpi", {})
        kpi_type = kpi.get("kpiType", "")
        kpi_amount_micros = kpi.get("kpiAmountMicros", "")
        kpiAmountMicros = int(kpi_amount_micros) / 1000000 if kpi_amount_micros else ""

        # conditional check for kpiPercentageMicros
        kpi_percentage_micros = kpi.get("kpiPercentageMicros", "")
        kpiPercentageMicros = int(kpi_percentage_micros) / 10000 if kpi_percentage_micros else ""

        # Extract frequency cap details
        frequencyCap = response.get("frequencyCap", {})
        unlimited = frequencyCap.get("unlimited", False)
        # timeUnit = format_status(frequencyCap.get("timeUnit", ""))  # Earlier changes
        raw_time_unit = frequencyCap.get("timeUnit", "")
        if raw_time_unit == "TIME_UNIT_LIFETIME":
            raw_time_unit = "TIME_UNIT_MONTHS"
        timeUnit = format_status(raw_time_unit)
        timeUnitCount = frequencyCap.get("timeUnitCount", "")
        maxImpressions = frequencyCap.get("maxImpressions", "")

        result = {
            "campaignId": campaign_id,
            "budget": {
                "automationType": automationType,
                "budgetUnit": budgetUnit,
                "budgetSegments": formatted_budget_segments
            },
            "displayName": displayName,
            "entityStatus": entityStatus,
            "pacing": {
                "pacingType": pacing_type,
                "pacingPeriod": pacing_period,
                "dailyMaxMicros": dailyMaxMicros
            },
            "kpi": {
                "kpiType": kpi_type,
                "kpiAmountMicros": kpiAmountMicros,
                "kpiPercentageMicros": kpiPercentageMicros,
            }
        }
        if unlimited:
            result["frequencyCap"] = {
                "unlimited": True
            }
        else:
            result["frequencyCap"] = {
                "timeUnit": timeUnit,
                "timeUnit": timeUnit,
                "timeUnitCount": timeUnitCount,
                "maxImpressions": maxImpressions
            }

        return result

    def geo_display_name(self, geo_region_details):
        display_name = geo_region_details.get('displayName', '')
        geo_region_type = geo_region_details.get('geoRegionType', '')

        if geo_region_type == "GEO_REGION_TYPE_DMA_REGION":
            display_name = f"{display_name} (DMA Region)"
        elif geo_region_type == "GEO_REGION_TYPE_CITY_REGION":
            display_name = f"{display_name} (City Region)"
        elif geo_region_type.startswith("GEO_REGION_TYPE_"):
            region_type_suffix = geo_region_type.replace("GEO_REGION_TYPE_", "").replace("_", " ").title()
            display_name = f"{display_name} ({region_type_suffix})"
        return display_name


class Telemetry:
    def __init__(self, onboard_instance):
        self.onboard = onboard_instance
        self.client = bigquery.Client(project=PROJECT_ID)
        self.table_data = f"{PROJECT_ID}.{dataset_id}.{table_id}"

    def check_record_exists(self, identifier):
        query = f"""
            SELECT COUNT(1) 
            FROM `{self.table_data}`
            WHERE Identifier = @identifier
        """

        job_config = bigquery.QueryJobConfig(
            query_parameters=[bigquery.ScalarQueryParameter("identifier", "STRING", identifier)]
        )

        query_job = self.client.query(query, job_config=job_config)
        result = query_job.result()
        row = next(result)

        return row[0] > 0

    def update_timestamp(self, identifier, timestamp_generation):
        """ Updates the Timestamp_Generation field for an existing record. """
        query = f"""
            UPDATE `{self.table_data}`
            SET Timestamp_End = @timestamp_end
            WHERE Identifier = @identifier
        """

        job_config = bigquery.QueryJobConfig(
            query_parameters=[
                bigquery.ScalarQueryParameter("identifier", "STRING", identifier),
                bigquery.ScalarQueryParameter("timestamp_end", "STRING", timestamp_generation)
            ]
        )
        query_job = self.client.query(query, job_config=job_config)
        query_job.result()
        logger.info(f"Updated Timestamp_Generation for {identifier}.")

    def generate_interval_ids(self, advertiser_id, timestamps_start, timestamps_generation, user_email):
        """
        Helper function to generate interval ids for a given set of data.
        """
        interval_mapping = {}
        interval_id_list = []

        for customer, start, gen in zip(advertiser_id, timestamps_start, timestamps_generation):
            gen_datetime = datetime.strptime(gen, "%Y-%m-%d %H:%M:%S")
            start_datetime = datetime.strptime(start, "%Y-%m-%d %H:%M:%S")

            time_difference = gen_datetime - start_datetime
            interval_key = f"{customer}_{user_email}"
            interval_hash = hashlib.md5(interval_key.encode()).hexdigest()[:8]

            interval_minutes = time_difference.total_seconds() / 60
            interval_id = f"{interval_hash}_{interval_minutes:.2f}"

            if interval_key not in interval_mapping:
                interval_mapping[interval_key] = interval_id

            interval_id_list.append(interval_mapping[interval_key])

        return interval_id_list

    def load_telemetry(self, request_data):
        try:
            telemetry_data = request_data.get("telemetry_data", {})
            required_fields = ["campaignId", "lineItemName", "timestamp_lineItem_start",
                               "advertiserId", "partnerId", "timestamp_generation",
                               "timestamp_start", "insertionOrderId", "user_email"]
            if not all(field in telemetry_data for field in required_fields):
                raise ValueError("Missing required telemetry data fields.")

            rows_to_insert = []
            advertiser_id = telemetry_data.get("advertiserId", [])
            timestamp_start = telemetry_data.get("timestamp_start", [])
            timestamp_generation = telemetry_data.get("timestamp_generation", [])

            if isinstance(advertiser_id, int):
                advertiser_id = [advertiser_id]
            elif isinstance(advertiser_id, str):
                advertiser_id = [advertiser_id]

            if isinstance(timestamp_start, str):
                timestamp_start = [timestamp_start]
            if isinstance(timestamp_generation, str):
                timestamp_generation = [timestamp_generation]

            if not (len(advertiser_id) == len(timestamp_start) == len(timestamp_generation)):
                raise ValueError(f"Mismatched data lengths: partner_id={len(advertiser_id)}, "
                                 f"timestamp_start={len(timestamp_start)}, timestamp_generation={len(timestamp_generation)}")

            if telemetry_data.get("campaignId"):
                identifier = f"campaignId:{telemetry_data['campaignId']}"
                if not self.check_record_exists(identifier):
                    json_data_campaign = {
                        "data_type": "campaign",
                        "campaign_id": telemetry_data["campaignId"]
                    }
                    Interval_Id_list = self.generate_interval_ids(advertiser_id, timestamp_start, timestamp_generation,
                                                                  telemetry_data["user_email"])

                    campaign_row = {
                        "Identifier": identifier,
                        "User_Email": telemetry_data["user_email"],
                        "Customer_ID": telemetry_data["advertiserId"],
                        "Login_customer_ID": None,
                        "Telemetry_Data": json.dumps(json_data_campaign),
                        "Timestamp_End": telemetry_data["timestamp_generation"],
                        "Timestamp_Start": telemetry_data["timestamp_start"],
                        "Timestamp_ETL": datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
                        "Feature_ID": "001",
                        "Tool_Name": TOOL_NAME,
                        "Tool_Version": TOOL_VERSION,
                        "Agency_Name": TOOL_AGENCY_NAME,
                        "Interval_Id": ",".join(Interval_Id_list)

                    }

                    rows_to_insert.append(campaign_row)
                else:
                    self.update_timestamp(identifier, telemetry_data["timestamp_generation"])
                    logger.info(
                        f"Campaign {telemetry_data['campaignId']} already exists in BigQuery. Updated Timestamp_Generation.")

            line_item_names = telemetry_data.get("lineItemName", [])
            if line_item_names:
                for line_item_name in line_item_names:
                    identifier = f"Cid_IOid_LIname:{telemetry_data['campaignId']}_{telemetry_data['insertionOrderId']}_{line_item_name}"

                    # Check if the line item already exists in BigQuery
                    if not self.check_record_exists(identifier):
                        json_data_line_items = {
                            "data_type": "Line Item",
                            "insertion_order_id": telemetry_data['insertionOrderId'],
                            "campaign_id": telemetry_data["campaignId"],
                            "line_item_name": line_item_name,
                            "line_item_id": "TBC",
                            "line_item_start_time": telemetry_data["timestamp_lineItem_start"],
                        }
                        Interval_Id_list = self.generate_interval_ids(advertiser_id, timestamp_start,
                                                                      timestamp_generation,
                                                                      telemetry_data["user_email"])

                        line_item_row = {
                            "Identifier": identifier,
                            "User_Email": telemetry_data["user_email"],
                            "Customer_ID": telemetry_data["advertiserId"],
                            "Login_customer_ID": None,
                            "Telemetry_Data": json.dumps(json_data_line_items),
                            "Timestamp_End": telemetry_data["timestamp_generation"],
                            "Timestamp_Start": telemetry_data["timestamp_start"],
                            "Timestamp_ETL": None,
                            "Feature_ID": "001",
                            "Tool_Name": TOOL_NAME,
                            "Tool_Version": TOOL_VERSION,
                            "Agency_Name": TOOL_AGENCY_NAME,
                            "Interval_Id": ",".join(Interval_Id_list)
                        }
                        rows_to_insert.append(line_item_row)
                    else:
                        self.update_timestamp(identifier, telemetry_data["timestamp_generation"])
                        logger.info(
                            f"CampaignId {telemetry_data['campaignId']} for Line item {line_item_name} for insertionOrderId {telemetry_data['insertionOrderId']} already exists. Skipping insertion.")

            if rows_to_insert:
                job_config = bigquery.LoadJobConfig(
                    schema=[
                        bigquery.SchemaField("Identifier", "STRING"),
                        bigquery.SchemaField("User_Email", "STRING"),
                        bigquery.SchemaField("Customer_ID", "STRING"),
                        bigquery.SchemaField("Login_customer_ID", "STRING"),
                        bigquery.SchemaField("Telemetry_Data", "STRING"),
                        bigquery.SchemaField("Timestamp_End", "STRING"),
                        bigquery.SchemaField("Timestamp_Start", "STRING"),
                        bigquery.SchemaField("Timestamp_ETL", "STRING"),
                        bigquery.SchemaField("Feature_ID", "STRING"),
                        bigquery.SchemaField("Tool_Name", "STRING"),
                        bigquery.SchemaField("Tool_Version", "STRING"),
                        bigquery.SchemaField("Agency_Name", "STRING"),
                        bigquery.SchemaField("Interval_Id", "STRING")

                    ],
                    write_disposition="WRITE_APPEND",
                )
                job = self.client.load_table_from_json(rows_to_insert, self.table_data, job_config=job_config)
                job.result()

                success_message = "Data inserted successfully."
                return {"status": "success", "details": success_message}

            else:
                no_data_message = "No data to insert."
                return {"status": "no_data", "details": no_data_message}


        except Exception as e:
            return {"status": "error", "message": str(e)}

    def load_telemetry_placement(self, request_data):
        try:
            telemetry_data = request_data.get("telemetry_data", {})

            required_fields = ["campaignId", "data", "timestamp_start",
                               "advertiserId", "insertionOrderId", "user_email"]
            if not all(field in telemetry_data for field in required_fields):
                raise ValueError("Missing required telemetry data fields.")

            user_email = telemetry_data["user_email"]
            advertiser_id = telemetry_data["advertiserId"]
            campaign_id = telemetry_data["campaignId"]
            io_id = telemetry_data["insertionOrderId"]
            timestamp_start = telemetry_data["timestamp_start"]
            placement_data = telemetry_data.get("data", {})
            operation_id = telemetry_data["operationId"]
            timestamp_end = None
            upload_status = "INITIATED"

            adv_id_list = [advertiser_id] if not isinstance(advertiser_id, list) else advertiser_id
            ts_start_list = [timestamp_start] if not isinstance(timestamp_start, list) else timestamp_start
            ts_end_list = ts_start_list  # Use start time for initial interval ID calculation

            if not (len(adv_id_list) == len(ts_start_list) == len(ts_end_list)):
                raise ValueError(
                    f"Mismatched data lengths: advertiser_id={len(adv_id_list)}, "
                    f"timestamp_start={len(ts_start_list)}, timestamp_end={len(ts_end_list)}"
                )

            interval_id_list = self.generate_interval_ids(
                adv_id_list, ts_start_list, ts_end_list, user_email
            )
            interval_id_str = ",".join(interval_id_list)

            rows_to_insert = []

            for line_item_id, ad_group_details_list in placement_data.items():
                identifier = f"Placement:{campaign_id}_{io_id}_{line_item_id}"
                json_data_placement = {
                    "data_type": "placement",
                    "operation_id": operation_id,
                    "status": upload_status,
                    "campaign_id": campaign_id,
                    "insertion_order_id": io_id,
                    "line_item_id": line_item_id,
                    "ad_groups": ad_group_details_list  # Store the whole list of ad group objects
                }

                placement_row = {
                    "Identifier": identifier,
                    "User_Email": user_email,
                    "Customer_ID": advertiser_id,
                    "Login_customer_ID": None,
                    "Telemetry_Data": json.dumps(json_data_placement),
                    "Timestamp_End": timestamp_end,
                    "Timestamp_Start": timestamp_start,
                    "Timestamp_ETL": timestamp_end,
                    "Feature_ID": "002",  # Feature ID for Placement
                    "Tool_Name": TOOL_NAME,
                    "Tool_Version": TOOL_VERSION,
                    "Agency_Name": TOOL_AGENCY_NAME,
                    "Interval_Id": interval_id_str
                }
                rows_to_insert.append(placement_row)
            if rows_to_insert:
                job_config = bigquery.LoadJobConfig(
                    schema=[
                        bigquery.SchemaField("Identifier", "STRING"),
                        bigquery.SchemaField("User_Email", "STRING"),
                        bigquery.SchemaField("Customer_ID", "STRING"),
                        bigquery.SchemaField("Login_customer_ID", "STRING"),
                        bigquery.SchemaField("Telemetry_Data", "STRING"),
                        bigquery.SchemaField("Timestamp_End", "STRING"),
                        bigquery.SchemaField("Timestamp_Start", "STRING"),
                        bigquery.SchemaField("Timestamp_ETL", "STRING"),
                        bigquery.SchemaField("Feature_ID", "STRING"),
                        bigquery.SchemaField("Tool_Name", "STRING"),
                        bigquery.SchemaField("Tool_Version", "STRING"),
                        bigquery.SchemaField("Agency_Name", "STRING"),
                        bigquery.SchemaField("Interval_Id", "STRING")
                    ],
                    write_disposition="WRITE_APPEND",
                )
                job = self.client.load_table_from_json(rows_to_insert, self.table_data, job_config=job_config)
                job.result()

                success_message = f"Successfully inserted {len(rows_to_insert)} placement telemetry records."
                return {"status": "success", "details": success_message}
            else:
                no_data_message = "No placement data to insert."
                return {"status": "no_data", "details": no_data_message}

        except (ValueError, KeyError) as e:
            logger.error(f"Telemetry data validation error: {e}")
            return {"status": "error", "message": f"Invalid payload: {e}"}
        except Exception as e:
            logger.error(f"An unexpected error occurred in load_telemetry_placement: {e}", exc_info=True)
            return {"status": "error", "message": "An internal server error occurred."}


class SDF:
    def __init__(self, user_email):
        self.user_email = user_email
        self.onboard = Onboard(user_email=self.user_email)
        self.service = self.onboard.get_service()

    def create_sdf(self, data):

        with open('sdf_headers.json') as f:
            headers = json.load(f)

        line_item_headers = headers['line_item_headers']
        ad_group_headers = headers['ad_group_headers']
        ad_headers = headers['ad_headers']

        line_items_csv = StringIO()
        ad_groups_csv = StringIO()
        ads_csv = StringIO()
        line_item_writer = csv.DictWriter(line_items_csv, fieldnames=line_item_headers)
        line_item_writer.writeheader()

        ad_group_writer = csv.DictWriter(ad_groups_csv, fieldnames=ad_group_headers)
        ad_group_writer.writeheader()

        ad_writer = csv.DictWriter(ads_csv, fieldnames=ad_headers)
        ad_writer.writeheader()

        category_exclusions_value = None
        found_in_line_items = False

        for line_item in data["lineItemDetails"]:
            if line_item.get("TrueView Category Exclusions Targeting"):
                category_exclusions_value = line_item["TrueView Category Exclusions Targeting"]
                found_in_line_items = True
                break

        if not found_in_line_items:
            try:
                advertiser_id = data.get("advertiser Id")
                if advertiser_id:
                    request = self.service.advertisers().targetingTypes().assignedTargetingOptions().list(
                        advertiserId=str(advertiser_id),
                        targetingType='TARGETING_TYPE_SENSITIVE_CATEGORY_EXCLUSION'
                    )
                    response = request.execute()
                    important_categories = {
                        "SENSITIVE_CATEGORY_LIVE_STREAMING_VIDEO",
                        "SENSITIVE_CATEGORY_EMBEDDED_VIDEO"
                    }

                    sdf_category_mapping = {
                        "SENSITIVE_CATEGORY_LIVE_STREAMING_VIDEO": "Live Streaming",
                        "SENSITIVE_CATEGORY_EMBEDDED_VIDEO": "Embedded Videos"
                    }

                    exclusions = []
                    for option in response.get('assignedTargetingOptions', []):
                        details = option.get('sensitiveCategoryExclusionDetails', {})
                        category = details.get('excludedSensitiveCategory')
                        if category and category in important_categories:
                            # Use the explicit mapping for correct SDF values
                            formatted_category = sdf_category_mapping.get(category)
                            if formatted_category:
                                current_app.logger.debug(f"Found and formatted advertiser-level category exclusion: {formatted_category}")
                                exclusions.append(formatted_category)

                    if exclusions:
                        category_exclusions_value = ";".join(exclusions) + ";"

            except Exception as e:
                current_app.logger.error(f"Failed to fetch advertiser-level category exclusions: {e}")

        line_item_counter = 1
        ad_group_counter = 101

        for line_item in data["lineItemDetails"]:
            try:
                pacing = line_item.get("Pacing", {})
                pacing_period = pacing.get("pacingPeriod", '')
                daily_max_micros = pacing.get("dailyMaxMicros", '')
                pacing_type = pacing.get("pacingType", '')
                Trueview_frequency_cap = line_item.get("Trueview Frequency Cap", {})
                unlimited = Trueview_frequency_cap.get("unlimited", False)
                Frequency_Enabled = "FALSE"
                if unlimited:
                    True_View_Frequency_Enabled = "FALSE"
                else:
                    True_View_Frequency_Enabled = "TRUE"
                max_views = Trueview_frequency_cap.get("maxViews", '')
                time_unit = Trueview_frequency_cap.get("timeUnit", '')
                frequency_cap = line_item.get("frequencyCap", {})
                unlimited = frequency_cap.get("unlimited", '')
                if unlimited:
                    Frequency_Enabled = "FALSE"

                Subtype = line_item.get("Subtype", '')

                subtype_mapping = {
                    'Simple': ('In-stream / In-feed Video', 'Manual CPV'),
                    'View': ('Responsive', 'Target CPV'),
                    'Non Skippable': ('Non Skippable', 'Target CPM'),
                    'Reach': (
                        ('Responsive', 'Target CPM') if 'TrueView Video Ad Inventory Control' in line_item else
                        ('In-stream / Bumper', 'Target CPM')
                    )
                }

                trueview_video_ad_formats, trueview_bid_strategy_type = subtype_mapping.get(Subtype, ('', ''))

                start_date = line_item.get("Start Date", '')
                end_date = line_item.get("End Date", '')
                if start_date == '':
                    start_date = "Same as Insertion Order"
                if end_date == '':
                    end_date = "Same as Insertion Order"

                if not line_item.get("Line Item Id"):
                    line_item_id = f"ext{line_item_counter}"
                    line_item_counter += 1
                else:
                    line_item_id = line_item.get("Line Item Id")

                exclude_targeting = line_item.get("Geography Targeting - Exclude", [])
                include_targeting = line_item.get("Geography Targeting - Include", [])
                line_item_row = {
                    header: line_item.get(header, '') for header in line_item_headers
                }

                line_item_row["Pacing Amount"] = ''
                line_item_row["Budget Amount"] = ''
                if pacing_period == "Daily":
                    line_item_row["Pacing Amount"] = daily_max_micros
                elif pacing_period == "Flight":
                    line_item_row["Budget Amount"] = daily_max_micros
                line_item_row["Pacing"] = pacing_period
                line_item_row["Pacing Rate"] = pacing_type
                line_item_row["Start Date"] = start_date
                line_item_row["End Date"] = end_date
                line_item_row["Daypart Targeting Time Zone"] = 'Advertiser'
                line_item_row["Io Id"] = data["Io Id"]  # Ensure Io Id is added to the row
                line_item_row["Line Item Id"] = line_item_id
                line_item_row["Frequency Enabled"] = Frequency_Enabled
                line_item_row["Frequency Exposures"] = ''
                line_item_row["Frequency Period"] = ''
                line_item_row["Frequency Amount"] = ''
                line_item_row["TrueView View Frequency Enabled"] = True_View_Frequency_Enabled
                line_item_row["TrueView View Frequency Exposures"] = max_views
                line_item_row["TrueView View Frequency Period"] = time_unit
                line_item_row["TrueView Video Ad Formats"] = trueview_video_ad_formats
                line_item_row["TrueView Bid Strategy Type"] = trueview_bid_strategy_type
                line_item_row["Inventory Mode"] = line_item.get("Inventory Mode", '')
                if category_exclusions_value:
                    line_item_row["TrueView Category Exclusions Targeting"] = category_exclusions_value

                exclude_targeting_data = "; ".join(
                    [entry["targetingOptionId"].rstrip(";") for entry in exclude_targeting]
                )
                include_targeting_data = "; ".join(
                    [entry["targetingOptionId"].rstrip(";") for entry in include_targeting]
                )

                line_item_row[
                    "Geography Targeting - Exclude"] = exclude_targeting_data + ";" if exclude_targeting_data else ""

                line_item_row[
                    "Geography Targeting - Include"] = include_targeting_data + ";" if include_targeting_data else ""

                daypart_targeting = self.process_daypart_targeting(
                    line_item,
                    data,
                    self._get_weekday_number,
                    self._get_day_of_week,
                    self.convert_daypart
                )
                line_item_row["Daypart Targeting"] = daypart_targeting

                line_item_writer.writerow(line_item_row)
            except KeyError as e:
                current_app.logger.warning(f"KeyError while processing line item: {str(e)}")
            except Exception as e:
                exc_type, exc_obj, exc_tb = sys.exc_info()
                fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
                return jsonify({'error': str(e), 'error location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"})

            # Process ad groups
            for ad_group in line_item.get('adGroups', []):
                try:
                    if not ad_group.get("Ad Group Id"):
                        ad_group_id = f"ext{ad_group_counter}"
                        ad_group_counter += 1
                    else:
                        ad_group_id = ad_group.get("Ad Group Id")
                    ad_group_row = {header: ad_group.get(header, '') for header in ad_group_headers}
                    ad_group_row["Line Item Id"] = line_item_id
                    ad_group_row["Ad Group Id"] = ad_group_id

                    ad_group_writer.writerow(ad_group_row)
                except KeyError as e:
                    current_app.logger.warning(f"KeyError while processing ad group: {str(e)}")
                except Exception as e:
                    exc_type, exc_obj, exc_tb = sys.exc_info()
                    fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
                    return jsonify({'error': str(e), 'error location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"})
                # Process ads
                for ad in ad_group.get('adGroupAds', []):
                    try:
                        ad_row = {header: ad_group_row.get(header, '') for header in ad_headers}

                        ad_row.update({header: ad.get(header, '') for header in ad_headers})
                        ad_row["Ad Group Id"] = ad_group_id

                        ad_writer.writerow(ad_row)
                    except KeyError as e:
                        current_app.logger.warning(f"KeyError while processing ad: {str(e)}")
                    except Exception as e:
                        exc_type, exc_obj, exc_tb = sys.exc_info()
                        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
                        return jsonify({'error': str(e), 'error location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"})

        # Convert StringIO to DataFrames
        line_items_csv.seek(0)
        ad_groups_csv.seek(0)
        ads_csv.seek(0)
        line_item_df = pd.read_csv(line_items_csv)
        ad_group_df = pd.read_csv(ad_groups_csv)
        ad_group_ad_df = pd.read_csv(ads_csv)

        zip_buffer = BytesIO()
        with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
            if not line_item_df.empty:
                zf.writestr('line_item.csv', line_item_df.to_csv(index=False))
            if not ad_group_df.empty:
                zf.writestr('ad_group.csv', ad_group_df.to_csv(index=False))
            if not ad_group_ad_df.empty:
                zf.writestr('ad.csv', ad_group_ad_df.to_csv(index=False))

            # zf.writestr('SDF-LineItems.csv', line_items_csv.getvalue())
            # zf.writestr('SDF-AdGroups.csv', ad_groups_csv.getvalue())
            # zf.writestr('SDF-AdGroupAds.csv', ads_csv.getvalue())

        zip_buffer.seek(0)
        return zip_buffer

    def download_io_sdf_and_modify_csv(self, request_data):
        """

        Args:
            request_data: fetch the advertiser id and io id

        Returns: io csv file will be downloaded

        """
        try:
            advertiser_id = request_data.get("advertiser Id")
            insertion_order_id = request_data.get(
                "Io Id")

            if not advertiser_id or not insertion_order_id:
                return jsonify({"error": "Missing advertiser Id or insertion Order Id in request data"}), 400

            request_body = {
                "advertiserId": advertiser_id,
                "idFilter": {
                    "insertionOrderIds": [insertion_order_id]
                }
            }

            request = self.service.sdfdownloadtasks().create(body=request_body)
            response = request.execute()

            operation_name = response.get("name", "")

            done = False
            while not done:
                request = self.service.sdfdownloadtasks().operations().get(name=operation_name)
                response = request.execute()
                done = response.get("done", "")
            resource_name = response.get("response").get("resourceName")
            download_request = self.service.media().download_media(resourceName=resource_name)
            out_stream = io.BytesIO()
            downloader = MediaIoBaseDownload(out_stream, download_request)

            done = False
            while not done:
                status, done = downloader.next_chunk()
                if status:
                    logger.info(f"Download progress: {int(status.progress() * 100)}%")

            out_stream.seek(0)  # Go to the start of the stream for reading

            with zipfile.ZipFile(out_stream) as zf:
                csv_filename = zf.namelist()[0]
                with zf.open(csv_filename) as csv_file:
                    csv_data = io.StringIO(csv_file.read().decode('utf-8'))
                    modified_csv = self.modify_io_csv_with_targeting(csv_data, request_data)

                    # Save the modified CSV to in-memory ZIP
                    zip_buffer = BytesIO()
                    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
                        zf.writestr('SDF-io-targeting.csv', modified_csv)

                    zip_buffer.seek(0)  # Go to the start of the buffer
                    return zip_buffer

        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            return jsonify({'error': str(e), 'error_location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"}), 500

    def modify_io_csv_with_targeting(self, csv_data, request_data):
        # Parse the CSV data
        reader = csv.DictReader(csv_data)
        output_csv_data = StringIO()
        writer = csv.DictWriter(output_csv_data, fieldnames=reader.fieldnames)
        writer.writeheader()

        # Extracting insertion_order_targeting data from request_data
        insertion_order_targeting = request_data.get("insertion_order_targeting", [])
        if insertion_order_targeting:
            # Assuming only one targeting block, adjust if necessary
            io_targeting_data = insertion_order_targeting[0]

            for row in reader:
                row = dict(row)
                self.update_targeting_fields(row, io_targeting_data)
                self.handle_daypart_and_time_zone(row, io_targeting_data)
                self.handle_geography_targeting(row, io_targeting_data)
                self.handle_app_targeting(row, io_targeting_data)
                writer.writerow(row)
        return output_csv_data.getvalue()

    def update_targeting_fields(self, row, io_targeting_data):
        """Updates the row with the targeting fields."""
        targeting_fields = [
            "Affinity & In Market Targeting - Exclude",
            "Affinity & In Market Targeting - Include",
            "Brand Safety Sensitivity Setting",
            "Brand Safety Custom Settings",
            "Category Targeting - Exclude",
            "Category Targeting - Include",
            "Channel Targeting - Exclude",
            "Channel Targeting - Include",
            "Demographic Targeting Gender",
            "Demographic Targeting Age",
            "Demographic Targeting Parental Status",
            "Demographic Targeting Household Income",
            "Device Targeting - Exclude",
            "Device Targeting - Include",
            "Digital Content Labels - Exclude",
            "Environment Targeting",
            "Keyword List Targeting - Exclude",
            "Keyword Targeting - Exclude",
            "Keyword Targeting - Include",
            "Language Targeting - Exclude",
            "Language Targeting - Include",
            "Site Targeting - Exclude",
            "Site Targeting - Include",
            "Viewability Targeting Active View"
        ]
        for field in targeting_fields:
            if field in row:
                row[field] = io_targeting_data.get(field, "")

    def handle_daypart_and_time_zone(self, row, io_targeting_data):
        daypart_targeting = []
        time_zone_targeting = []
        time_zone_appended = False

        for daypart in io_targeting_data.get("dayAndTimeDetails", []):
            daypart_ids = self.convert_daypart(daypart)
            daypart_targeting.extend(daypart_ids)
            if not time_zone_appended:
                time_zone = daypart.get("timeZoneResolution", "")
                if time_zone:
                    time_zone_targeting.append(time_zone)
                    time_zone_appended = True
        row['Daypart Targeting'] = '; '.join(map(str, daypart_targeting)) + ";" if daypart_targeting else ""
        row['Daypart Targeting Time Zone'] = ';'.join(time_zone_targeting) if time_zone_targeting else ""

    def handle_geography_targeting(self, row, io_targeting_data):
        """Handles geography targeting logic."""
        exclude_targeting = io_targeting_data.get("Geography Targeting - Exclude", [])
        include_targeting = io_targeting_data.get("Geography Targeting - Include", [])

        row["Geography Targeting - Exclude"] = self.format_geography_targeting(exclude_targeting)
        row["Geography Targeting - Include"] = self.format_geography_targeting(include_targeting)

    def handle_app_targeting(self, row, io_targeting_data):
        """Handles app targeting logic."""
        exclude_app = io_targeting_data.get("App Targeting - Exclude", "")
        include_app = io_targeting_data.get("App Targeting - Include", "")

        if "App Targeting - Exclude" in row:
            row["App Targeting - Exclude"] = self.format_app_targeting(exclude_app)

        if "App Targeting - Include" in row:
            row["App Targeting - Include"] = self.format_app_targeting(include_app)

    def format_geography_targeting(self, targeting_list):
        """Formats geography targeting data into a semicolon-separated string."""
        return "; ".join(
            [entry["targetingOptionId"].rstrip(";") for entry in targeting_list]
        ) + ";" if targeting_list else ""

    def format_app_targeting(self, app_list):
        """Formats app targeting data into a semicolon-separated string with 'APP:' prefix."""
        return "; ".join(
            [f"APP:{app.strip()}" for app in app_list.split(";") if app.strip()]
        ) + ";" if app_list else ""

    def process_daypart_targeting(self, line_item, data, _get_weekday_number,
                                  _get_day_of_week, convert_daypart):
        try:
            advertiser_time_zone_str = data.get("TimeZone")
            advertiser_tz = ZoneInfo(advertiser_time_zone_str)
            day_and_time_details = line_item.get("dayAndTimeDetails", [])
            daypart_ids = []

            for day_time in day_and_time_details:
                time_zone_resolution = day_time.get("timeZoneResolution", "Advertiser")
                if time_zone_resolution == "Advertiser":
                    source_time_zone = advertiser_tz
                else:
                    try:
                        source_time_zone = ZoneInfo(time_zone_resolution)
                    except Exception as e:
                        current_app.logger.warning(
                            f"Invalid timezone {time_zone_resolution}, falling back to advertiser timezone")
                        source_time_zone = advertiser_tz

                day_of_week = day_time.get("dayOfWeek", "")
                start_hour = day_time.get("startHour", 0)
                end_hour = day_time.get("endHour", 0)

                start_hour = max(0, min(23, start_hour))
                end_hour = max(0, min(24, end_hour))

                if time_zone_resolution == "Advertiser":
                    converted_day_time = {
                        "dayOfWeek": day_of_week.upper(),
                        "startHour": start_hour,
                        "endHour": end_hour,
                        "timeZone": advertiser_time_zone_str
                    }
                else:
                    now = datetime.now(source_time_zone)
                    days_ahead = (_get_weekday_number(day_of_week) - now.weekday() + 7) % 7
                    if days_ahead == 0 and now.hour >= end_hour:
                        days_ahead = 7

                    target_date = (now + timedelta(days=days_ahead)).date()
                    start_dt = datetime.combine(target_date, time(start_hour, 0, 0), source_time_zone)
                    if end_hour == 24:
                        next_date = target_date + timedelta(days=1)
                        end_dt = datetime.combine(next_date, time(0, 0, 0), source_time_zone)
                    else:
                        end_dt = datetime.combine(target_date, time(end_hour, 0, 0), source_time_zone)

                    start_dt = start_dt.astimezone(advertiser_tz)
                    end_dt = end_dt.astimezone(advertiser_tz)

                    if start_dt.weekday() != (now + timedelta(days=days_ahead)).weekday():
                        day_of_week = _get_day_of_week(start_dt.weekday())

                    converted_day_time = {
                        "dayOfWeek": day_of_week.upper(),
                        "startHour": start_dt.hour,
                        "endHour": end_dt.hour if end_dt.hour > 0 else 24,
                        "timeZone": advertiser_time_zone_str
                    }

                daypart_id = convert_daypart(converted_day_time)
                daypart_ids.append(daypart_id)
            daypart_ids = [daypart_id for part in daypart_ids for daypart_id in
                           (part if isinstance(part, list) else [part])]

            if daypart_ids:
                daypart_ids_str = "; ".join(map(str, daypart_ids)) + ";"
            else:
                daypart_ids_str = ""

            return daypart_ids_str

        except Exception as e:
            current_app.logger.error(f"Error processing daypart targeting: {str(e)}")
            raise

    def convert_daypart(self, daypart_info):
        try:
            base_dayparting_id = 300000
            days_mapping = {
                "MONDAY": 0,
                "TUESDAY": 1,
                "WEDNESDAY": 2,
                "THURSDAY": 3,
                "FRIDAY": 4,
                "SATURDAY": 5,
                "SUNDAY": 6
            }

            day_of_week = daypart_info.get("dayOfWeek", "").upper()
            start_hour = daypart_info.get("startHour", 0)
            end_hour = daypart_info.get("endHour", 1)
            start = start_hour * 4

            if end_hour == 24:
                end = 96
            else:
                end = end_hour * 4

            if not (0 <= start <= 95):
                raise ValueError(f"Start hour must be between 0 and 23, got {start_hour}")
            if not (1 <= end <= 96):
                raise ValueError(f"End hour must be between 1 and 24, got {end_hour}")

            days_since_monday = days_mapping.get(day_of_week, 0)

            if start < end:
                daypart_id = base_dayparting_id + (days_since_monday * 10000) + (start * 100) + end
                return [daypart_id]
            else:
                daypart_id1 = base_dayparting_id + (days_since_monday * 10000) + (start * 100) + 96
                next_day = (days_since_monday + 1) % 7
                daypart_id2 = base_dayparting_id + (next_day * 10000) + (0 * 100) + end
                return [daypart_id1, daypart_id2]

        except Exception as e:
            current_app.logger.error(f"Error converting daypart: {str(e)}")
            raise

    def _get_weekday_number(self, day_name):
        days = {
            "MONDAY": 0,
            "TUESDAY": 1,
            "WEDNESDAY": 2,
            "THURSDAY": 3,
            "FRIDAY": 4,
            "SATURDAY": 5,
            "SUNDAY": 6
        }
        return days.get(day_name.upper(), 0)

    def _get_day_of_week(self, weekday_number):
        days = [
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
            "SATURDAY",
            "SUNDAY"
        ]
        return days[weekday_number % 7]


class YouTube:
    def __init__(self):
        onboard_service = OnboardService()
        self.api_key = onboard_service.get_secret(os.environ.get("youtube_api_key_name"))
        if not self.api_key:
            raise ValueError("API key is missing. Provide an API key or set it as an environment variable.")
        YouTube_api_version = os.environ.get("YouTube_api_version", "v3")
        self.base_url = f"https://www.googleapis.com/youtube/{YouTube_api_version}/channels"
        self.api_url = f"https://www.googleapis.com/youtube/{YouTube_api_version}/videos"

    async def fetch_valid_channels_batch(self, session, batch):
        params = {
            'part': 'id',
            'id': ','.join(batch),
            'key': self.api_key
        }
        try:
            async with session.get(self.base_url, params=params) as response:
                response.raise_for_status()
                data = await response.json()
                return [item['id'] for item in data.get('items', [])]
        except aiohttp.ClientError as e:
            current_app.logger.error(f"Error calling YouTube API: {e}")
            return []

    async def fetch_all_valid_channels(self, channel_batches):
        async with aiohttp.ClientSession() as session:
            tasks = [
                self.fetch_valid_channels_batch(session, batch)
                for batch in channel_batches
            ]
            results = await asyncio.gather(*tasks)
            return [channel_id for result in results for channel_id in result]

    async def get_channel_id_from_handle(self, session, handle):
        name = handle.lstrip("@")
        params = {
            "part": "id",
            "forHandle": name,
            "key": self.api_key
        }
        async with session.get(self.base_url, params=params) as resp:
            resp.raise_for_status()
            data = await resp.json()
            items = data.get("items", [])
            return items[0]["id"] if items else None

    async def fetch_valid_videos_batch(self, session, batch):
        params = {
            'part': 'contentDetails',
            'id': ','.join(batch),
            'key': self.api_key
        }
        try:
            async with session.get(self.api_url, params=params) as response:
                response.raise_for_status()
                data = await response.json()
                return [item['id'] for item in data.get('items', [])]
        except aiohttp.ClientError as e:
            current_app.logger.error(f"Error calling YouTube API: {e}")
            return []

    async def fetch_all_valid_videos(self, video_batches):
        async with aiohttp.ClientSession() as session:
            tasks = [
                self.fetch_valid_videos_batch(session, batch)
                for batch in video_batches
            ]
            results = await asyncio.gather(*tasks)
            return [video_id for result in results for video_id in result]


class Advertiser:
    def __init__(self, user_email):
        self.user_email = user_email
        self.onboard = Onboard(user_email=self.user_email)
        self.service = self.onboard.get_service()

    def fetch_advertiser_targeting(self, advertiser_id):
        channel_data = {
            "Channel Targeting - Exclude": "",
        }
        next_page_token = None

        while True:
            request = self.service.advertisers().targetingTypes().assignedTargetingOptions().list(
                targetingType='TARGETING_TYPE_CHANNEL',
                advertiserId=str(advertiser_id),
                pageSize=200,
                pageToken=next_page_token
            )
            try:
                response = request.execute()
                targeting_options = response.get("assignedTargetingOptions", [])
                if not isinstance(targeting_options, (list, tuple)):
                    raise ValueError(f"Expected assignedTargetingOptions to be a list, got {type(targeting_options)}")
                for targeting_option in targeting_options:
                    channel_details = targeting_option.get("channelDetails", {})

                    if not isinstance(channel_details, dict):
                        raise ValueError(
                            f"Expected channelDetails to be a dict, got {type(channel_details)}: {channel_details}"
                        )
                    channel_id = channel_details.get("channelId", "")
                    if not isinstance(channel_id, (str, int)):
                        raise ValueError(
                            f"Expected channelId to be a string or int, got {type(channel_id)}: {channel_id}")
                    channel_id = str(channel_id)
                    is_negative = channel_details.get("negative", False)
                    if is_negative:
                        channel_data["Channel Targeting - Exclude"] += f"{channel_id};"
                next_page_token = response.get("nextPageToken")
                if not next_page_token:
                    break

            except Exception as e:
                raise ValueError(f"Error during API request: {e}")

        return channel_data


class Placement:
    def __init__(self, user_email):
        self.user_email = user_email
        self.onboard = Onboard(user_email=self.user_email)
        self.service = self.onboard.get_service()

    def fetch_lineItem_IDs(self, advertiser_id, insertion_order_id):
        line_item_ids_list = []
        next_page_token = None
        try:
            while True:
                filter_string = f'insertionOrderId="{insertion_order_id}"' if insertion_order_id else None
                request = self.service.advertisers().lineItems().list(
                    advertiserId=str(advertiser_id),
                    filter=filter_string,
                    pageSize=200,
                    pageToken=next_page_token or None,
                )
                response = request.execute()

                li_types = {
                    'LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_ACTION',
                    'LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_NON_SKIPPABLE',
                    'LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_REACH',
                    'LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_SIMPLE',
                    'LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_VIEW',
                    'LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_TARGET_FREQUENCY',
                    'LINE_ITEM_TYPE_YOUTUBE_AND_PARTNERS_VIDEO_SEQUENCE',
                }

                for li in response.get("lineItems", []):
                    if li.get('lineItemType') in li_types:
                        line_item_ids_list.append({
                            "lineItemId": li.get('lineItemId'),
                            "lineItemName": li.get('displayName')
                        })

                next_page_token = response.get("nextPageToken")
                if not next_page_token:
                    break

            return line_item_ids_list
        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            error_message = f"{exc_type}, {fname}, {exc_tb.tb_lineno}"
            current_app.logger.critical(f"Error: {str(e)}, Location: {error_message}")
            return []

    def fetch_adgroup_list(self, advertiser_id, line_items):
        id_to_name = {li['lineItemId']: li['lineItemName'] for li in line_items}
        adgroup_list = []
        adgroup_ids_list = []
        try:
            max_filter_length = 500
            batch = []
            current_length = 0

            for li in line_items:
                lid = li['lineItemId']
                clause = f'lineItemId="{lid}" OR '
                if current_length + len(clause) > max_filter_length:
                    self._fetch_adgroups_for_batch(self.service, advertiser_id, batch, adgroup_list, adgroup_ids_list)
                    batch = []
                    current_length = 0
                batch.append(lid)
                current_length += len(clause)
            if batch:
                self._fetch_adgroups_for_batch(self.service, advertiser_id, batch, adgroup_list, adgroup_ids_list)

            adgroups_by_li = {}
            for ag in adgroup_list:
                adgroups_by_li.setdefault(ag['lineItemId'], []).append(ag)
            output = []
            for li in line_items:
                lid = li['lineItemId']
                lname = id_to_name.get(lid, "")
                ags = adgroups_by_li.get(lid) or [{"displayName": "", "adGroupId": ""}]
                for ag in ags:
                    output.append({
                        "displayName": ag.get("displayName", ""),
                        "adGroupId": ag.get("adGroupId", ""),
                        "lineItemId": lid,
                        "lineItemName": lname
                    })

            return output
        except Exception as e:
            exc_type, exc_obj, exc_tb = sys.exc_info()
            fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
            error_message = f"{exc_type}, {fname}, {exc_tb.tb_lineno}"
            current_app.logger.critical(f"Error: {str(e)}, Location: {error_message}")
            return []

    def _fetch_adgroups_for_batch(self, service, advertiser_id, batch, adgroup_list, adgroup_ids_list):
        try:
            filter_query = " OR ".join([f"lineItemId={id}" for id in batch])
            request = service.advertisers().adGroups().list(
                advertiserId=str(advertiser_id),
                pageSize=200,
                filter=filter_query
            )
            response = request.execute()
            adgroups = response.get('adGroups', [])
            if not adgroups:
                current_app.logger.info(f"No ad groups found for filter: {filter_query}")
            else:
                adgroup_list.extend(adgroups)
                adgroup_ids_list.extend([adgroup['adGroupId'] for adgroup in adgroups])

            nextPageToken = response.get('nextPageToken', "")

            while nextPageToken:
                try:
                    request = service.advertisers().adGroups().list(
                        advertiserId=str(advertiser_id),
                        pageSize=200,
                        filter=filter_query,
                        pageToken=nextPageToken
                    )
                    response = request.execute()

                    adgroups = response.get('adGroups', [])
                    if not adgroups:
                        current_app.logger.debug(f"No additional ad groups found for filter: {filter_query}")
                    else:
                        adgroup_list.extend(adgroups)
                        adgroup_ids_list.extend([adgroup['adGroupId'] for adgroup in adgroups])

                    nextPageToken = response.get('nextPageToken', "")
                except Exception as e:
                    current_app.logger.error(f"Error while handling pagination: {str(e)}")

        except Exception as e:
            current_app.logger.error(f"Error in fetching ad groups for batch: {str(e)}")

    def download_sdf_and_modify_csv(self, advertiser_id, request_data):
        try:
            data = request_data.get('data', [])
            ad_group_ids = []
            for item in data:
                if "adGroupIds" in item:
                    ad_group_ids.append(item["adGroupIds"])

            if not ad_group_ids:
                raise Exception("No valid adGroupIds found in the request")

            request_body = {
                "advertiserId": advertiser_id,
                "idFilter": {
                    "adGroupIds": ad_group_ids
                },
                "version": "SDF_VERSION_9"
            }

            request = self.service.sdfdownloadtasks().create(body=request_body)
            response = request.execute()

            operation_name = response.get("name")
            if not operation_name:
                raise Exception("Failed to initiate SDF download task. Operation name missing in response.")

            start_time = time_module.time()
            max_duration_seconds = 6 * 60
            wait_interval = 2
            resource_name = None

            while time_module.time() - start_time < max_duration_seconds:
                poll_request = self.service.sdfdownloadtasks().operations().get(name=operation_name)
                operation = poll_request.execute()

                if operation.get("done", False):
                    if "error" in operation:
                        error = operation["error"]
                        error_message = f"SDF download task failed: Code {error.get('code')}, Message: {error.get('message')}"
                        raise Exception(error_message)

                    if "response" in operation:
                        resource_name = operation["response"].get("resourceName")
                        if resource_name:
                            logger.info(f"Resource Name: {resource_name}")
                            break
                        else:
                            raise Exception("Resource name missing in completed operation response.")
                    else:
                        raise Exception("Operation marked as done but neither error nor response present.")

                current_app.logger.debug(f"SDF download not complete, waiting for {wait_interval:.1f} seconds...")
                time_module.sleep(wait_interval)
                wait_interval = min(wait_interval * 2, 20)

            if not resource_name:
                raise Exception(f"SDF download task timed out after {max_duration_seconds / 60:.0f} minutes.")

            download_request = self.service.media().download_media(resourceName=resource_name)
            out_stream = io.BytesIO()
            downloader = MediaIoBaseDownload(out_stream, download_request)

            done = False
            while not done:
                status, done = downloader.next_chunk()
                current_app.logger.debug(f"Download progress: {int(status.progress() * 100)}%")

            out_stream.seek(0)
            with zipfile.ZipFile(out_stream) as zf:
                csv_files = zf.namelist()
                if not csv_files:
                    raise Exception("No files found in the downloaded ZIP.")

                csv_filename = csv_files[0]
                with zf.open(csv_filename) as csv_file:
                    csv_data = io.StringIO(csv_file.read().decode('utf-8'))
                    return self.modify_csv_new(csv_data, request_data.get('data', []), advertiser_id)

        except Exception as e:
            error_msg = f"Error during SDF processing: {str(e)}"
            current_app.logger.error(error_msg)
            raise Exception(error_msg)

    def modify_csv_new(self, csv_data, input_data, advertiser_id):
        try:
            payload_ids = [item['adGroupIds'] for item in input_data if 'adGroupIds' in item]
            if not payload_ids:
                raise ValueError("No 'adGroupIds' in payload.")

            full_df = self.parse_csv_data(csv_data)
            df = full_df[full_df['Ad Group Id'].isin(payload_ids)].copy()
            missing = set(payload_ids) - set(df['Ad Group Id'].unique())
            if missing:
                raise ValueError(f"Missing AdGroup IDs in cached CSV: {missing}")

            full_channel_map = self.build_targeting_map(df, input_data, "channel")
            full_video_map = self.build_targeting_map(df, input_data, "video")

            channel_map = {
                ag: data for ag, data in full_channel_map.items()
                if data.get("count", 0) > 0 or data.get("duplicate_targets")
            }

            video_map = {
                ag: data for ag, data in full_video_map.items()
                if data.get("count", 0) > 0 or data.get("duplicate_targets")
            }
            combined_sdf = {}

            if channel_map:
                for ag, data in channel_map.items():
                    per_zero = (data.get("old_data_count", 0) == 0)
                    data["sdf_data"] = self.generate_sdf_batches(data, per_zero, "channel")

                ch_files = self.apply_sdf_batches(df, channel_map, "channel")
                for key, sdf_df in ch_files.items():
                    sdf_df = sdf_df[sdf_df["Ad Group Id"].isin(channel_map.keys())]
                    if not sdf_df.empty:
                        combined_sdf[f"channel_{key}"] = sdf_df
                    else:
                        current_app.logger.debug(f"Skipping empty channel_{key}")
            else:
                current_app.logger.debug("[DEBUG] Skipping channel stage (no new channels)")

            if video_map:
                if combined_sdf:
                    carry = self.extract_carryover_channels(channel_map)
                    self.seed_video_targeting_with_carryover(video_map, carry)

                for ag, data in video_map.items():
                    per_zero = (data.get("old_data_count", 0) == 0)
                    data["sdf_data"] = self.generate_sdf_batches(data, per_zero, "video")

                vid_files = self.apply_sdf_batches(df, video_map, "video")
                for key, sdf_df in vid_files.items():
                    sdf_df = sdf_df[sdf_df["Ad Group Id"].isin(video_map.keys())]
                    if not sdf_df.empty:
                        combined_sdf[f"video_{key}"] = sdf_df
                    else:
                        current_app.logger.debug(f"Skipping empty video_{key}")
            else:
                current_app.logger.debug("[DEBUG] Skipping video stage (no new videos)")

            if not combined_sdf:
                raise Exception("No targeting data found to process")

            return self.create_sdf_zip(combined_sdf, advertiser_id)

        except Exception as e:
            current_app.logger.error(f"Error during SDF processing: {e}")
            raise

    def parse_csv_data(self, csv_data):
        csv_data.seek(0)
        df = pd.read_csv(csv_data)
        df["Placement Targeting - YouTube Channels - Include"] = df[
            "Placement Targeting - YouTube Channels - Include"].fillna('').astype(str).replace("nan", "")
        df["Placement Targeting - YouTube Videos - Include"] = df[
            "Placement Targeting - YouTube Videos - Include"].fillna('').astype(str).replace("nan", "")

        required_columns = [
            "Ad Group Id",
            "Placement Targeting - YouTube Channels - Include",
            "Placement Targeting - YouTube Videos - Include"
        ]
        missing_columns = [col for col in required_columns if col not in df.columns]
        if missing_columns:
            raise Exception(f"Missing required columns in SDF: {missing_columns}")

        return df

    def build_targeting_map(self, df, input_data, targeting_type):
        targeting_map = {}

        if targeting_type == "channel":
            target_field = "Placement Targeting - YouTube Channels - Include"
        else:  # video
            target_field = "Placement Targeting - YouTube Videos - Include"

        for item in input_data:
            if "adGroupIds" in item and target_field in item:
                ad_group_id = item["adGroupIds"]
                targeting_map[ad_group_id] = {
                    "include": item[target_field],
                    "count": len(item[target_field]),
                    "sdf_data": {}
                }

        for ad_group_id in targeting_map.keys():
            mask = df["Ad Group Id"] == ad_group_id
            existing_targets = (
                df.loc[mask, target_field].iloc[0] if any(mask) else ""
            )
            old_targets = (
                [ch.strip() for ch in existing_targets.split(";") if
                 ch.strip()] if existing_targets and existing_targets != "nan" else []
            )
            new_targets = targeting_map[ad_group_id]["include"]
            duplicates = list(set(old_targets).intersection(set(new_targets)))
            targeting_map[ad_group_id]["duplicate_targets"] = duplicates

            updated_old_targets = [ch for ch in old_targets if ch not in duplicates]
            targeting_map[ad_group_id]["old_targets"] = updated_old_targets
            targeting_map[ad_group_id]["old_data_count"] = len(updated_old_targets)

            updated_new_targets = [ch for ch in new_targets if ch not in duplicates]
            targeting_map[ad_group_id]["include"] = updated_new_targets
            targeting_map[ad_group_id]["count"] = len(updated_new_targets)

        return targeting_map

    def extract_carryover_channels(self, channel_targeting_map):
        carryover_channels = {}

        for ad_group_id, data in channel_targeting_map.items():
            sdf_data = data["sdf_data"]
            if sdf_data:
                last_batch_key = max(sdf_data.keys(), key=lambda x: int(x.replace("sdf", "")))
                carryover_channels[ad_group_id] = sdf_data[last_batch_key]
            else:
                carryover_channels[ad_group_id] = []

        return carryover_channels

    def seed_video_targeting_with_carryover(self, video_targeting_map, carryover_channels):
        for ad_group_id in video_targeting_map.keys():
            if ad_group_id in carryover_channels:
                video_targeting_map[ad_group_id]["carryover_channels"] = carryover_channels[ad_group_id]
            else:
                video_targeting_map[ad_group_id]["carryover_channels"] = []

    def generate_sdf_batches(self, data, all_zero_old_count, targeting_type):
        old_count = data["old_data_count"]
        duplicate_count = len(data.get("duplicate_targets", []))
        new_targets = data["include"]
        new_total = data["count"]
        old_targets = data["old_targets"]

        base_threshold = 9000 if all_zero_old_count else 7000
        additional_batch_size = 9000

        base_api_url = current_app.config.get('CAMPAIGN_API_URL') or request.host_url.rstrip('/')
        if 'campaign' not in base_api_url:
            if targeting_type == "channel":
                validate_endpoint = f"{base_api_url}/api/campaign/validate-youtube-ids"
            else:
                validate_endpoint = f"{base_api_url}/api/campaign/validate-youtube-ids"
        else:
            if targeting_type == "channel":
                validate_endpoint = f"{base_api_url}/validate-youtube-ids"
            else:
                validate_endpoint = f"{base_api_url}/validate-youtube-ids"

        batches = []

        if all_zero_old_count:
            cumulative_new = []
            new_offset = 0

            take = min(base_threshold, new_total)
            cumulative_new.extend(new_targets[new_offset:new_offset + take])
            new_offset += take
            new_total -= take
            batches.append(cumulative_new.copy())

            while new_total > 0:
                take = min(additional_batch_size, new_total)
                cumulative_new.extend(new_targets[new_offset:new_offset + take])
                new_offset += take
                new_total -= take
                batches.append(cumulative_new.copy())

        elif old_count <= base_threshold:
            new_offset = 0
            cumulative = []
            gap = base_threshold - old_count
            if gap > 0 and new_total >= 0:
                take = min(gap, new_total)
                cumulative.extend(new_targets[new_offset:new_offset + take])
                new_offset += take
                new_total -= take
                batches.append(cumulative.copy())
            elif gap == 0:
                batches.append([])

            while new_total > 0:
                take = min(additional_batch_size, new_total)
                cumulative.extend(new_targets[new_offset:new_offset + take])
                new_offset += take
                new_total -= take
                batches.append(cumulative.copy())

        else:
            first_slice = old_targets
            id_type = "channel" if targeting_type == "channel" else "video"
            all_valid_ids_from_slice = []
            validation_batch_size = 4000
            for i in range(0, len(first_slice), validation_batch_size):
                batch_to_validate = first_slice[i:i + validation_batch_size]
                try:
                    resp = requests.post(
                        validate_endpoint,
                        json={"id_type": id_type, "ids": batch_to_validate},
                        timeout=60
                    )
                    resp.raise_for_status()
                    body = resp.json()
                    if targeting_type == "channel":
                        valid_in_batch = body.get("channel", {}).get("valid_ids", [])
                    else:
                        valid_in_batch = body.get("video", {}).get("valid_ids", [])

                    all_valid_ids_from_slice.extend(valid_in_batch)

                except requests.RequestException as e:
                    current_app.logger.warning(
                        f"Could not validate a batch of {len(batch_to_validate)} IDs due to a network error: {e}. "
                        f"Assuming all IDs in this batch are valid to proceed."
                    )
                    all_valid_ids_from_slice.extend(batch_to_validate)

            valid_list = all_valid_ids_from_slice
            valid0 = [cid for cid in first_slice if cid in valid_list]
            num_live_targets = len(first_slice)
            desired_batch_size = num_live_targets - base_threshold
            removal0 = len(valid0) - base_threshold
            actual_batch_size = max(desired_batch_size, removal0)
            batch1 = valid0[0:actual_batch_size]
            batches.append(batch1)
            prev_batch = batch1
            while len(prev_batch) > base_threshold:
                excess = len(prev_batch) - base_threshold
                next_slice = prev_batch[base_threshold: base_threshold + excess]
                batches.append(next_slice)
                prev_batch = next_slice

            current_old = len(prev_batch)
            new_offset = 0
            cumulative_new = []
            if new_total >= 0:
                take = min(base_threshold - current_old, new_total)
                cumulative_new.extend(new_targets[new_offset:new_offset + take])
                new_offset += take
                new_total -= take
                batches.append(cumulative_new.copy())

            while new_total > 0:
                take = min(additional_batch_size, new_total)
                cumulative_new.extend(new_targets[new_offset:new_offset + take])
                new_offset += take
                new_total -= take
                batches.append(cumulative_new.copy())
        if duplicate_count:
            for batch in batches:
                batch.extend(data["duplicate_targets"])

        sdf_map = {f"sdf{i + 1}": batch for i, batch in enumerate(batches)}
        return sdf_map

    def apply_sdf_batches(self, df, targeting_map, targeting_type):
        channel_field = "Placement Targeting - YouTube Channels - Include"
        video_field = "Placement Targeting - YouTube Videos - Include"

        # all_counts = [len(d.get("sdf_data", {})) for d in targeting_map.values()]

        max_batches = max(len(d.get("sdf_data", {})) for d in targeting_map.values())
        sdf_files = {f"sdf{i + 1}": df.copy() for i in range(max_batches)}

        for ad_group_id, data in targeting_map.items():
            carry = data.get("carryover_channels", [])
            for i in range(max_batches):
                sdf_name = f"sdf{i + 1}"
                mask = sdf_files[sdf_name]["Ad Group Id"] == ad_group_id
                if sdf_name in data.get("sdf_data", {}):
                    batch_ids = data["sdf_data"][sdf_name]

                    if targeting_type == "video":
                        if batch_ids:
                            sdf_files[sdf_name].loc[mask, video_field] = "; ".join(batch_ids) + ";"
                        else:
                            sdf_files[sdf_name].loc[mask, video_field] = ""
                        if carry:
                            sdf_files[sdf_name].loc[mask, channel_field] = "; ".join(carry) + ";"
                    else:
                        if batch_ids:
                            sdf_files[sdf_name].loc[mask, channel_field] = "; ".join(batch_ids) + ";"
                        else:
                            sdf_files[sdf_name].loc[mask, channel_field] = ""

                    if targeting_type == "channel" and not batch_ids:
                        sdf_files[sdf_name] = sdf_files[sdf_name][~mask]

                    if targeting_type == "video" and not batch_ids and not carry:
                        sdf_files[sdf_name] = sdf_files[sdf_name][~mask]
                else:
                    sdf_files[sdf_name] = sdf_files[sdf_name][~mask]

        # for sdf_name, sdf_df in sdf_files.items():
        #     remaining_ag_ids = sdf_df['Ad Group Id'].unique().tolist() if not sdf_df.empty else []

        return sdf_files

    def combine_sdf_files(self, channel_sdf_files, video_sdf_files):
        combined_files = {}
        for key, df in channel_sdf_files.items():
            combined_files[f"channel_{key}"] = df

        for key, df in video_sdf_files.items():
            combined_files[f"video_{key}"] = df

        return combined_files

    def create_sdf_zip(self, sdf_files, advertiser_id):
        order = sorted(
            sdf_files.keys(),
            key=lambda k: (0 if k.startswith("channel_") else 1, k)
        )

        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
            for idx, key in enumerate(order, start=1):
                inner_name = f"modified_adgroup_sdf_{advertiser_id}_sdf{idx}.csv"
                zip_file.writestr(inner_name, sdf_files[key].to_csv(index=False))

        zip_buffer.seek(0)
        return zip_buffer

    def download_iosdf_and_modify_csv(self, advertiser_id, io_id, user_email=None):
        cache_key = global_cache.get_cache_key(advertiser_id, str(io_id), user_email)
        try:
            request_body = {
                "advertiserId": advertiser_id,
                "parentEntityFilter": {
                    "fileType": ["FILE_TYPE_AD_GROUP"],
                    "filterType": "FILTER_TYPE_INSERTION_ORDER_ID",
                    "filterIds": [io_id]
                }
            }
            request = self.service.sdfdownloadtasks().create(body=request_body)
            response = request.execute()

            operation_name = response.get("name")
            if not operation_name:
                raise Exception("Failed to initiate SDF download task. Operation name missing in response.")

            start_time = time_module.time()
            max_duration_seconds = 6 * 60
            wait_interval = 2
            resource_name = None

            while time_module.time() - start_time < max_duration_seconds:
                poll_request = self.service.sdfdownloadtasks().operations().get(name=operation_name)
                operation = poll_request.execute()

                if operation.get("done", False):
                    if "error" in operation:
                        error = operation["error"]
                        error_message = f"SDF download task failed: Code {error.get('code')}, Message: {error.get('message')}"
                        raise Exception(error_message)

                    if "response" in operation:
                        resource_name = operation["response"].get("resourceName")
                        if resource_name:
                            logger.info(f"Resource Name: {resource_name}")
                            break
                        else:
                            raise Exception("Resource name missing in completed operation response.")
                    else:
                        raise Exception("Operation marked as done but neither error nor response present.")

                time_module.sleep(wait_interval)
                wait_interval = min(wait_interval * 2, 20)

            if not resource_name:
                raise Exception(f"SDF download task timed out after {max_duration_seconds / 60:.0f} minutes.")
            download_request = self.service.media().download_media(resourceName=resource_name)
            out_stream = io.BytesIO()
            downloader = MediaIoBaseDownload(out_stream, download_request)

            done = False
            while not done:
                status, done = downloader.next_chunk()
                current_app.logger.debug(f"Download progress: {int(status.progress() * 100)}%")

            out_stream.seek(0)
            zip_data = out_stream.getvalue()

            cache_success = global_cache.cache_data(cache_key, zip_data)
            if cache_success:
                current_app.logger.info(f"Successfully cached SDF data for {cache_key}")
            with zipfile.ZipFile(out_stream) as zf:
                csv_files = zf.namelist()
                if not csv_files:
                    raise Exception("No files found in the downloaded ZIP.")

                csv_filename = csv_files[0]
                with zf.open(csv_filename) as csv_file:
                    csv_data = io.StringIO(csv_file.read().decode('utf-8'))
                    result_json = self.modify_csv_adgrp(csv_data, io_id)
                    return result_json

        except Exception as e:
            error_msg = f"Error during SDF processing: {str(e)}"
            current_app.logger.error(error_msg)
            raise Exception(error_msg)

    def modify_csv_adgrp(self, csv_data, io_id):
        try:
            csv_data.seek(0)
            df = pd.read_csv(csv_data)

            required_columns = [
                "Ad Group Id",
                "Placement Targeting - YouTube Channels - Exclude",
                "Placement Targeting - YouTube Channels - Include",
                "Placement Targeting - YouTube Videos - Exclude",
                "Placement Targeting - YouTube Videos - Include"
            ]

            for col in required_columns:
                if col not in df.columns:
                    raise Exception(f"Missing required column: {col}")

            ad_groups = []

            for ad_group_id, group_data in df.groupby("Ad Group Id"):
                exclude_channels = group_data["Placement Targeting - YouTube Channels - Exclude"].dropna().astype(
                    str).tolist()
                include_channels = group_data["Placement Targeting - YouTube Channels - Include"].dropna().astype(
                    str).tolist()
                exclude_videos = group_data["Placement Targeting - YouTube Videos - Exclude"].dropna().astype(
                    str).tolist()
                include_videos = group_data["Placement Targeting - YouTube Videos - Include"].dropna().astype(
                    str).tolist()

                exclude_list = list(
                    set([channel.strip() for ch in exclude_channels for channel in ch.split(";") if channel.strip()]))
                include_list = list(
                    set([channel.strip() for ch in include_channels for channel in ch.split(";") if channel.strip()]))
                exclude_videos_list = list(
                    set([video.strip() for video in exclude_videos for video in video.split(";") if video.strip()]))
                include_videos_list = list(
                    set([video.strip() for video in include_videos for video in video.split(";") if video.strip()]))

                ad_groups.append({
                    "Ad Group Id": int(ad_group_id),
                    "Placement Targeting - YouTube Channels - Exclude": exclude_list,
                    "include_count_channels": len(include_list),
                    "Placement Targeting - YouTube Videos - Exclude": exclude_videos_list,
                    "include_count_videos": len(include_videos_list)
                })

            return {
                "Io_Id": io_id,
                "adGroups": ad_groups
            }

        except Exception as e:
            raise Exception(f"Error processing CSV: {str(e)}")
