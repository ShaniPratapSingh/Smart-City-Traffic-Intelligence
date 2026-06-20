# ParkWise AI

<div align="center">

![ParkWise AI Banner](docs/screenshots/dashboard.png)

**AI-Powered Smart City Traffic Intelligence Platform**

[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://postgresql.org)
[![AI](https://img.shields.io/badge/AI-Traffic%20Intelligence-8A2BE2)](https://github.com)
[![Machine Learning](https://img.shields.io/badge/ML-Forecasting%20%26%20Clustering-FF6B6B)](https://scikit-learn.org)
[![GIS](https://img.shields.io/badge/GIS-Map%20Intelligence-2E86DE)](https://www.mapmyindia.com)
[![Open Source](https://img.shields.io/badge/Open%20Source-Available-2ECC71)](https://opensource.org)

</div>

---

## Overview

ParkWise AI is a production-oriented smart-city analytics platform designed to convert raw traffic and parking violation records into actionable urban mobility intelligence. The platform combines modern web application design, geospatial visualization, machine learning, forecasting, and conversational analytics to support city operations teams, analysts, and enforcement officers.

The system is built to answer critical operational questions such as:

- Where are the highest-risk traffic zones?
- Which streets or junctions need immediate enforcement attention?
- What are the likely traffic patterns over the next few days?
- Which areas are becoming congestion hotspots over time?
- How do enforcement resources align with actual risk signals?

ParkWise AI transforms reactive traffic management into proactive intelligence delivery.

---

## The Problem We Solve

Cities face a growing mismatch between enforcement resources and the real-world scale of traffic violations. Traditional traffic monitoring is often fragmented, manual, and delayed. Analysts may receive reports days later, while officers work with limited visibility about where to position patrols effectively.

### Why this matters

- Traffic congestion often worsens because repeated parking violations reduce road capacity.
- Enforcement teams may not know which intersections need immediate attention.
- Decision-makers lack predictive visibility into emerging problem zones.
- Most systems describe incidents after the fact, rather than helping teams prepare ahead.

### Core pain points

1. Low situational awareness for patrol teams.
2. No clear ranking of congestion-prone zones.
3. Limited ability to forecast short-term risk.
4. Poor traceability between evidence, violations, and operational interventions.
5. Difficulty translating raw traffic datasets into decisions.

ParkWise AI addresses these challenges by turning datasets into measurable operational insight.

---

## Our Solution

ParkWise AI offers an end-to-end platform that:

- ingests large-scale traffic and violation records,
- cleans and validates the dataset,
- trains forecasting and hotspot detection models,
- stores and exposes results through a unified API,
- visualizes trends through dashboards and geospatial maps,
- assists users with a natural language AI copilot,
- provides recommendations for enforcement prioritization.

The platform is built around a simple idea: if a city can understand where congestion risk is rising and why, it can respond faster and more intelligently.

---

## Why ParkWise AI Stands Out

ParkWise AI is not just a dashboard. It is a complete intelligence stack for smart city operations.

### It combines

- Data engineering for ingestion and validation
- Machine learning for forecast and hotspot analysis
- GIS-style visualization for spatial interpretation
- Analytics for planning and operational reporting
- AI assistance for decision support
- Role-based workflow design for different city teams

This means the platform can support not only technical users but also officers, analysts, planners, and administrators.

---

## Key Features

### Authentication & Access Control

- Secure login and role-based user access.
- Separate workflows for administrators, analysts, and officers.
- Audit-friendly access patterns for protected operational dashboards.

### Role-Based Access

- **Admin**: system oversight, user administration, and platform-level controls.
- **Analyst**: forecasting, analytics, reports, and training workflows.
- **Officer**: operational map views, patrol guidance, and prioritized recommendations.

### Dataset Ingestion

- Support for large traffic and violation datasets.
- CSV ingestion pipeline for structured records.
- Validation hooks for data quality and consistency.

### Model Training Center

- Dataset validation and statistics.
- Feature engineering previews.
- Training workflows for hotspot and forecast models.
- Model registry support and metric tracking.

### Forecasting Engine

- Daily, weekly, and monthly forecasting outputs.
- Time-based analysis using historical patterns.
- Operational forecast summaries for enforcement planning.

### Hotspot Detection

- Spatial clustering of repeated violations.
- Density, recurrence, and peak-hour analysis.
- Risk scoring for prioritized intervention.

### Map Intelligence

- Interactive geospatial dashboard.
- Heatmaps and hotspot overlays.
- Clusters and risk zones for quick operational interpretation.

### Traffic Analytics

- Temporal visualization by hour, weekday, and month.
- Station-level analysis and violation trend summaries.
- Insights into high-priority operational zones.

### AI Copilot

- Natural language questions about current traffic conditions.
- Database-grounded responses with source summaries.
- Support for hotspot, forecast, and recommendation queries.

### Reports & Recommendations

- Executive summaries.
- Exportable analytics outputs.
- Recommendations aligned with real operational signals.

---

## System Architecture

### High-Level Overview

```mermaid
flowchart LR
    A[Users\nAdmin / Analyst / Officer] --> B[Frontend\nReact + TypeScript]
    B --> C[Backend API\nFastAPI]
    C --> D[(PostgreSQL Database)]
    C --> E[Training Pipeline]
    C --> F[Forecast Engine]
    C --> G[Hotspot Engine]
    C --> H[AI Copilot Service]
    E --> D
    F --> D
    G --> D
    H --> D
    D --> B
```

### Full Platform Architecture

```mermaid
flowchart TB
    subgraph UI[Frontend Layer]
        U1[Dashboard]
        U2[Map Intelligence]
        U3[Forecast Page]
        U4[Reports]
        U5[Training Center]
        U6[AI Copilot]
    end

    subgraph API[Backend Layer]
        A1[Authentication Routes]
        A2[Analytics Service]
        A3[Forecast Service]
        A4[Hotspot Service]
        A5[Recommendation Service]
        A6[Training Service]
        A7[Copilot Insights Layer]
    end

    subgraph DATA[Persistence & Models]
        D1[(Violation Records)]
        D2[(Hotspot Cache)]
        D3[(Forecast Cache)]
        D4[(Model Registry)]
        D5[(Model Metrics)]
        D6[(Evidence Records)]
    end

    U1 --> A2
    U2 --> A4
    U3 --> A3
    U4 --> A2
    U5 --> A6
    U6 --> A7

    A2 --> D1
    A2 --> D2
    A3 --> D3
    A4 --> D2
    A5 --> D1
    A5 --> D2
    A6 --> D4
    A6 --> D5
    A7 --> D1
    A7 --> D2
    A7 --> D3
    A7 --> D6
```

### Analytics and Intelligence Pipeline

```mermaid
flowchart LR
    DS[Traffic Dataset] --> ING[Data Ingestion]
    ING --> CLEAN[Cleaning & Validation]
    CLEAN --> FE[Feature Engineering]
    FE --> TRAIN[Model Training]
    TRAIN --> REG[Model Registry]
    REG --> FORE[Forecasting Engine]
    REG --> HOT[Hotspot Engine]
    FORE --> DB[(Database)]
    HOT --> DB
    DB --> DASH[Dashboard]
    DB --> MAP[Map Intelligence]
    DB --> COP[AI Copilot]
    DB --> REP[Reports]
```

---

## End-to-End Data Flow

```mermaid
flowchart TD
    A[Dataset] --> B[Ingestion]
    B --> C[Cleaning]
    C --> D[Training]
    D --> E[Forecasting]
    E --> F[Hotspot Detection]
    F --> G[Database]
    G --> H[Dashboard]
    G --> I[Map]
    G --> J[AI Copilot]
    G --> K[Recommendations]
```

### Flow Explanation

1. A raw traffic dataset is imported.
2. The backend validates and standardizes records.
3. Training pipelines generate forecast and hotspot models.
4. Results are stored in the database.
5. Dashboards and maps consume the stored outputs.
6. The AI Copilot interprets the same records to answer operational questions.
7. Recommendations are generated from live analytics signals.

---

## AI Pipeline Flow

```mermaid
flowchart TD
    A[Traffic Dataset] --> B[Feature Engineering]
    B --> C[Forecast Model]
    B --> D[Hotspot Model]
    C --> E[Risk Analysis]
    D --> E
    E --> F[Recommendations]
    F --> G[Operational Actions]
```

### Pipeline Details

- The forecast model uses temporal patterns to estimate future violation behavior.
- The hotspot model identifies spatial clusters of recurring violations.
- Risk analysis combines historical intensity, recurrence, and peak-hour behavior.
- Recommendations convert these signals into patrol and enforcement actions.

---

## Training Center

The Training Center is the model operations layer of the platform. It allows analysts to inspect datasets, validate quality, and run training workflows with visibility into model outputs.

### Responsibilities

- analyze dataset coverage and structure,
- inspect record distribution by station, violation type, and vehicle category,
- perform feature engineering steps,
- run training jobs for relevant model components,
- persist model metadata in a registry,
- review metrics after each training run.

### Training Workflow

```mermaid
flowchart LR
    A[Dataset Validation] --> B[Statistics Review]
    B --> C[Feature Engineering]
    C --> D[Training Run]
    D --> E[Model Registry]
    E --> F[Metrics Dashboard]
```

### Training Center Outputs

- training status summaries,
- dataset statistics,
- model artifact references,
- scorecards for model comparisons,
- registry records for reproducibility.

---

## Forecasting Engine

The forecasting engine estimates the future burden of violations based on historical patterns in the dataset.

### Forecast Horizons

#### 1-Day Forecast

- Near-term expectations for upcoming daily activity.
- Useful for immediate scheduling and deployment planning.

#### 7-Day Forecast

- Weekly outlook to inform daily enforcement strategy.
- Helps identify whether risk is increasing or stabilizing.

#### 30-Day Forecast

- Longer-range planning and resource estimation.
- Useful for budget, staffing, and operational planning.

### Forecast Visualization

The frontend provides charts for:

- predicted daily volumes,
- confidence bounds,
- peak-hour estimates,
- enforcement burden recommendations,
- daily and weekly trend summaries.

---

## Hotspot Detection

The hotspot engine identifies high-density concentration zones where repeated violations create significant traffic and operational risk.

### Core logic

- repeated spatial proximity between violation points,
- cumulative density across clusters,
- peak-hour overlap,
- recurrence over time,
- station and junction-based context.

### Outputs

- risk score,
- priority score,
- impact category,
- recommended enforcement action,
- hotspot rank and metadata.

### Risk Scoring Signal Mix

```text
Risk Score =
  (congestion influence)
  + (density contribution)
  + (recurrence contribution)
  + (peak-hour contribution)
  + (validation confidence factor)
```

This allows the platform to highlight the most operationally important zones rather than just the most frequently mentioned locations.

---

## Map Intelligence

The map layer is the visual command surface of the platform.

### Included capabilities

- interactive GIS dashboard,
- violation point overlays,
- hotspot area clustering,
- risk-zone highlighting,
- heatmap-based density interpretation,
- station-level and junction-level focus.

### Map Interactions

- zoom in/out for detail,
- filter by station, violation type, vehicle type, and validation status,
- toggle hotspot clusters and violation points,
- focus on selected high-priority route segments,
- inspect recommended operational actions per hotspot.

### Visual Design Principles

- maintain legibility in dark mode,
- preserve contrast between severity levels,
- avoid excessive saturation,
- ensure that critical hotspots remain clearly recognizable.

---

## AI Copilot

The AI Copilot is designed to assist users with natural language traffic intelligence questions.

### Query Types Supported

- “Which hotspot is most critical?”
- “What violations increased this week?”
- “Which station needs more officers?”
- “What will happen tomorrow?”
- “Show evidence related to this vehicle number.”
- “Summarize the city status.”

### Copilot Behavior

- understands intent from the question,
- retrieves relevant datasets,
- summarizes current conditions,
- cross-references hotspots, forecasts, and evidence,
- returns operationally useful insights rather than generic answers.

### What the Copilot can do

- hotspot analysis,
- forecast analysis,
- violation pattern review,
- officer deployment suggestions,
- camera and evidence triage support,
- executive briefing generation.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind-style UI system, Recharts, Framer Motion, Lucide Icons |
| Backend | FastAPI, SQLAlchemy, Pydantic, Python, Uvicorn |
| Database | PostgreSQL, SQLAlchemy models, query optimization |
| AI / ML | Pandas, NumPy, Scikit-learn, DBSCAN, forecasting routines, model metrics |
| GIS / Visualization | Map-based overlays, clustering logic, spatial analytics |
| Deployment | Docker Compose, environment-based configuration |
| Data Processing | CSV ingestion, feature preparation, analytics pipelines |

---

## Data Model Highlights

The platform relies on several persistent entities to support analytics and reporting.

### Core tables

- `Violation`
- `Hotspot`
- `ForecastCache`
- `ModelMetric`
- `ModelRegistry`
- `EvidenceRecord`
- `CameraFeed`

### Dataset characteristics

- large-scale violation history,
- structured metadata like timestamp, station, route, vehicle, and type,
- geolocation fields for spatial analytics,
- validation fields for operational confidence.

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── routes.py
│   │   ├── auth/
│   │   │   └── auth.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models/
│   │   │   └── models.py
│   │   ├── schemas/
│   │   │   └── schemas.py
│   │   ├── services/
│   │   │   ├── analytics.py
│   │   │   ├── congestion.py
│   │   │   ├── export.py
│   │   │   ├── forecast.py
│   │   │   ├── hotspots.py
│   │   │   ├── ingestion.py
│   │   │   ├── recommendations.py
│   │   │   └── training.py
│   ├── alembic/
│   ├── artifacts/
│   │   └── models/
│   ├── scripts/
│   │   └── ingest.py
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── assets/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── package.json
│   ├── vite.config.ts
│   └── Dockerfile
├── data/
│   ├── jan_to_may_police_violation.csv
│   └── jan_to_may_police_violation_anonymized.csv
├── docs/
│   └── screenshots/
├── docker-compose.yml
└── README.md
```

---

## Installation

### Prerequisites

Make sure the following tools are installed:

- Python 3.12+
- Node.js 20+
- npm or pnpm
- PostgreSQL 16+
- Docker (optional but recommended)
- Git

### Recommended System Requirements

| Requirement | Minimum |
|---|---|
| RAM | 8 GB |
| CPU | 4 core |
| Storage | 5 GB |
| Network | Internet access for package installation |

---

## Environment Variables

The backend uses environment-driven configuration. Example values are listed below.

```env
DATABASE_URL=postgresql://parkwise:parkwise@localhost:5432/parkwise
JWT_SECRET=parkwise-dev-secret-change-in-production
SECRET_KEY=parkwise-dev-secret-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
CSV_PATH=../data/jan_to_may_police_violation.csv
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
OPENAI_API_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=
MAPMYINDIA_API_KEY=
MAPMYINDIA_CLIENT_ID=
MAPMYINDIA_CLIENT_SECRET=
```

### Notes

- Keep secrets out of version control.
- For local development, create a `.env` file in the backend directory.
- For production deployment, store secrets in a secure provider.

---

## Backend Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate      # macOS / Linux
# .venv\Scripts\activate       # Windows
pip install -r requirements.txt
```

### Database Setup

If you are using a local PostgreSQL instance:

```bash
createdb parkwise
```

Then update your `.env` file with the correct `DATABASE_URL`.

### Ingest Dataset

```bash
python scripts/ingest.py
```

This step loads the traffic violation dataset into the database and prepares the application for analytics use.

### Start Backend API

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at:

- http://localhost:8000
- http://localhost:8000/docs (Swagger UI)

---

## Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend typically runs at:

- http://localhost:5173

---

## Docker Setup

The project includes a Docker Compose configuration for running the full stack.

```bash
docker compose up --build
```

### Service mappings

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| PostgreSQL | localhost:5432 |

---

## Run Locally

### Step 1: Start the database

Use PostgreSQL or Docker Compose.

### Step 2: Install backend dependencies

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Step 3: Ingest the dataset

```bash
python scripts/ingest.py
```

### Step 4: Start the backend

```bash
uvicorn app.main:app --reload --port 8000
```

### Step 5: Install frontend dependencies

```bash
cd ../frontend
npm install
npm run dev
```

### Step 6: Open the application

Visit the local frontend URL to begin using the platform.

---

## API Overview

ParkWise AI exposes a wide range of REST APIs for dashboard, analytics, enforcement, and training workflows.

### Authentication APIs

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/auth/login` | POST | Authenticate a user |
| `/api/auth/register` | POST | Create a new user |
| `/api/auth/me` | GET | Retrieve current user profile |
| `/api/auth/sessions` | GET | List active sessions |

### Dataset & Analytics APIs

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/violations` | GET | Fetch violation records |
| `/api/violations/filters` | GET | Retrieve available filter values |
| `/api/dashboard/kpis` | GET | Get dashboard KPI summary |
| `/api/analytics/dashboard` | GET | Get analytics snapshot |
| `/api/analytics/temporal` | GET | Retrieve temporal analytics |
| `/api/summary` | GET | Fetch executive summary |

### Forecast & Recommendation APIs

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/forecast` | GET | Run forecast generation |
| `/api/recommendations` | GET | Generate enforcement recommendations |
| `/api/simulation` | POST | Preview simulation outcomes |

### Hotspot & Map APIs

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/hotspots` | GET | Fetch hotspot ranking results |
| `/api/hotspots/{rank}` | GET | Fetch a specific hotspot |
| `/api/command-center` | GET | Retrieve command-center style metrics |

### Evidence, Camera & Copilot APIs

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/evidence` | GET | Retrieve evidence records |
| `/api/evidence/upload` | POST | Upload supporting evidence |
| `/api/camera-center` | GET | Fetch camera center data |
| `/api/camera-center/connect` | POST | Connect a camera stream |
| `/api/copilot` | GET | Retrieve copilot intelligence summary |

### Training APIs

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/training-center` | GET | Retrieve training dashboard data |
| `/api/training-center/train` | POST | Trigger model training |
| `/api/models` | GET | Fetch model metrics and registry data |

---

## Screenshots

The screenshots below are placeholders for a polished project showcase. Replace them with real visuals before publishing.

### Dashboard

![Dashboard Screenshot](docs/screenshots/dashboard.png)

### Map Intelligence

![Map Intelligence Screenshot](docs/screenshots/map.png)

### Forecasts

![Forecast Screenshot](docs/screenshots/forecast.png)

### Training Center

![Training Center Screenshot](docs/screenshots/training.png)

### AI Copilot

![AI Copilot Screenshot](docs/screenshots/copilot.png)

### Reports

![Reports Screenshot](docs/screenshots/reports.png)

---

## Performance & Scalability

The project is designed to work with large operational datasets.

### Dataset size

- Over **298,445** violation records are part of the dataset footprint.
- The ingestion and analytics layers are built to handle large CSV-based traffic inputs.
- The database-backed architecture supports scalable querying and reporting.

### Scalability considerations

- Database indexing and filtering improve query responsiveness.
- Aggregation endpoints reduce workload for dashboard visualizations.
- Backend services are structured so analytics logic can evolve independently.
- The system is suitable for expansion into real-time feeds, evidence systems, and GIS infrastructure.

---

## Security & Governance Considerations

This project is intended for operational contexts and should be configured carefully in production.

### Recommended controls

- rotate JWT and API secrets,
- use environment variables for secret management,
- restrict admin endpoints to approved users,
- enable HTTPS in deployment,
- audit generated reports and evidence access,
- maintain clear ownership of model artifacts and training outputs.

---

## Demo & Showcase Notes

For hackathon, portfolio, or candidate showcase use cases, the project can be presented as:

- a smart-city intelligence platform,
- a traffic operations dashboard,
- a geospatial anomaly detector,
- an AI-assisted enforcement planning tool,
- a dataset-to-decision pipeline.

When presenting, emphasize:

- end-to-end data processing,
- real geospatial intelligence,
- operational recommendations,
- explainable model outputs,
- practical value for city planners and traffic officers.

---

## Future Roadmap

ParkWise AI is designed for continued evolution.

### Short-term roadmap

- improve model evaluation reporting,
- add richer geospatial analytics,
- add more operational filters and search.

### Medium-term roadmap

- integrate computer vision for image-based detection,
- add OCR pipelines for evidence extraction,
- expand alerting for anomaly detection.

### Long-term roadmap

- build a digital twin city layer,
- add live camera intelligence,
- create an evidence vault with stronger validation workflows,
- support smart enforcement planning at district level,
- connect with external traffic, weather, and transit data.

---

## Contributing

Contributions are welcome.

### How to contribute

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Run validation checks.
5. Submit a pull request with a clear description.

### Contribution ideas

- improve forecast model robustness,
- improve map UX and accessibility,
- add more analytics endpoints,
- strengthen documentation,
- improve model explainability.

---

## Contributors

- **Shani Pratap Singh**

---

## License

This project is licensed under the MIT License.

```text
MIT License

Copyright (c) 2026 ParkWise AI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## FAQ

### Is ParkWise AI only for Bengaluru?

The current implementation uses a Bengaluru-focused dataset, but the architecture is generalizable to other cities.

### Can I use this with other datasets?

Yes. The ingestion and analytics services are designed to support structured traffic and violation records with similar fields.

### Does this project use real-time data?

The current platform is primarily built around recorded datasets and analytics outputs, while the map and copilot layers are designed for future integration with live feeds.

### Is the system suitable for production?

It is a strong foundation for a production-grade platform, especially for analytics, planning, and internal operations workflows.

---

## Quick Reference

### Start backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python scripts/ingest.py
uvicorn app.main:app --reload --port 8000
```

### Start frontend

```bash
cd frontend
npm install
npm run dev
```

### Start with Docker

```bash
docker compose up --build
```

---

## Recommended Presentation Flow

If you are presenting ParkWise AI in a demo, judges' session, or interview, this is a strong flow:

1. Start with the problem statement.
2. Explain how the dataset becomes operational intelligence.
3. Show the map and hotspot detection.
4. Demonstrate the forecast view.
5. Show the training center and model registry.
6. End with the AI Copilot and recommendations.

---

## Portfolio Positioning

ParkWise AI is a strong portfolio project because it demonstrates:

- full-stack development,
- backend API design,
- geospatial thinking,
- machine learning integration,
- data visualization,
- deployable architecture,
- production-minded documentation.

---

## Summary

ParkWise AI is a practical platform that connects raw traffic records to real decisions. It gives cities a way to understand congestion risk, identify high-priority zones, estimate future patterns, and support enforcement teams with data-backed guidance.

The repository is designed to showcase how modern AI, analytics, and software engineering can work together to improve urban operations.

---

## Appendix A — Suggested Demo Script

Use the following simple script for a live demo:

- Open the dashboard and show KPI summaries.
- Highlight the most critical hotspot.
- Zoom into the map and toggle the hotspot layer.
- Move to the forecast page and discuss the weekly pattern.
- Open the AI Copilot and ask, “Which hotspot is most critical?”
- Review recommendations and explain how they tie back to the data.

---

## Appendix B — Example User Journeys

### Analyst journey

An analyst loads the dataset, reviews station distributions, runs training, and validates outputs before generating a report.

### Officer journey

An officer opens the map, sees high-priority zones, and uses the recommendation engine to decide where to deploy enforcement effort.

### Admin journey

An admin monitors access, oversees system configuration, and manages operational readiness.

---

## Appendix C — Design Principles

- clarity over complexity,
- data-grounded recommendations,
- strong visual contrast for decision-making,
- role-appropriate workflows,
- explainability and transparency.

---

## Appendix D — What Makes the Project Valuable

ParkWise AI emphasizes practical utility rather than abstract novelty. It helps answer real questions that city operations teams care about, while also demonstrating a strong software engineering foundation.

---

## Appendix E — Closing Note

This README is intended to reflect the seriousness of the platform and its readiness for professional review. The combination of analytics, forecasting, geospatial intelligence, and AI assistance makes the project suitable for both technical evaluation and real-world discussion.
