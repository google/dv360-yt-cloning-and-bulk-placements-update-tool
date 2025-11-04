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

from flask import Flask, url_for, request, Blueprint, jsonify
from google.ads.googleads.errors import GoogleAdsException
from googleapiclient.discovery import build

from bq_conn import BigqueryConnector
from datetime import datetime, timezone
import time, json
import os, sys
import grpc
from decorator import timing_calculator
from task_connector import Tasks
import logging
import base64
import math

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
logger = logging.getLogger(__name__)

telemetryApi = Blueprint("telemetryApi", __name__, url_prefix='/api/telemetry')
table = os.environ.get("table")
Queue_Name = os.environ.get("Queue_Name")
logger.info(f"table: {table}")
logger.info(f"Queue_Name: {Queue_Name}")

app = Flask(__name__)
app.register_blueprint(telemetryApi)


def handle_googleads_exception(exception):
    logger.error(
        f'Request with ID "{exception.request_id}" failed with status '
        f'"{exception.error.code().name}" and includes the following errors:'
    )
    errorstring1 = f'''Request with ID "{exception.request_id}" failed with status 
        "{exception.error.code().name}" and includes the following errors:\n'''
    errorstring2 = f""
    for error in exception.failure.errors:
        logger.error(f'\tError with message "{error.message}".')
        errorstring2 += f'\tError with message "{error.message}".'
        if error.location:
            for field_path_element in error.location.field_path_elements:
                logger.error(f"\t\tOn field: {field_path_element.field_name}")
                errorstring2 += f"\t\tOn field: {field_path_element.field_name}"
    return errorstring1 + errorstring2


def fetching_lineitemid(ioitems_list, ADVERTISER_ID):
    bq_conn = BigqueryConnector()
    identifiers = []
    valid_lineitem_ids = {}

    # Fetch line item IDs from Display & Video 360 API
    for ioitem_name in ioitems_list:

        try:
            desired_part = ioitem_name.split(':')[1]
            parts = desired_part.split('_')
            campaign_id = parts[0]
            insertionOrderId = parts[1]
            displayName = '_'.join(parts[2:])
            filter_query = f'displayName="{displayName}" AND insertionOrderId={insertionOrderId}'

            service = build('displayvideo', 'v4', credentials=bq_conn.credentials)
            request = service.advertisers().lineItems().list(advertiserId=ADVERTISER_ID, filter=filter_query)
            response = request.execute()
            line_items = response.get('lineItems', [])

            if not line_items:
                logger.warning(f"No line items found for: {ioitem_name}. Skipping this item.")
                continue

            new_lineitem_id = line_items[0]['lineItemId']

            identifier = f'Cid_IOid_LIname:{campaign_id}_{insertionOrderId}_{displayName}'

            identifiers.append(identifier)
            valid_lineitem_ids[identifier] = new_lineitem_id


        except Exception as e:
            logger.error(f"Error processing {ioitem_name}: {str(e)}")

    if not identifiers:
        logger.warning("No valid identifiers found. Skipping BigQuery fetch operation.")
        return

    # Fetch existing telemetry data from BigQuery
    query = f"""
        SELECT Identifier, Telemetry_Data
        FROM `{bq_conn.table_name}`
        WHERE Identifier IN ({','.join(f"'{id}'" for id in identifiers)})
    """
    logger.info(f"Executing query: {query}")
    rows = bq_conn.fetch_bq_data(query)

    row_count = 0
    updated_rows = []
    case_statements = []
    update_ids = []
    task_number = 0
    current_datetime_utc = datetime.now(timezone.utc)
    formatted_datetime = current_datetime_utc.strftime("%Y-%m-%d %H:%M:%S")

    # Process telemetry data and prepare the update query
    for row in rows:
        telemetry_data = json.loads(row['Telemetry_Data'])
        db_identifier = row['Identifier']
        existing_lineitem_id = telemetry_data.get('line_item_id', "")

        if db_identifier in valid_lineitem_ids and existing_lineitem_id == 'TBC':
            new_lineitem_id = valid_lineitem_ids[db_identifier]
            telemetry_data['line_item_id'] = new_lineitem_id
            updated_rows.append({
                "LineItem_ID": new_lineitem_id,
                "Telemetry_Data": json.dumps(telemetry_data)  # Convert back to JSON
            })

            condition = f"Identifier = '{db_identifier}'"
            telemetry_json = json.dumps(telemetry_data).replace("'", "''")  # Fix escaping issue
            case_statement = f"WHEN {condition} THEN '{telemetry_json}'"

            case_statements.append(case_statement)
            update_ids.append(condition)

            row_count += 1

            # Batch update every 2000 rows
            if row_count % 2000 == 0:
                query_text = f"""
                    UPDATE `{bq_conn.table_name}`
                    SET Telemetry_Data = CASE
                        {" ".join(case_statements)}
                        ELSE Telemetry_Data
                    END,
                    Timestamp_ETL = "{formatted_datetime}"
                    WHERE {" OR ".join(update_ids)}
                """
                logger.info(f"Updating table till row_count for task__{task_number} = {row_count}")
                response = bq_conn.update_telemetry_table(query_text, task_number)
                logger.info(f"Response from BQ for task__{task_number} = {response}")

                case_statements = []
                update_ids = []
                current_datetime_utc = datetime.now(timezone.utc)
                formatted_datetime = current_datetime_utc.strftime("%Y-%m-%d %H:%M:%S")

    # Final update for remaining rows
    if case_statements:
        query_text = f"""
            UPDATE `{bq_conn.table_name}`
            SET Telemetry_Data = CASE
                {" ".join(case_statements)}
                ELSE Telemetry_Data
            END,
            Timestamp_ETL = "{formatted_datetime}"
            WHERE {" OR ".join(update_ids)}
        """
        logger.info(f"Updating table till row_count for task__{task_number} = {row_count}")
        response = bq_conn.update_telemetry_table(query_text, task_number)
        logger.info(f"Response from BQ for task__{task_number} = {response}")

    else:
        logger.info("No updates needed: No campaigns created for processed rows.")


@app.route('/mapping_and_updating_in_bq', methods=['POST', 'GET'])
def mapping_and_updating_in_bq():
    logger.info("***********Entered mapping_and_updating_in_bq")
    request_data = request.get_json()

    if not request_data or 'Tool_Name' not in request_data:
        raise Exception("Invalid request: missing Tool_Name")

    Tool_Name = request_data['Tool_Name']
    customer_id_dic = request_data.get('customer_id_dic', {})
    customer_id_token_dic = request_data.get('customer_id_token_dic', {})
    task_num = request_data.get('task_num')

    logger.info(f"Processing Tool_Name: {Tool_Name}")

    if Tool_Name == "DV360 YT Setup":
        process_line_item_payload(customer_id_dic, customer_id_token_dic, task_num)
    else:
        raise Exception(f"Unknown Tool_Name: {Tool_Name}")

    return 'Success'


def process_line_item_payload(customer_id_dic, customer_id_token_dic, task_num):
    logger.info(f"Task {task_num}: Processing line items")
    ioitems_list = []

    for customer_id, items in customer_id_dic.items():
        for ioitem_name, details in items.items():
            if ioitem_name.startswith('Cid_IOid_LIname:'):
                ioitem_name_value = details['Identifier']
                ioitems_list.append(ioitem_name_value)

            if ioitems_list:
                fetching_lineitemid(ioitems_list, customer_id)


@app.route('/update_telemetry', methods=['POST', 'GET'])
def update_telemetry():
    logger.info(f"***********Inside update_telemetry")
    start_time = time.time()
    try:
        PROJECT_ID = os.environ['PROJECT_ID']
        DATASET_ID = os.environ['DATASET_ID']
        table = os.environ.get("table")
        # fetching last 30 days data which hasn't been updated before
        bq = BigqueryConnector()
        query = f'''
            SELECT * FROM `{PROJECT_ID}.{DATASET_ID}.{table}`
            WHERE Timestamp_ETL IS NULL
            AND TIMESTAMP(Timestamp_End) >= TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 30 DAY)
        '''
        results = bq.fetch_bq_data(query)
        row_count = 0
        customer_id_dic = {}
        customer_id_token_dic = {}

        for row in results:
            row_count += 1
            telemetry_data = json.loads(row.Telemetry_Data)
            Identifier = row.Identifier
            campaign_name = Identifier.split(': ')[-1]
            customer_id = row.Customer_ID
            Login_customer_ID = row.Login_customer_ID
            User_Email = row.User_Email
            Tool_Name = row.Tool_Name

            if customer_id not in customer_id_token_dic and User_Email is not None:
                customer_id_token_dic[customer_id] = {
                    "Login_customer_ID": Login_customer_ID,
                    "User_Email": User_Email,
                    "Refresh_token": None
                }

            if customer_id not in customer_id_dic:
                customer_id_dic[customer_id] = {}

            customer_id_dic[customer_id][campaign_name] = {
                "Identifier": Identifier,
                "telemetry_data": telemetry_data,
                "Tool_Name": Tool_Name
            }

        # Step 2: Fetch refresh tokens
        workspace_query = f'''SELECT * FROM `{PROJECT_ID}.{DATASET_ID}.workspace`'''
        token_rows = bq.fetch_bq_data(workspace_query)
        email_token_dic = {}
        for row in token_rows:
            email_token_dic[row.Email] = base64.b64encode(row.Refresh_token).decode('utf-8')

        for customer_id in list(customer_id_token_dic):
            email = customer_id_token_dic[customer_id]["User_Email"]
            if email in email_token_dic:
                customer_id_token_dic[customer_id]["Refresh_token"] = email_token_dic[email]
            else:
                customer_id_token_dic[customer_id]["Refresh_token"] = "no_refresh_token"

        # Step 3: Group by Tool_Name properly
        customer_id_dic_by_tool = {}
        customer_id_token_dic_by_tool = {}

        for customer_id, campaigns in customer_id_dic.items():
            tool_name = next(iter(campaigns.values())).get("Tool_Name", "Unknown")

            if tool_name not in customer_id_dic_by_tool:
                customer_id_dic_by_tool[tool_name] = {}
                customer_id_token_dic_by_tool[tool_name] = {}

            customer_id_dic_by_tool[tool_name][customer_id] = campaigns
            if customer_id in customer_id_token_dic:
                customer_id_token_dic_by_tool[tool_name][customer_id] = customer_id_token_dic[customer_id]

        # Step 4: Create tasks per tool_name group
        t = Tasks(queue=Queue_Name, location='us-central1')
        api_url = url_for("mapping_and_updating_in_bq", _external=True, _scheme="https")
        delay_s = 0
        task_num = 1

        for tool_name in customer_id_dic_by_tool:
            tool_customer_dic = customer_id_dic_by_tool[tool_name]
            tool_token_dic = customer_id_token_dic_by_tool[tool_name]
            logger.info(f"tool_customer_dic: {tool_customer_dic}")
            logger.info(f"tool_token_dic: {tool_token_dic}")

            customer_ids = list(tool_customer_dic.keys())
            logger.info(f"customer_ids: {customer_ids}")

            total_customer_ids = len(customer_ids)
            logger.info(f"total_customer_ids: {total_customer_ids}")

            max_tasks_allowed = int(os.environ.get("max_tasks_allowed", 5))
            min_tasks_allowed = math.ceil(total_customer_ids / 90)

            if total_customer_ids > 90 and max_tasks_allowed < min_tasks_allowed:
                max_tasks_allowed = min_tasks_allowed + 10

            customer_id_per_task = math.ceil(total_customer_ids / max_tasks_allowed)

            logger.info(
                f"[{tool_name}] Total: {total_customer_ids}, max_tasks_allowed: {max_tasks_allowed}, customer_id_per_task: {customer_id_per_task}")

            for i in range(0, total_customer_ids, customer_id_per_task):
                batch_ids = customer_ids[i:i + customer_id_per_task]
                logger.info(f"batch_ids: {batch_ids}")

                task_payload = {
                    "Tool_Name": tool_name,
                    "task_num": task_num,
                    "customer_id_dic": {cid: tool_customer_dic[cid] for cid in batch_ids},
                    "customer_id_token_dic": {cid: tool_token_dic.get(cid, {"Refresh_token": "no_refresh_token"}) for
                                              cid in batch_ids}
                }
                t.add_task(api_url, delay_s, task_payload)
                logger.info(f"Added task #{task_num} for {len(batch_ids)} customers under {tool_name}")
                task_num += 1

        end_time = time.time()
        time_taken = end_time - start_time
        return {'success': True, 'data': {"customer_id_dic": customer_id_dic,
                                          "row_count": row_count,
                                          "a_time_taken": time_taken}
                }

    except GoogleAdsException as ex:
        # Handle specific Google Ads API errors
        error_string = handle_googleads_exception(ex)
        return {'success': False, 'error': 'GoogleAdsException: ' + str(error_string)}

    except grpc.RpcError as e:
        # Handle gRPC errors
        return {'success': False, 'error': 'gRPC Error: ' + str(e)}

    except ValueError as e:
        # Handle ValueError
        # return jsonify({'success': False, 'error': 'ValueError: ' + str(e)}), 500
        return {'success': False, 'error': 'ValueError: ' + str(e)}

    except Exception as e:
        # Handle any other exceptions
        exc_type, exc_obj, exc_tb = sys.exc_info()
        fname = os.path.split(exc_tb.tb_frame.f_code.co_filename)[1]
        lineno = exc_tb.tb_lineno
        logger.info(f"Exception type: {exc_type}, File name: {fname}, Line number: {lineno}")
        logger.info(f"error: {str(e)} ")
        return {'success': False, 'error': f'Unexpected error: {str(e)} (File: {fname}, Line: {exc_tb.tb_lineno})'}


def update():
    result = update_telemetry()
    if result['success']:
        customer_id_dic, customer_id_dic_created, campaigns_created, campaign_created_count, row_count = result['data']
        logging.info(f"campaigns_created = {campaigns_created}")
        logging.info(f"campaign_created_count = {campaign_created_count}")

        logging.info(f"customer_id_dic_created= {json.dumps(customer_id_dic_created, indent=2)}")
        logging.info(f"row_count= {row_count}")
        logging.info(f"campaign_created_count = {campaign_created_count}")



    else:
        logging.error(f"Error: {result['error']}")


@app.route('/push_telemetry_data_through_endpoint', methods=['POST', 'GET'])
def push_telemetry_data_through_endpoint():
    logger.info(f"***********Inside push_telemetry_data_through_endpoint")
    try:
        bq = BigqueryConnector()
        return bq.fetch_and_insert_through_endpoint()  # Pass telemetry data to fetch method

    except Exception as e:

        logging.error(f"Exception occurred: {str(e)}")
        return jsonify({'error': 'Internal Server Error'}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=80, debug=True)
