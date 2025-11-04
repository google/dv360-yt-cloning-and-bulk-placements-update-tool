# Third-party components

This project depends on a number of third-party libraries. This document highlights commercial or special-case dependencies and provides quick commands to generate a full license list and to scan for secrets.

## Notable dependencies

- **aspose-cells** (Python package `aspose-cells`)
  - Type: Commercial / proprietary
  - Purpose: Excel / SDF / spreadsheet processing
  - Notes: Requires a paid license for production use. The package and any license keys MUST NOT be committed to this repository. Obtain a license from https://products.aspose.com/cells/ and install in your deployment environment.
  - Install (example):
    ```pwsh
    pip install aspose-cells==24.2.0
    ```

- **Google Cloud libraries** (e.g. `google-cloud-storage`, `google-cloud-firestore`, `google-cloud-bigquery`, `google-cloud-tasks`)
  - Type: Open-source (Google; typically Apache-2.0)
  - Purpose: Interacting with GCP services

- **Data & scientific libs** (`numpy`, `pandas`, `pyarrow`)
  - Type: Open-source (BSD / Apache variants)
  - Purpose: Data processing

- **Framework & HTTP libs** (`Flask`, `requests`, `gunicorn`)
  - Type: Open-source (BSD / Apache / MIT variants)

This is not a complete list. See `Backend/requirements.txt` and `Frontend/package-lock.json` for full dependency lists.

## Licensing guidance

- Commercial components (like `aspose-cells`) require you to obtain licenses from the vendor. Document where to get the license and how to configure it (environment variable, license file, etc.) in your deploy docs. Do NOT commit license files or keys.
- For open-source packages, verify their licenses if you have organizational policies restricting specific licenses. Most packages used here are permissive (Apache, BSD, MIT), but you should confirm.


