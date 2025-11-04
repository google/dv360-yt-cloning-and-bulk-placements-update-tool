
## License

Copyright 2024 Google LLC

Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at

https://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

# DV360 Telemetry Solution

## Overview

This solution automates the recording and transmission of post-launch data from client environments to a Google dashboard. The collected data provides insights into performance, business metrics, and feature usage, enabling leadership across Google and partner agencies to monitor success and measure the impact of solutions.

## Business Context & Purpose

The DV360 Telemetry solution is designed to empower agencies by providing automated, insights into their advertising tool performance. By capturing essential telemetry data (like Campaign IDs, Insertion Order IDs, timestamps, and tool usage details), it allows for:

- **Performance Monitoring**: Tracking how tools are being utilized and identifying potential areas for optimization
- **Feature Usage Insights**: Understanding which features are most effective and widely used
- **Informed Decision-Making**: Enabling leadership across Google and partner agencies to make data-driven decisions, measure the impact of solutions, and maximize the benefits of advertising tools across various regions, verticals, and advertisers

This ensures a continuous stream of relevant data, facilitating better campaign management and strategy.

## Technical Architecture

The DV360 Telemetry solution employs a robust serverless architecture on Google Cloud Platform to automate data collection, processing, and reporting. The architecture is designed for scalability, reliability, and efficient data handling.

### Key Components

#### Client Environment (Agency GCP)
- **Tool Execution**: The core tool executes, capturing initial telemetry data and creating/updating the telemetry table in BigQuery within the Agency's GCP
- **Data Source**: Raw telemetry data is stored in a BigQuery telemetry table
- **Automated Triggers**: Cloud Scheduler is configured to initiate the data processing pipeline on a scheduled basis

#### Data Ingestion and Processing (Cloud Run)
- **Cloud Scheduler**: Acts as the orchestrator, periodically triggering Cloud Run services via HTTP requests
- **Cloud Run**: Hosts the Python application responsible for:
  - Telemetry Update Execution: Fetching and updating the telemetry table based on API responses (e.g., from Dv360 API)
  - Data Retrieval: Retrieving updated data from the telemetry table
  - Data Transfer: Pushing the updated data via an API endpoint in the Google GCP environment
- **Cloud Task**: A Cloud Task queue is configured to manage the execution of tasks, which trigger the Cloud Run service

#### Data Storage (BigQuery)
- **Telemetry Table (Agency GCP)**: This table captures limited raw data for all campaigns created through the tool
- **Final Telemetry Table (Google GCP)**: Processed and enriched data is stored in a designated BigQuery dataset and table within Google's GCP environment for analysis and reporting


## Telemetry Enrichment and Reporting Pipeline

The system operates in two main ETL (Extract, Transform, Load) stages, managed by two separate Cloud Scheduler jobs:

### ETL - 1: Telemetry Data Enrichment
Raw telemetry data is ingested into BigQuery. A scheduled job then triggers a Cloud Run service to fetch and enrich this data with `lineitem_id`.

**Data Flow**: Raw telemetry data in BigQuery → ETL - 1 Cloud Scheduler → Cloud Run (`update_telemetry` endpoint) → `fetching_lineitemid` and `process_line_item_payload` functions → Enriched telemetry_data with `lineitem_id`

### ETL - 2: Telemetry Data Push
Once the telemetry data is enriched, another scheduled job triggers a Cloud Run service to extract specific columns and push this processed data to a designated external API.

**Data Flow**: Enriched telemetry_data in BigQuery → ETL - 2 Cloud Scheduler → Cloud Run (`push_telemetry_data_through_endpoint` endpoint) → BigQuery (select required columns) → External API (via authenticated HTTP request)

## Tech Stack

- **Programming Language**: Python
- **Cloud Platform**: Google Cloud Platform (GCP)
- **Cloud Services**:
  - Cloud Scheduler
  - Cloud Tasks
  - Cloud Run
  - BigQuery
  - Secret Manager
- **APIs**: Google Platform APIs (DV360)

## Data Collected for Telemetry

### Data Collection Principles

- **Minimum Viable Data**: Only the essential data required for telemetry purposes will be collected
- **User-Initiated**: Telemetric data is collected exclusively when the tool is actively used by the user
- **weekly Refresh**: The data is refreshed on a weekly basis through automated scripts
- **Data Transfer Method**: On a weekly basis, either the Agency exports the relevant data to Google's GCP environment, or Google's GCP environment periodically reads specific data columns from the agency's environment

### Specific Data Points Collected

| Identifier/Metric | Description |
|-------------------|-------------|
| `Customer_ID` | A unique identifier for the customer |
| `Timestamp_Start` | The date and time the telemetry data payload was generated |
| `Timestamp_End` | The date and time the telemetry data payload collection concluded or was relevant up to |
| `Data_updated` | A timestamp indicating when the associated data was last updated |
| `Tool_Name` | The name of the software or tool generating the telemetry |
| `Tool_Version` | The specific version number of the tool being used (e.g., "v1.2.3") |
| `Feature_ID` | An identifier for the specific feature or functionality within the tool that is being tracked |
| `Agency_Name` | The name of the advertising agency associated with the campaign or tool usage |
| `Telemetry_Data` | JSON object detailing telemetry events, specifically placement data, including its status (MET DATA THRESHOLD), and identifiers for campaign_id, insertion_order_id, line_item_id, and ad_group_id |
| `Interval_Id` | An identifier for the time interval over which this telemetry data was aggregated or collected |
| `Env_Type` | The type of environment where the telemetry event occurred (Prod, Test) |

### Data Not Collected

At any point during the execution of the tool, Google will not collect any data apart from the specific fields mentioned above. This includes, but is not limited to, personally identifiable information beyond customer/campaign IDs, specific ad content, or detailed performance metrics like click-through rates or conversion rates, unless they are implicitly part of the `Telemetry_Data` JSON payload and are considered essential for the defined telemetry.

## Prerequisites Setup Guide

### 1. Google Cloud Platform Project
- **Requirement**: An active GCP project is mandatory
- **Action**: If you do not have a project, create one via the Google Cloud Console

### 2. Enable Required Google Cloud APIs

Ensure the following APIs are enabled within your GCP project. You can manage these in the Google Cloud Console under APIs & Services > Enabled APIs & Services:

- Cloud Scheduler API
- Cloud Tasks API
- Cloud Run Admin API
- Artifact Registry API
- BigQuery API
- Secret Manager API
- Identity and Access Management (IAM) API
- Display & Video 360 API

### 3. IAM Roles and Permissions

#### A. For Cloud Run Deployment
- `roles/run.admin`: Full control over Cloud Run resources
- `roles/iam.serviceAccountUser`: Allows acting as the service account
- `roles/logging.logWriter`: Permission to write log entries

#### B. For Docker Image Building and Pushing
- `roles/artifactregistry.writer`: Push Docker images to Artifact Registry

#### C. For Scheduling Jobs (Cloud Scheduler & Cloud Tasks)
- `roles/cloudscheduler.admin`: Manage Cloud Scheduler jobs
- `roles/cloudtasks.admin`: Manage Cloud Tasks queues and tasks
- `roles/cloudtasks.enqueuer`: Add tasks to Cloud Tasks queues
- `roles/cloudtasks.queueAdmin`: Manage Cloud Tasks queues

#### D. For the Cloud Run Service's Runtime Identity
- `roles/secretmanager.secretAccessor`: Access secrets from Secret Manager
- `roles/run.invoker`: Allow invocation of Cloud Run service

#### E. For BigQuery Interactions
- `roles/bigquery.dataEditor`: Modify BigQuery dataset data
- `roles/bigquery.jobUser`: Execute BigQuery jobs
- `roles/bigquery.user`: General BigQuery access

## Getting Started

### Checkout the Code

1. Clone the Git Repository:
```bash
git clone <YOUR_GIT_REPO_URL>
```

2. Navigate into the cloned repository directory:
```bash
cd <YOUR_REPOSITORY_DIRECTORY>
```

3. Navigate into the DV360-Telemetry folder:
```bash
cd DV360-Telemetry
```

4. Check the current status of your Git repository:
```bash
git status
```

5. Checkout the main or master branch if needed:
```bash
git checkout main
```

## Deployment Configuration

### First ETL Pipeline Deployment

#### 1. Cloud Task Setup

1. Create a queue in Cloud Task:
   - Navigate to the Cloud Tasks section in your GCP console
   - Click "+ CREATE QUEUE"
   - Provide a Queue name (e.g., `telemetry`)
   - Select the Region (e.g., `us-central1`)
   - Click "CREATE"

2. Configure Cloud Run Environment Variable:
   - Ensure the `Queue_Name` environment variable in your Cloud Run service configuration matches the name of the queue you just created

#### 2. Build the Docker Image

Execute the Docker build command:
```bash
# Replace <YOUR_GCP_PROJECT_ID> with your actual GCP Project ID
# Replace <YOUR_TELEMETRY_IMAGE_NAME> with your desired image name (e.g., telemetry1)
gcloud builds submit --tag gcr.io/<YOUR_GCP_PROJECT_ID>/<YOUR_TELEMETRY_IMAGE_NAME> .
```
Dockerfile Contents:
```bash

# Use the official Python base image
FROM python:3.10-slim

# Set the working directory in the container
WORKDIR /app

# Copy the requirements file to the container
COPY requirements.txt .

# Install dependencies
RUN pip install -r requirements.txt

# Copy the entire project to the container
COPY . .

# Expose the port on which the application runs (if applicable)
EXPOSE 8080

# Command to run the application
CMD ["python", "main.py"]
```

#### 3. Cloud Run Deployment

1. Navigate to Cloud Run in your GCP console
2. Click on "Create service"
3. Configure the following:
   - **Container Image URL**: Provide the URL of the latest Docker image created in the previous step
   - **Service Name**: Choose a name for your Cloud Run service (e.g., `telemetry`)
   - **Region**: Select your preferred GCP region (e.g., `us-central1`)
   - **Container port and resources**: Specify the container port and allocate resources (e.g., 32 GB memory, 8 CPU)

#### 4. Environment Variables

Configure the following environment variables in Cloud Run:

| Name | Value                                                | Description |
|------|------------------------------------------------------|-------------|
| `PROJECT_ID` | Enter your GCP Project ID                            | Your Google Cloud Project ID |
| `DATASET_ID` | Enter your BigQuery DATASET ID                       | The BigQuery dataset ID where raw telemetry data is stored |
| `table` | Enter your table name                                | The BigQuery table name within DATASET_ID where raw telemetry data is stored |
| `Queue_Name` | Enter your Queue Name created                        | The name of the Cloud Tasks queue to be used |
| `max_tasks_allowed` | 3                                                    | Maximum number of tasks to process concurrently |
| `project_number` | Enter your GCP Project Number                        | Your GCP project number |
| `source_secret_manager` | Enter the Secret Name for Source BQ Credentials      | The name of the Secret Manager secret containing BigQuery credentials to read from the source table |
| `endpoint_url` | Enter the URL of the External API Endpoint           | The URL of the external API or service that will receive the processed data |
| `endpoint_api_key_secret_name` | Enter the Secret Name for External API Key           | The name of the Secret Manager secret containing the API key or authentication token for the external API |
| `table_environment` | Enter the table_environment either Test, Prod        | Environment type (e.g., Prod, Test, Internal_Testing) |

### Cloud Scheduler Configuration

#### First ETL Pipeline (ETL1)

1. Go to Cloud Scheduler in your GCP console
2. Click "CREATE JOB"
3. Define the schedule:
   - **Name**: `telemetry_etl_1`
   - **Region**: Select your preferred region (e.g., `us-central1`)
   - **Description**: "ETL1: Update Telemetry Data"
   - **Frequency**: Specify the schedule using unix-cron format (e.g., `0 0 * * 1` Runs every Monday at midnight)
   - **Timezone**: Select the appropriate timezone (e.g., "India Standard Time (IST)" or "UTC").


4. Configure the execution:
   - **Target type**: HTTP
   - **URL**: `https://<YOUR_TELEMETRY_SERVICE_NAME>-<YOUR_GCP_PROJECT_NUMBER>.<YOUR_REGION>.run.app/update_telemetry`
   - **HTTP method**: POST
   - **HTTP Headers**: Add `User-Agent: Google-Cloud-Scheduler`
   - **Auth header**: Select OIDC token with appropriate service account

#### Second ETL Pipeline (ETL2)

1. Create another Cloud Scheduler job with:
   - **Name**: `telemetry_etl_2`
   - **Region**: Select your preferred region (e.g., `us-central1`)
   - **Description**: "ETL2: Push Telemetry to External API"
   - **Frequency**: Specify the schedule using unix-cron format (e.g., `0 0 * * 2` Runs every Tuesday at midnight)
   - **Timezone**: Select the appropriate timezone

2. Configure the execution:
    - **Target type**: HTTP
    - **URL**: `https://<YOUR_TELEMETRY_SERVICE_NAME>-<YOUR_GCP_PROJECT_NUMBER>.<YOUR_REGION>.run.app/push_telemetry_data_through_endpoint`
    - **HTTP method**: POST
    - **HTTP Headers**: Add `User-Agent: Google-Cloud-Scheduler`
    - **Auth header**: Select OIDC token with appropriate service account


## Verification and Monitoring

### 1. Get Cloud Run URL
After deploying the Cloud Run service, you will get a URL that looks like:
```
https://your-telemetry-service-name-your-project-number.us-central1.run.app
```

### 2. Monitor Cloud Tasks
Monitor the execution of your Cloud Scheduler jobs and the tasks they enqueue in the Cloud Tasks queue in the GCP console.

### 3. Check BigQuery
- **Source Table**: Ensure new raw data is being added to your source telemetry table in BigQuery
- **Destination Table**: Verify that the Final Dataset and Final Table in Google Cloud's BigQuery are correctly populated with the processed data.

### 4. External API
Confirm that data is being successfully sent to the external API specified in the `endpoint_url` environment variable.

