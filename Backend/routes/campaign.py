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
import os
import re
import sys
import tempfile
import zipfile
from io import BytesIO
import json as standard_json
import aiohttp
from flask import jsonify, Blueprint, request, current_app, Response, send_file, make_response
from flask_cors import cross_origin
from repo.campaign_repo import Campaign, LineItem, InsertionOrder, Telemetry, SDF, YouTube, Advertiser, Placement
from repo.onboard_repo import OnboardService, clear_token_cache
from routes.decorator import timing_calculator
from googleapiclient.errors import HttpError
import secrets
campaignApi = Blueprint('campaign', __name__, url_prefix='/api/campaign')


@campaignApi.route('/fetch_campaign_list/<int:advertiser_id>', methods=['GET'])
@cross_origin(supports_credentials=True, origins="*", allow_headers=["Accept", "Content-Type", "Authorization"],
              methods=["GET", "POST", "PUT", "DELETE"])
def fetch_campaign_list(advertiser_id):
    user_email = request.args.get('user_email')
    if not user_email:
        return jsonify({"status": "error", "message": "User email is required."}), 400

    try:
        campaign_instance = Campaign(user_email)
        all_campaigns = campaign_instance.fetch_campaign_list(advertiser_id)

        return jsonify({"campaign_list": all_campaigns, "len_of_camp": len(all_campaigns)}), 200

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@campaignApi.route('/fetch_campaign/<int:advertiser_id>/<int:campaign_id>', methods=['GET'])
def fetch_campaign(advertiser_id, campaign_id):
    user_email = request.args.get('user_email')
    if not user_email:
        return jsonify({"status": "error", "message": "User email is required."}), 400
    campaign_instance = Campaign(user_email)
    response = campaign_instance.fetch_campaign(advertiser_id, campaign_id)
    return response


@campaignApi.route('/create_campaign/<int:advertiser_id>', methods=['POST'])
def create(advertiser_id):
    try:
        user_email = request.args.get('user_email')
        if not user_email:
            return jsonify({"status": "error", "message": "User email is required."}), 400
        campaign_instance = Campaign(user_email)
        request_body = request.get_json()
        transformed_body = {
            "campaignFlight": {
                "plannedDates": {
                    "startDate": request_body["campaignFlight"]["plannedDates"]["startDate"],
                }
            },
            "displayName": request_body["displayName"],
            "entityStatus": f"ENTITY_STATUS_{request_body.get('entityStatus').upper()}",
            "campaignGoal": {
                "campaignGoalType": request_body["campaignGoal"]["campaignGoalType"],
                "performanceGoal": {
                    "performanceGoalType": f"PERFORMANCE_GOAL_TYPE_{request_body['campaignGoal']['performanceGoal']['performanceGoalType'].upper()}"
                }
            }
        }

        # Only include endDate if it's valid (not null or empty)
        end_date = request_body["campaignFlight"]["plannedDates"].get("endDate")
        if end_date and end_date.get("year") and end_date.get("month") and end_date.get("day"):
            transformed_body["campaignFlight"]["plannedDates"]["endDate"] = end_date

        # Check and modify the values if they exist
        performance_goal = request_body["campaignGoal"].get("performanceGoal", {})

        # If "performanceGoalAmountMicros" exists, multiply by 1000000
        if "performanceGoalAmountMicros" in performance_goal:
            performance_goal["performanceGoalAmountMicros"] *= 1000000  # Multiply by 1000000
            transformed_body["campaignGoal"]["performanceGoal"]["performanceGoalAmountMicros"] = performance_goal[
                "performanceGoalAmountMicros"]

        # If "performanceGoalPercentageMicros" exists, multiply by 10000
        if "performanceGoalPercentageMicros" in performance_goal:
            performance_goal["performanceGoalPercentageMicros"] *= 10000  # Multiply by 10000
            transformed_body["campaignGoal"]["performanceGoal"]["performanceGoalPercentageMicros"] = performance_goal[
                "performanceGoalPercentageMicros"]

        # If "plannedSpendAmountMicros" exists, multiply by 1000000
        planned_spend_amount_micros = request_body["campaignFlight"].get("plannedSpendAmountMicros")
        if planned_spend_amount_micros is not None:
            transformed_body["campaignFlight"][
                "plannedSpendAmountMicros"] = planned_spend_amount_micros * 1000000  # Multiply by 1000000

        # Handle the frequencyCap logic
        if request_body["frequencyCap"].get("unlimited", False):
            transformed_body["frequencyCap"] = {
                "unlimited": True
            }
        else:
            # Extract the time unit
            time_unit = request_body["frequencyCap"].get("timeUnit")
            if not time_unit:
                raise ValueError("Time unit is missing in the frequency cap.")

            # Ensure the time unit is correctly formatted
            if not time_unit.startswith("TIME_UNIT_"):
                time_unit = f"TIME_UNIT_{time_unit.upper()}"

            time_unit_count = request_body["frequencyCap"].get("timeUnitCount")
            if time_unit_count is None:
                raise ValueError("Time unit count is missing in the frequency cap.")
            transformed_body["frequencyCap"] = {
                "timeUnit": time_unit,
                "timeUnitCount": time_unit_count,
                "maxImpressions": request_body["frequencyCap"].get("maxImpressions")
            }
        try:
            campaign_id, display_name = campaign_instance.campaign_creation(advertiser_id, transformed_body)
        except Exception as e:
            return jsonify({"status": "error", "message": f"Failed to create campaign through API: {str(e)}"}), 500

        return jsonify({"campaignId": campaign_id,
                        "displayName": display_name})
    except Exception as e:
        return jsonify(
            {"status": "error", "message": f"An unexpected error occurred while creating a campaign: {str(e)}"}), 500


@campaignApi.route('/download_SDF/<int:advertiser_id>', methods=['POST'])
@timing_calculator
def download_sdf(advertiser_id):
    from app import cleanup_old_temp_files
    data = request.get_json()
    user_email = data.get("user_email")
    io_id = data.get("io_id")

    if not advertiser_id or not user_email or not io_id:
        return jsonify({"status": "error", "message": "Required fields missing."}), 400

    try:
        li_instance = LineItem(user_email)
        json_result = li_instance.download_sdf_and_modify(advertiser_id, io_id)
        cleanup_old_temp_files()
        token = secrets.token_urlsafe(32)
        temp_dir = tempfile.gettempdir()
        temp_file_path = os.path.join(temp_dir, f'sdf_{token}.json')

        with open(temp_file_path, 'w') as temp_file:
            os.chmod(temp_file_path, 0o600)
            temp_file.write(standard_json.dumps(json_result))
        return jsonify({"token": token}), 200
    except Exception as e:
        if 'temp_file_path' in locals() and os.path.exists(temp_file_path):
            os.remove(temp_file_path)
        return jsonify({"status": "error", "message": str(e)}), 500


@campaignApi.route('/fetch_line_item_list/<int:advertiser_id>', methods=['GET'])
@timing_calculator
def fetch_line_item_list(advertiser_id):
    try:
        temp_file_path = None
        insertion_order_id = request.args.get('insertion_order_id', '')
        user_email = request.args.get('user_email')
        temp_file_token = request.args.get('Token', None)
        if not user_email:
            return jsonify({"status": "error", "message": "User email is required."}), 400
        if not insertion_order_id:
            return jsonify({"status": "error", "message": "Insertion order ID is required."}), 400

        adgroup_targeting_data = {}
        if temp_file_token:
            try:
                temp_file_path = os.path.join(tempfile.gettempdir(), f'sdf_{temp_file_token}.json')
                if not os.path.exists(temp_file_path):
                    return jsonify({"status": "error", "message": "Invalid or expired token."}), 400
                with open(temp_file_path, 'r') as temp_file:
                    temp_data = standard_json.load(temp_file)
                    if 'lineItemDetails_temp' in temp_data:
                        adgroup_targeting_data = {
                            line_item["lineItemId"]: line_item.get("adGroups", [])
                            for line_item in temp_data["lineItemDetails_temp"]
                        }
                    else:
                        adgroup_targeting_data = {}
            except Exception as e:
                return jsonify({"status": "error", "message": f"Failed to read temporary file: {e}"}), 500

        next_page_token = request.args.get('nextPageToken', None)  # Accept nextPageToken from UI
        if next_page_token:
            next_page_token = next_page_token.strip('"')
            if not next_page_token:
                next_page_token = None
        else:
            next_page_token = None

        li_instance = LineItem(user_email)
        if not next_page_token:
            line_items_with_details, new_next_page_token = li_instance.fetch_line_item_list(
                advertiser_id, insertion_order_id)
        else:
            line_items_with_details, new_next_page_token = li_instance.fetch_line_item_list(
                advertiser_id, insertion_order_id, next_page_token)

        line_item_ids_list = [line_item['lineItemId'] for line_item in line_items_with_details]
        adgroup_list = li_instance.fetch_adgroup_list(advertiser_id, line_item_ids_list)
        adgroup_ids_list = [adgroup['adGroupId'] for adgroup in adgroup_list]

        adgroup_ads_list = li_instance.fetch_adgroup_ads_list(advertiser_id, adgroup_ids_list)

        adgroup_targeting_map = {
            (str(line_item_id), str(ad_group['Ad Group Id'])): ad_group
            for line_item_id, ad_groups in adgroup_targeting_data.items()
            for ad_group in ad_groups
        }

        for ad_group in adgroup_list:
            ad_group_id = str(ad_group['adGroupId'])
            line_item_id = str(ad_group['lineItemId'])

            matching_adgroup = adgroup_targeting_map.get((line_item_id, ad_group_id))
            if matching_adgroup:
                ad_group.update({
                    key: matching_adgroup.get(key, '') for key in [
                        'Affinity & In Market Targeting - Include',
                        'Affinity & In Market Targeting - Exclude',
                        'Audience Targeting - Include',
                        'Category Targeting - Include',
                        'categoryDisplayName',
                        'Category Targeting - Exclude',
                        'Keyword Targeting - Exclude',
                        'Keyword Targeting - Include',
                        'Demographic Targeting Age',
                        'Demographic Targeting Gender',
                        'Demographic Targeting Household Income',
                        'Demographic Targeting Parental Status',
                        'Placement Targeting - Apps - Exclude',
                        'Placement Targeting - Apps - Include',
                        'Placement Targeting - URLs - Include',
                        'Placement Targeting - URLs - Exclude',
                        'Placement Targeting - YouTube Videos - Exclude',
                        'Placement Targeting - YouTube Videos - Exclude',
                        'Placement Targeting - YouTube Videos - Include',
                        'Placement Targeting - YouTube Channels - Include',
                        'Placement Targeting - YouTube Channels - Exclude'
                    ]
                })
        response = build_hierarchical_response(line_items_with_details, adgroup_list, adgroup_ads_list)

        if not isinstance(response, dict) or 'lineItemDetails' not in response:
            raise ValueError("Unexpected response structure from build_hierarchical_response")

        if new_next_page_token:
            response['nextPageToken'] = new_next_page_token
        else:
            if temp_file_path and os.path.exists(temp_file_path):
                os.remove(temp_file_path)
        return jsonify(response)
    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        error_details = f"{exc_type}, {fname}, {exc_tb.tb_lineno}"
        current_app.logger.error(f"Error occurred in fetch_line_item_list: {str(e)} at {error_details}")
        return jsonify({
            'error': str(e),
            'error location': error_details
        }), 500


def build_hierarchical_response(line_items, ad_groups, ad_group_ads):
    ad_group_ads_by_ad_group = {}
    for ad_group_ad in ad_group_ads:
        ad_group_id = ad_group_ad['adGroupId']
        if ad_group_id not in ad_group_ads_by_ad_group:
            ad_group_ads_by_ad_group[ad_group_id] = []
        ad_group_ads_by_ad_group[ad_group_id].append({
            "Ad Id": ad_group_ad['adGroupAdId'],
            "Name": ad_group_ad['displayName'],
            "Display URL": ad_group_ad['displayUrl'],
            "Status": ad_group_ad['entityStatus'],
            "Video Id": ad_group_ad['youtubeVideoId'],
            "Landing Page URL": ad_group_ad['finalUrl'],
            "Call to Action": ad_group_ad['actionButtonLabel'],
            "Headline": ad_group_ad['actionHeadline'],
            "In-feed Video Headline": ad_group_ad['headline'],
            "Description 1": ad_group_ad['description1'],
            "Description 2": ad_group_ad['description2'],
            "Ad Type": '',
            "Companion Banner Asset IDs": '',
            "In-feed Video Thumbnail": ad_group_ad['thumbnail']
        })

    ad_groups_by_line_item = {}
    for ad_group in ad_groups:
        line_item_id = ad_group['lineItemId']
        if line_item_id not in ad_groups_by_line_item:
            ad_groups_by_line_item[line_item_id] = []
        ad_groups_by_line_item[line_item_id].append({
            "adGroupId": ad_group['adGroupId'],
            "Name": ad_group['displayName'],
            "Video Ad Format": ad_group['adGroupFormat'],
            "Status": ad_group['entityStatus'],
            "Bid Cost": ad_group['bid'],
            "Demographic Targeting Gender": ad_group.get('Demographic Targeting Gender', ''),
            "Demographic Targeting Age": ad_group.get('Demographic Targeting Age', ''),
            "Demographic Targeting Household Income": ad_group.get('Demographic Targeting Household Income', ''),
            "Demographic Targeting Parental Status": ad_group.get('Demographic Targeting Parental Status', ''),
            "Audience Expansion Seed List Excluded": "FALSE",
            "Audience Targeting - Include": ad_group.get('Audience Targeting - Include', ''),
            "Affinity & In Market Targeting - Include": ad_group.get('Affinity & In Market Targeting - Include', ''),
            "Audience Targeting - Exclude": ad_group.get('Audience Targeting - Exclude', ''),
            "Affinity & In Market Targeting - Exclude": ad_group.get('Affinity & In Market Targeting - Exclude', ''),
            "Category Targeting - Include": ad_group.get('Category Targeting - Include', ''),
            "Category Targeting - Exclude": ad_group.get('Category Targeting - Exclude', ''),
            "Keyword Targeting - Exclude": ad_group.get('Keyword Targeting - Exclude', ''),
            "Keyword Targeting - Include": ad_group.get('Keyword Targeting - Include', ''),
            "Placement Targeting - Apps - Exclude": ad_group.get('Placement Targeting - Apps - Exclude', ''),
            "Placement Targeting - Apps - Include": ad_group.get('Placement Targeting - Apps - Include', ''),
            "Placement Targeting - URLs - Include": ad_group.get('Placement Targeting - URLs - Include', ''),
            "Placement Targeting - URLs - Exclude": ad_group.get('Placement Targeting - URLs - Exclude', ''),
            "Placement Targeting - YouTube Videos - Exclude": ad_group.get('Placement Targeting - YouTube Videos - '
                                                                           'Exclude', ''),
            "Placement Targeting - YouTube Videos - Include": ad_group.get('Placement Targeting - YouTube Videos - '
                                                                           'Include', ''),
            "Placement Targeting - YouTube Channels - Exclude": ad_group.get('Placement Targeting - YouTube Channels '
                                                                             '- Exclude', ''),
            "Placement Targeting - YouTube Channels - Include": ad_group.get('Placement Targeting - YouTube Channels '
                                                                             '- Include', ''),
            "adGroupAds": ad_group_ads_by_ad_group.get(ad_group['adGroupId'], [])

        })

    line_item_details = []
    for line_item in line_items:
        line_item_id = line_item['lineItemId']
        line_item_details.append({
            "Line Item Id": line_item_id,
            "Name": line_item['displayName'],
            "Status": line_item['entityStatus'],
            "Type": line_item['lineItemType'],
            "Subtype": line_item['subtype'],
            "Start Date": line_item['startDate'],
            "End Date": line_item['endDate'],
            "frequencyCap": line_item['frequencyCap'],
            "Trueview Frequency Cap": line_item['viewFrequencyCap_details'],
            "updateTime": line_item['updateTime'],
            "Primary Attribution Model Id": 0,
            "Conversion Counting Type": "Count all",
            "Pacing": line_item['pacing'],
            "Budget Type": "TrueView Budget",
            "TrueView Inventory Source Targeting": line_item['inventorySourceSettings'],
            "Inventory Mode": line_item['Inventory Mode'],
            "Conversion Counting Pct": 100,
            "Language Targeting - Include": line_item['Language Targeting - Include'],
            "Keyword Targeting - Exclude": line_item['Keyword Targeting - Exclude'],
            "Keyword List Targeting - Exclude": line_item['Keyword List Targeting - Exclude'],
            "dayAndTimeDetails": line_item['dayAndTimeDetails'],
            # "Device Targeting - Include": line_item['deviceType'],
            "Geography Targeting - Include": line_item['Geography Targeting - Include'],
            "Geography Targeting - Exclude": line_item['Geography Targeting - Exclude'],
            # "TrueView Category Exclusions Targeting": "Embedded Videos; Live Streaming;",
            "TrueView Category Exclusions Targeting": line_item['categoryDetails'],
            "adGroups": ad_groups_by_line_item.get(line_item_id, [])
        })

    return {"lineItemDetails": line_item_details}


@campaignApi.route('/create_sdf', methods=['POST'])
@timing_calculator
def create_sdf_route():
    try:
        request_data = request.get_json()
        if not isinstance(request_data, dict):
            return jsonify({"error": "Invalid data format. Expected a JSON object."}), 400

        user_email = request.args.get('user_email')
        if not user_email:
            return jsonify({"status": "error", "message": "User email is required."}), 400

        sdf_instance = SDF(user_email)
        sdf_zip = sdf_instance.create_sdf(request_data)
        io_sdf = sdf_instance.download_io_sdf_and_modify_csv(request_data)
        clear_token_cache()
        if isinstance(sdf_zip, BytesIO) and isinstance(io_sdf, BytesIO):
            combined_zip_buffer = BytesIO()
            with zipfile.ZipFile(combined_zip_buffer, 'w', zipfile.ZIP_DEFLATED) as combined_zip:
                with zipfile.ZipFile(sdf_zip, 'r') as line_item_zip:
                    for file_name in line_item_zip.namelist():
                        combined_zip.writestr(f"{file_name}", line_item_zip.read(file_name))

                with zipfile.ZipFile(io_sdf, 'r') as io_zip:
                    for file_name in io_zip.namelist():
                        combined_zip.writestr(f"{file_name}", io_zip.read(file_name))

            combined_zip_buffer.seek(0)

            return current_app.response_class(
                combined_zip_buffer.getvalue(),
                mimetype='application/zip',
                headers={
                    'Content-Disposition': 'attachment; filename=SDF.zip'
                }
            )

        elif isinstance(sdf_zip, Response):
            return sdf_zip
        else:
            return jsonify({"error": "Unexpected return type from create_sdf"}), 500

    except Exception as e:
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        return jsonify({'error': str(e), 'error location': f"{exc_type}, {fname}, {exc_tb.tb_lineno}"})


@campaignApi.route('/telemetry', methods=['POST'])
def telemetry():
    """
    Returns: The telemetry data typically includes performance metrics such as
    execution times, campaign , io and lineitem details of the tool
    which are sent to bigquery for monitoring purposes.

    """
    try:
        request_data = request.get_json()
        telemetry_data = request_data.get('details')

        onboard_instance = OnboardService()
        tel_obj = Telemetry(onboard_instance)

        result = tel_obj.load_telemetry(telemetry_data)

        return jsonify(result), 200
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@campaignApi.route('/geo_region_search_terms/<int:advertiser_id>/', methods=['POST'])
@timing_calculator
def geo_region_search_terms(advertiser_id):
    try:
        data = request.get_json()
        geo_region_query = data.get('geoRegionQuery', '')

        if isinstance(geo_region_query, list):
            search_results = []
            for query in geo_region_query:
                result = perform_geo_region_search(advertiser_id, query)
                search_results.append(result)
            return jsonify({"results": search_results}), 200
        else:
            result = perform_geo_region_search(advertiser_id, geo_region_query)
            return jsonify(result), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 400


def perform_geo_region_search(advertiser_id, geo_region_query):
    try:
        user_email = request.args.get('user_email')
        if not user_email:
            return jsonify({"status": "error", "message": "User email is required."}), 400
        li_instance = LineItem(user_email)
        return li_instance.fetch_search_terms(advertiser_id, geo_region_query)
    except Exception as e:
        raise e


@campaignApi.route('/fetch_category_data/<int:advertiser_id>', methods=['GET'])
@timing_calculator
def fetch_category_data(advertiser_id):
    user_email = request.args.get('user_email')
    if not user_email:
        return jsonify({"status": "error", "message": "User email is required."}), 400
    li_instance = LineItem(user_email)
    res = li_instance.fetch_category_data(advertiser_id)
    return jsonify(res)


@campaignApi.route('/fetch_insertion_order_list/<int:advertiser_id>/<int:campaign_id>', methods=['GET'])
def fetch_insertion_order_list(advertiser_id, campaign_id):
    """
    Args:
        advertiser_id: fetch the advertiser_id from UI
        campaign_id: fetch the campaign_id from the UI

    Returns: InsertionOrders list details

    """
    user_email = request.args.get('user_email')
    if not user_email:
        return jsonify({"status": "error", "message": "User email is required."}), 400
    try:
        insertion_instance = InsertionOrder(user_email)
        resp = insertion_instance.fetch_insertion_order_list(advertiser_id, campaign_id)
        if "message" in resp:
            return jsonify(resp)

        return jsonify({"insertionOrders": resp})

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@campaignApi.route('/fetch_insertion_order/<int:advertiser_id>/<int:insertion_order_id>', methods=['GET'])
def fetch_insertion_order(advertiser_id, insertion_order_id):
    """

    Args:
        advertiser_id: fetch the advertiser_id from UI
        insertion_order_id: fetch the insertion_order_id from UI

    Returns: fetch the required insertion order details based on insertion order id

    """
    user_email = request.args.get('user_email')
    if not user_email:
        return jsonify({"status": "error", "message": "User email is required."}), 400
    try:
        insertion_instance = InsertionOrder(user_email)
        response = insertion_instance.fetch_insertion_order(advertiser_id, insertion_order_id)
        return jsonify(response)
    except Exception as e:
        return jsonify({"status": "error", "message": f"Failed to fetch insertion order. {str(e)}"}), 500


@campaignApi.route('/create_insertion_order/<int:advertiser_id>/<int:campaign_id>', methods=['POST'])
def create_insertion_order(advertiser_id, campaign_id):
    """

    Args:
        advertiser_id: fetch the advertiser_id from the UI
        campaign_id: fetch the campaign_id from the UI

    Returns: Create the Insertion order based the formatted details

    """
    user_email = request.args.get('user_email')
    if not user_email:
        return jsonify({"status": "error", "message": "User email is required."}), 400
    try:
        request_body = request.get_json()
        insertion_instance = InsertionOrder(user_email)
        insertion_order_id, display_name = insertion_instance.create_insertion_order(advertiser_id, campaign_id,
                                                                                     request_body)
        return jsonify({"insertionOrderId": insertion_order_id,
                        "displayName": display_name})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@campaignApi.route('/get_dynamic_channel_targeting_data/<int:partnerId>/<int:advertiser_id>', methods=['GET'])
def channel_partner_advertiser_targeting(partnerId, advertiser_id):
    """

    Args:
        partnerId: fetch the partnerId from the UI
        advertiser_id: fetch the advertiser_id from the UI

    Returns: the list of  advertiser and partner level channel details

    """
    try:
        user_email = request.args.get('user_email')
        if not user_email:
            return jsonify({"status": "error", "message": "User email is required."}), 400

        insertion_instance = InsertionOrder(user_email)
        all_channels_data = insertion_instance.get_dynamic_channel_data(partnerId, advertiser_id)
        return jsonify({"channels_targeting_data": all_channels_data})

    except Exception as e:
        return jsonify(
            {"status": "error", "message": "An unexpected error occurred fetching the channel targeting data."}), 500


@campaignApi.route('/get_dynamic_audienceList/<int:advertiser_id>', methods=['GET'])
def audience_advertiser_targeting(advertiser_id):
    """

    Args:
        advertiser_id: fetch the advertiser_id from the UI

    Returns: the list of audience details based on advertiser ids

    """
    try:
        user_email = request.args.get('user_email')
        if not user_email:
            return jsonify({"status": "error", "message": "User email is required."}), 400

        insertion_instance = InsertionOrder(user_email)
        audience_data = insertion_instance.get_dynamic_audience_list(advertiser_id)

        return jsonify({"googleAudiences": audience_data})
    except Exception as e:
        return jsonify(
            {"status": "error", "message": "An unexpected error occurred fetching the audience targeting data."}), 500


@campaignApi.route('/get_dynamic_negative_keyword_targeting_data/<int:advertiser_id>', methods=['GET'])
def dynamic_negative_keyword_targeting(advertiser_id):
    """

    Args:
        advertiser_id:  fetch the advertiser_id from the UI

    Returns: the list of negative keyword targeting data based on advertiser id

    """
    try:
        user_email = request.args.get('user_email')
        if not user_email:
            return jsonify({"status": "error", "message": "User email is required."}), 400
        insertion_instance = InsertionOrder(user_email)
        all_negative_keyword_data = insertion_instance.get_dynamic_negative_keyword_data(advertiser_id)
        return jsonify({"negative_keywords_data": all_negative_keyword_data})
    except Exception as e:
        return jsonify({"status": "error",
                        "message": "An unexpected error occurred fetching negative keyword targeting data."}), 500


@campaignApi.route('/fetch_io_targeting/<int:advertiser_id>/<int:insertion_order_id>', methods=['GET'])
@timing_calculator
def fetch_all_io_targeting(advertiser_id, insertion_order_id):
    """

    Args:
        advertiser_id: fetch the advertiser_id from the UI
        insertion_order_id:  fetch the insertion_order_id from the UI

    Returns: all the insertion order targeting details and send to the frontend

    """
    user_email = request.args.get('user_email')
    if not user_email:
        return jsonify({"status": "error", "message": "User email is required."}), 400

    insertion_instance = InsertionOrder(user_email)
    try:
        io_targeting_data = insertion_instance.fetch_io_targeting(advertiser_id, insertion_order_id)
        return io_targeting_data

    except Exception as e:
        return Response(f"An unexpected error occurred while fetching the insertion order targeting details: {str(e)}",
                        status=500)


if sys.platform.startswith('win'):
    import asyncio.proactor_events as proactor_events


    def silence_event_loop_closed(func):
        def wrapper(self, *args, **kwargs):
            try:
                return func(self, *args, **kwargs)
            except RuntimeError as e:
                if str(e) != 'Event loop is closed':
                    raise

        return wrapper


    if hasattr(proactor_events, '_ProactorBasePipeTransport'):
        proactor_events._ProactorBasePipeTransport.__del__ = silence_event_loop_closed(
            proactor_events._ProactorBasePipeTransport.__del__
        )

HANDLE_RE = re.compile(r'(?:https?://)?(?:www\.)?youtube\.com/@([A-Za-z0-9_]+)|^@([A-Za-z0-9_]+)$')
CHANNEL_URL_RE = re.compile(r'(?:https?://)?(?:www\.)?youtube\.com/channel/([A-Za-z0-9_-]+)')
CHANNEL_PLAIN_RE = re.compile(r'^UC[A-Za-z0-9_-]{22}$')
VIDEO_URL_RE = re.compile(r'(?:v=|youtu\.be/|youtube\.com/watch\?v=)([A-Za-z0-9_-]{11})')
VIDEO_PLAIN_RE = re.compile(r'^[A-Za-z0-9_-]{11}$')


def classify_inputs(raw):
    video_ids = []
    channel_ids = []
    handles = []
    unrec = []

    rules = [
        ("handle", HANDLE_RE, lambda m, u: f"@{(m.group(1) or m.group(2))}"),
        ("channel", CHANNEL_URL_RE, lambda m, u: m.group(1)),
        ("channel", CHANNEL_PLAIN_RE, lambda m, u: u),
        ("channel", re.compile(r"afv_user_id_([a-zA-Z0-9_-]{22})"), lambda m, u: f"UC{m.group(1)}"),
        ("video", VIDEO_URL_RE, lambda m, u: m.group(1)),
        ("video", VIDEO_PLAIN_RE, lambda m, u: u),
    ]

    for input_str in raw:
        input_str = input_str.strip()
        for kind, regex, extract in rules:
            match = regex.search(input_str)
            if not match:
                continue
            val = extract(match, input_str)
            if kind == "handle":
                handles.append(val)
            elif kind == "channel":
                channel_ids.append(val)
            else:
                video_ids.append(val)
            break
        else:
            unrec.append(input_str)

    return video_ids, channel_ids, handles, unrec


async def validate_videos(youtube, vids):
    batches = [vids[i:i + 50] for i in range(0, len(vids), 50)]
    results = await asyncio.gather(
        *(youtube.fetch_all_valid_videos([batch]) for batch in batches)
    )
    valid = {vid for sub in results for vid in sub}
    invalid = [v for v in vids if v not in valid]
    return valid, invalid


async def validate_channels(youtube, cids):
    batches = [cids[i:i + 50] for i in range(0, len(cids), 50)]
    results = await asyncio.gather(
        *(youtube.fetch_all_valid_channels([batch]) for batch in batches)
    )
    valid = {cid for sub in results for cid in sub}
    invalid = [c for c in cids if c not in valid]
    return valid, invalid


async def resolve_handles(youtube, handles):
    sem = asyncio.Semaphore(50)
    mapping = {}

    async def task(h):
        async with sem:
            cid = await youtube.get_channel_id_from_handle(session, h)
            mapping[h] = cid

    async with aiohttp.ClientSession() as session:
        await asyncio.gather(*(task(h) for h in handles))

    successes = {cid for cid in mapping.values() if cid}
    failures = [h for h, cid in mapping.items() if not cid]
    return successes, failures, mapping


@campaignApi.route('/validate-youtube-ids', methods=['POST'])
@timing_calculator
def validate_youtube_ids():
    try:
        youtube = YouTube()
        data = request.json
        itype = data.get('id_type')
        raw = data.get('ids', [])

        if itype not in ('video', 'channel', 'mixed'):
            return jsonify(error="id_type must be 'video', 'channel' or 'mixed'"), 400
        if not isinstance(raw, list) or not raw:
            return jsonify(error="Provide a non-empty list of IDs/URLs"), 400

        vids, cids, handles, unrec = classify_inputs(raw)

        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            if itype == 'video':
                valid_v, invalid_v = loop.run_until_complete(validate_videos(youtube, vids))
                all_invalid = invalid_v + cids + handles
                response = {
                    "id_type": itype,
                    "video": {
                        "valid_ids": list(valid_v),
                        "invalid_ids": all_invalid,
                        "invalid_count": len(all_invalid),
                        "count": len(valid_v)
                    },
                    "unrecognized": unrec
                }

            elif itype == 'channel':
                valid_c, invalid_c = loop.run_until_complete(validate_channels(youtube, cids))
                valid_h, fail_h, map_h = loop.run_until_complete(resolve_handles(youtube, handles))
                all_invalid = invalid_c + fail_h + vids
                combined_valid = set(valid_c) | set(valid_h)
                response = {
                    "id_type": itype,
                    "channel": {
                        "valid_ids": list(combined_valid),
                        "invalid_ids": all_invalid,
                        "invalid_count": len(all_invalid),
                        "count": len(combined_valid)
                    },
                    "handle_mappings": map_h,
                    "unrecognized": unrec
                }

            else:
                coro_v = validate_videos(youtube, vids)
                coro_c = validate_channels(youtube, cids)
                coro_h = resolve_handles(youtube, handles)

                (valid_v, invalid_v), (valid_c, invalid_c), (valid_h, invalid_h, map_h) = \
                    loop.run_until_complete(asyncio.gather(coro_v, coro_c, coro_h))

                combined_ch_valid = set(valid_c) | set(valid_h)
                combined_ch_invalid = invalid_c + invalid_h

                response = {
                    "id_type": "mixed",
                    "video": {
                        "valid_ids": list(valid_v),
                        "invalid_ids": invalid_v,
                        "invalid_count": len(invalid_v),
                        "count": len(valid_v)
                    },
                    "channel": {
                        "valid_ids": list(combined_ch_valid),
                        "invalid_ids": combined_ch_invalid,
                        "invalid_count": len(combined_ch_invalid),
                        "count": len(combined_ch_valid)
                    },
                    "unrecognized": unrec,
                    "handle_mappings": map_h
                }

        finally:
            loop.close()

        return jsonify(response)

    except HttpError as e:
        status = getattr(e.resp, 'status', None)
        if status == 403:
            current_app.logger.error(f"YouTube API 403: {e}")
            return jsonify(error="YouTube API 403 Forbidden"), 403
        raise

    except Exception as e:
        current_app.logger.error(f"Internal Server Error: {e}")
        return jsonify(error="Internal Server Error"), 500


@campaignApi.route('/fetching_channel_id/<int:advertiser_id>', methods=['GET'])
@timing_calculator
def fetching_channel_id(advertiser_id):
    user_email = request.args.get('user_email')
    if not advertiser_id or not user_email:
        return jsonify({"status": "error", "message": "advertiser_id and user_email are required."}), 400
    Advertiser_instance = Advertiser(user_email)
    try:
        channel_targeting_data = Advertiser_instance.fetch_advertiser_targeting(advertiser_id)
        return jsonify(channel_targeting_data)
    except ValueError as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@campaignApi.route('/display_adgrp_name/<int:advertiser_id>', methods=['GET'])
def display_adgrp_name(advertiser_id):
    insertion_order_id = request.args.get('insertion_order_id', '')
    user_email = request.args.get('user_email')
    if not advertiser_id or not user_email or not insertion_order_id:
        return jsonify({"status": "error", "message": "Required fields are missing"}), 400
    li_instance = Placement(user_email)
    line_item_ids_list = li_instance.fetch_lineItem_IDs(advertiser_id, insertion_order_id)
    adgroup_list = li_instance.fetch_adgroup_list(advertiser_id, line_item_ids_list)
    return jsonify(adgroup_list)


@campaignApi.route('/download_and_modify_adgrp_csv/<int:advertiser_id>', methods=['POST'])
def download_and_modify_adgrp_csv(advertiser_id):
    data = request.get_json()
    user_email = data.get("user_email")

    if not advertiser_id or not user_email:
        return jsonify({
            "status": "error",
            "message": "Required fields missing. Both advertiser_id and user_email are required."
        }), 400

    try:
        li_instance = Placement(user_email)
        zip_buffer = li_instance.download_sdf_and_modify_csv(advertiser_id, data)

        return send_file(
            zip_buffer,
            mimetype='application/zip',
            as_attachment=True,
            download_name=f'modified_adgroup_sdf_{advertiser_id}.zip'
        )
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@campaignApi.route('/download_and_modify_io_csv/<int:advertiser_id>', methods=['GET', 'POST'])
@timing_calculator
def download_and_modify_io_csv(advertiser_id):
    io_id = request.args.get('io_id', '')
    user_email = request.args.get('user_email')

    if not io_id or not user_email:
        return jsonify({
            "status": "error",
            "message": "Required fields missing. Both io_id and user_email are required."
        }), 400

    try:
        li_instance = Placement(user_email)
        data = li_instance.download_iosdf_and_modify_csv(advertiser_id, io_id, user_email)
        return jsonify(data)
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500
