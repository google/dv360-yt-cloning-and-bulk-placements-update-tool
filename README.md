# DV360 YouTube Cloning & Bulk Placements Updation Tool

A comprehensive solution for managing Google Display & Video 360 (DV360) campaigns with advanced features including bulk placement uploads, SDF cloning, and real-time telemetry tracking.

## Key Features

- **Bulk Placement Upload**: Upload 10,000+ YouTube placements (up to 20K) across multiple line items in a single IO with automated validation
- **SDF Campaign Cloning**: Replicate existing campaigns with their Insertion Orders, Line Items, Ad Groups, and Ads with full customization capabilities
- **Email Notifications**: Real-time alerts for job successes, failures, and quota issues via SendGrid integration (For bulk placement upload only).
- **Telemetry Solution**: Post-launch analytics and performance tracking with Google Cloud.
- **Multi-Component Architecture**: App Engine backend, Angular frontend, Cloud Run microservice, and BigQuery integration

## Tech Stack

- **Frontend**: Angular with TypeScript and SCSS
- **Backend**: Python Flask on Google App Engine
- **Microservice**: Python on Google Cloud Run
- **Storage**: Google Cloud Storage, Firestore, BigQuery
- **APIs**: DV360 API, SDF Upload API, Google Cloud Tasks

## Table of Contents

- [SDF Bulk Placement Upload via Microservices](#sdf-bulk-placement-upload-via-microservices)
- [Deployment](#deployment)
- [SDF Cloning](#sdf-cloning)
- [Telemetry Solution](#telemetry-solution)

# SDF Bulk Placement Upload via Microservices
This automated solution enables bulk uploads of more than 10,000 placements(up to 19,500) for YouTube Ad Groups across multiple Line Items within a single IO. It utilizes SDFs and the SDF upload API, powered by a scalable microservice architecture with App Engine and Cloud Run, to manage these operations. The service streamlines Placements(YouTube Channel and Video) targeting data for validation, processing, and GCP integration, notifying the user via email in case of failure.

## Description
This solution is designed to handle more than 10K placements targeting(upto 19K) options to multiple Ad Groups SDF (Structured Data File) bulk uploads for DV360 campaigns. Users can select one or multiple ad groups and update placements targeting in bulk. The backend creates a job ID based on the number of placements added and notifies the user via the UI. The system leverages Google Cloud Tasks to trigger a Cloud Run service, which processes SDF files and interacts with Google Cloud Storage, Firestore, and BigQuery to upload it on DV360 platform using the SDF upload API. Notification mechanisms triggered via email service to inform users in case of job failures, quota issues, and completion status.

## Deployment

### Prerequisites

- To use Display & Video 360 API SDF Upload, your Google Cloud project must be enrolled in the SDF Upload pilot program.
- Follow the official guide: [SDF Upload Documentation](https://developers.google.com/display-video/api/sdf-upload)
- Generate an API key as described in the documentation; this API key is required for Cloud Run service setup.
- Enable the following Google Cloud APIs: Display & Video 360, Cloud Run, Cloud Tasks, Firestore, BigQuery, and Cloud Storage.
-  Users should have 'Admin' or 'Standard' access to any of the Partners or Advertisers.
- A Service Account should be given a Partner level 'Admin' access to the Account that needs to be accessed from the Tool. This partner level access to the Service account can be provided by any of the Admins of the respective partner.
- Please note that the Advertiser level SDF settings should be updated to SDF V9 to access the recent upgrades added in the tool.
- Create a service account with necessary permissions for all above services and download its key file.
- Set up OAuth consent screen and configure OAuth credentials if required by your workflow.
- Ensure all required environment variables are configured:
   - `PROJECT_ID`, `DATASET_ID`, `TABLE_NAME`, `TASK_LOCATION`, `TASK_QUEUE`, `WORKER_URL`, `CLOUD_RUN_URL`, `SERVICE_ACCOUNT_EMAIL`, `PENDING_BUCKET`, `SDF_JOBS_COLLECTION`, etc.
- Python 3.10
- Required Python packages (see `requirements.txt`)
- If using private resources, ensure proper VPC and network permissions for Cloud Run and related services.

### Required IAM Roles
The service account used for Cloud Run needs the following IAM roles:
- Cloud Datastore User
- Service Account Token Creator
- Cloud Run Invoker
- BigQuery Data Editor
- Cloud Tasks Enqueuer
- Storage Object Admin
- Secret Manager Secret Accessor

These roles ensure the service can access Firestore, invoke Cloud Run, interact with BigQuery, enqueue tasks, manage storage objects, and access secrets securely.

### Sample Dockerfile

Below is a sample Dockerfile for deploying the Cloud Run service:
```dockerfile
FROM python:3.10-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8080
ENV PORT=8080
CMD ["gunicorn", "-t", "120", "--limit-request-line", "0", "-b", ":8080", "-w", "2", "app:app", "--timeout", "1800"]
```

### App Engine Deployment (Backend & Frontend)
1. **Clone the repository**
   ```pwsh
   git clone <repo-url>
   cd gatp-videoads
   ```
2. **Install dependencies for Backend**
   ```pwsh
   cd Backend
   pip install -r requirements.txt
   ```
3. **Install dependencies for Frontend**
   ```pwsh
   cd ../Frontend
   npm install
   ng build --configuration production
   ```
4. **Configure environment variables**
   Set/update all required environment variables in your app.yaml file. See [Backend/app.yaml_copy](Backend/app.yaml_copy) for a reference template.
5. **Deploy Backend to App Engine**
   ```pwsh
   cd ../Backend
   gcloud app deploy
   ```
### Cloud Run Deployment (Cloudrun-Service)
1. **Install dependencies**
   ```pwsh
   cd Cloudrun-Service
   pip install -r requirements.txt
   ```
2. **Configure environment variables**
   Set/update all required environment variables in an `env.yaml` file (recommended for Cloud Run). See [Cloudrun-Service/env.yaml_copy](Cloudrun-Service/env.yaml_copy) for a reference template.
   **Example:**
   ```yaml
   WORKER_URL: "https://cloudrun-123456789.us-central1.run.app/process"
   CLOUD_RUN_URL: "https://cloudrun-123456789.us-central1.run.app"
   ```

3. **Create Artifact Repository**
   ```pwsh
   gcloud artifacts repositories create <artifact-repo-name> \
     --repository-format=docker \
     --location=us-central1
   ```

4. **cicd.sh**
   - Update placeholders in the deployment script:
     ```pwsh
     docker build -t <your-docker-image>:v1.0 .
   docker tag <your-docker-image>:v1.0 us-central1-docker.pkg.dev/<project>/<repo>/<image>:v1.0
   docker push us-central1-docker.pkg.dev/<project>/<repo>/<image>:v1.0
   gcloud run deploy <service-name> \
   --image us-central1-docker.pkg.dev/<project>/<repo>/<image>:v1.0 \
   --region us-central1 \
   --platform managed \
   --allow-unauthenticated \
   --env-vars-file env.yaml
     ```
   - Deploy to Cloud Run with resource limits and environment variables:
     ```pwsh
     gcloud run deploy <service-name> \
       --image us-central1-docker.pkg.dev/<project>/<repo>/<image>:v1.0 \
       --region us-central1 \
       --platform managed \
       --allow-unauthenticated \
       --env-vars-file env.yaml \
       --memory 4Gi \
       --cpu 2 \
       --timeout 1500 \
       --min-instances 1
     ```

5. **Use cicd.sh script**
   - If you have a deployment script, make it executable and run it:
     ```pwsh
     chmod +x ./cicd.sh
     ./cicd.sh
     ```

6. **Update URLs and Redeploy**
   - After initial deployment, update `WORKER_URL` and `CLOUD_RUN_URL` in `env.yaml` with the actual Cloud Run URL, then redeploy using the same deploy command above.

7. **Configure Cloud Run Settings**
Update the deployed service with these specifications:
- **Memory Limit**: 4GiB
- **CPU Limit**: 2
- **Request Timeout**: 1500 seconds
- **Min Scaling**: 1

8. **Set up Cloud Tasks**
   - Ensure Cloud Tasks queue is created and configured to trigger the Cloud Run endpoint. 

9. **One-Time Infrastructure Setup**
   - **Cloud Tasks Queue**: Create and configure the queue to trigger the Cloud Run endpoint. See [setup_tasks.py](setup_tasks.py) for an example Python script.
   - **Big Query Table Creation**: Create BigQuery table to keep track of SDF count per advertiser level. See [setup_tasks.py](setup_tasks.py) for an example Python script.
   - **Cloud Storage Bucket**: Create a bucket in Google Cloud Console and configure a lifecycle rule to delete objects older than 1 day.
   - **Firestore Collection**: Let the application create the `sdf_jobs` collection programmatically. After creation, configure a TTL policy on the `expireAt` field. Do not create the collection manually.

10. **Verify Firestore, BigQuery, and Storage access**
   - Make sure the service account has read/write access to all required resources.

11. **Test the service**
   - Upload an SDF file and monitor logs and notifications for job status.

### Email Notification (Optional)

Most users are notified by email about the status of their DV360 file uploads automatically.
To enable custom notifications, you can set up email delivery using the SendGrid Email API.
Refer to the [SendGrid setup guide](https://sendgrid.com/en-us) and configure the required variables in your `env.yaml` for the Cloud Run service.

### Email/Template Format

**Template 1: Single Job Failure Notification**
```json
{
   "advertiser_id": "123456",
   "insertion_order_id": "789012",
   "error_details": "Upload failed (400): Invalid data",
   "file_name": "sdf1.csv",
   "download_link": "https://storage.googleapis.com/..."
}
```

**Template 2: Consolidated (Batch) Quota Failure Notification**
```json
{
   "advertiser_id": "123456",
   "insertion_order_id": "789012",
   "error_details": "The upload process was stopped due to a DV360 quota limit...",
   "files": [
      {
         "file_name": "batch_file_2.csv",
         "download_link": "https://storage.googleapis.com/link-to-file-2..."
      },
      {
         "file_name": "batch_file_3.csv",
         "download_link": "https://storage.googleapis.com/link-to-file-3..."
      }
   ]
}
```

**Note:**
- Email notifications are sent for both single job failures and consolidated quota failures.
- The notification logic uses environment variables for API credentials and template IDs.
- For more details, see the notification functions in `app.py`.

For issues and questions:
- Check Cloud Logging for detailed error messages
- Review Firestore job status collection

## SDF Cloning

The SDF cloning feature lets users replicate (clone) an existing campaign and its associated objects — Insertion Orders (IOs), Line Items, Ad Groups, Ads, and targeting settings — and adapt them for a new deployment. The cloned data is treated as a fresh campaign creation request so users can modify fields, change names, or create new IOs/Line Items/Ad Groups/Ads before generation.

- Cloned campaigns are treated as brand-new campaign creation requests; default IDs are not reused.
- Campaign names must be unique within the advertiser account. The tool will warn on duplicates and require a new name.
- When creating a new IO using existing settings, the IO name will be reset (user-editable) and the IO status will default to "draft".
- Any field the user edits in the UI should be validated on submit; invalid values are rejected with helpful error messages.

- The tool validates required fields, numeric ranges, and targeting formats before generating the SDF files.
- Output: one or more CSV files matching DV360 SDF format, packaged into a zip file for download.
- The user extracts the zip and uploads the CSVs to DV360 via its SDF upload tool. 


## Telemetry Solution (Optional)

The DV360 Telemetry Solution automates the recording and transmission of post-launch data from client environments to a Google dashboard, providing insights into performance, business metrics, and feature usage.

See [Telemetry Solution Details](DV360-Telemetry/README.md) for full architecture, setup, and deployment instructions.

Important: this repository uses several third-party libraries (including one commercial dependency). See [THIRD_PARTY.md](THIRD_PARTY.md) for licensing and installation notes.

---

