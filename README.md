# Smart City Traffic Intelligence

<div align="center">

![Smart City Traffic Intelligence Banner](docs/screenshots/dashboard.jpg)

**AI-Powered Traffic Congestion Intelligence Platform**

[![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-UI%20System-38B2AC?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Leaflet](https://img.shields.io/badge/Maps-Leaflet%20%2B%20OpenStreetMap-199900?logo=leaflet&logoColor=white)](https://leafletjs.com/)
[![scikit-learn](https://img.shields.io/badge/ML-scikit--learn-F7931E?logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![JWT](https://img.shields.io/badge/Auth-JWT-000000?logo=jsonwebtokens&logoColor=white)](https://jwt.io/)
[![License](https://img.shields.io/badge/License-Unspecified-lightgrey)](#license)

</div>

---

## Overview

Smart City Traffic Intelligence is an end-to-end urban traffic intelligence platform that transforms parking violation data into actionable congestion insights. The system combines machine learning, geospatial analytics, live camera intelligence, OCR-based evidence capture, and role-based workflows to help traffic authorities understand where congestion is forming, why it is happening, and where enforcement should be deployed next.

This project is built for hackathons, research portfolios, recruiters, and production-minded GitHub showcases. It is designed to feel like a real smart-city command platform rather than a demo dashboard.

### What it does

- Detects traffic and parking congestion hotspots with DBSCAN-based clustering.
- Forecasts future violation activity using historical patterns.
- Provides an AI traffic copilot for natural-language operational questions.
- Visualizes city-wide risk on an interactive map intelligence layer.
- Processes live camera feeds, OCR evidence, and number plate records.
- Generates executive reports and enforcement recommendations.
- Supports role-based authentication for administrators, analysts, officers, and guests.

### Dataset

- 298,445 real-world parking violation records
- Bengaluru traffic dataset
- Multiple police stations and junctions
- Historical violation trends across date, time, station, and location dimensions

---

## Problem Statement

Cities often manage traffic enforcement reactively. Raw violation records, camera observations, and station-level reports are scattered across systems, making it difficult to answer the most important questions in time:

- Where are the recurring congestion hotspots?
- Which junctions need immediate patrol coverage?
- Which patterns are likely to worsen in the next few days?
- How can evidence be organized for operational follow-up?
- How do we turn traffic data into decisions, not just charts?

Without predictive and spatial intelligence, authorities are forced to act after congestion has already escalated.

---

## Solution Architecture

Smart City Traffic Intelligence solves this by combining four layers:

1. Data ingestion and normalization from CSV and operational sources.
2. AI/ML model training for hotspot detection and violation forecasting.
3. Interactive intelligence surfaces for dashboard, map, copilot, and reports.
4. Secure operational tooling for evidence, camera feeds, authentication, and role-based access.

The architecture is intentionally modular so each capability can evolve independently while sharing the same data backbone.

---

## Feature List

### Core Intelligence

- Executive Dashboard with city-wide KPIs and summary cards.
- Digital Twin Command Center for operational monitoring.
- Interactive Map Intelligence with hotspot overlays and geo-visualization.
- DBSCAN Hotspot Detection for dense violation clusters.
- Violation Forecasting for short-term planning and trend visibility.
- Enforcement Recommendation Engine for patrol prioritization.
- AI Traffic Intelligence Copilot for natural-language insights.
- Traffic Analytics for temporal and spatial reporting.

### Operational Modules

- Executive Reports with export-ready summaries.
- Model Training Center with metrics, artifacts, and training controls.
- Live Camera Intelligence for feed-based monitoring.
- OCR and number plate recognition for evidence enrichment.
- Evidence Vault for traceable media and operational records.
- Data Ingestion Pipeline for CSV onboarding.
- What-If Scenario Simulator for planning and response testing.
- Role-Based Authentication with JWT.

---

## AI / ML Pipeline

```mermaid
flowchart LR
    A[Raw Traffic Dataset] --> B[Ingestion Pipeline]
    B --> C[Cleaning & Validation]
    C --> D[Feature Engineering]
    D --> E[Hotspot Detection Model]
    D --> F[Forecasting Model]
    D --> G[Recommendation Logic]
    E --> H[Model Registry]
    F --> H
    G --> I[Operational Insights]
    H --> J[Dashboard / Reports / Copilot]
    I --> J
```

### Pipeline stages

- Data ingestion: CSV records are loaded, normalized, and validated.
- Feature engineering: time, location, and station context are prepared for modeling.
- Hotspot detection: clustering identifies spatially dense enforcement zones.
- Forecasting: historical trends are converted into future activity estimates.
- Insight generation: model outputs are surfaced through dashboard, map, copilot, and reports.

---

## System Architecture Diagram

```mermaid
flowchart TB
    U[Users\nAdmin / Analyst / Officer / Guest]

    subgraph FE[Frontend]
        A1[Dashboard]
        A2[Command Center]
        A3[Map Intelligence]
        A4[Forecasting UI]
        A5[Reports & Training]
        A6[AI Copilot]
        A7[Camera & Evidence Views]
    end

    subgraph API[FastAPI Backend]
        B1[Auth Service]
        B2[Analytics Service]
        B3[Hotspot Engine]
        B4[Forecast Engine]
        B5[Training Pipeline]
        B6[OCR / Evidence Service]
        B7[Recommendation Engine]
    end

    subgraph DB[Persistence Layer]
        C1[(PostgreSQL)]
        C2[(Model Registry)]
        C3[(Model Metrics)]
        C4[(Forecast Cache)]
        C5[(Hotspot Records)]
        C6[(Evidence Records)]
    end

    U --> FE
    FE --> API
    API --> DB
    DB --> FE
```

---

## Database Flow Diagram

```mermaid
flowchart LR
    V[Violation Records] --> S[SQLAlchemy Models]
    S --> A[Analytics Queries]
    S --> H[Hotspot Detection]
    S --> F[Forecast Generation]
    S --> R[Recommendations]
    S --> C[Copilot Context]

    H --> M[(Hotspot Cache / Registry)]
    F --> F1[(Forecast Cache)]
    A --> M1[(Model Metrics)]
    R --> E[(Evidence Vault)]
    C --> D[(Dashboard & Map Views)]
```

---

## User Workflow Diagram

```mermaid
flowchart TD
    L[Login] --> D[Dashboard]
    D --> M[Map Intelligence]
    D --> C[Command Center]
    D --> F[Forecasting]
    D --> T[Training Center]
    D --> R[Reports]
    D --> A[AI Copilot]
    D --> V[Live Camera & Evidence]
    M --> E[Enforcement Planning]
    F --> P[Proactive Deployment]
    A --> Q[Ask Questions in Natural Language]
```

---

## Module Breakdown

### Frontend

- React + TypeScript + Vite application shell.
- Map and dashboard views for rapid intelligence consumption.
- Page-level modules for analytics, forecast, reports, training, and camera intelligence.
- Centralized API wrapper with request timeout handling.

### Backend

- FastAPI route layer for auth, analytics, training, forecasting, and evidence.
- Service layer for hotspot detection, forecast generation, recommendations, and ingestion.
- SQLAlchemy models for violations, models, forecasts, evidence, and users.
- JWT authentication and role-based route protection.

### AI / Data Layer

- DBSCAN for spatial hotspot detection.
- Forecasting models for time-series trend prediction.
- OCR support for camera evidence enrichment.
- Recommendation logic for operational prioritization.

---

## Screenshots

### Authentication and onboarding

<div align="center">

| Login | Data Ingestion |
|---|---|
| ![Login](docs/screenshots/login.jpg) | ![Data Ingestion](docs/screenshots/data-ingestion.jpg) |

</div>

### Core intelligence views

<div align="center">

| Dashboard | Command Center | Map Intelligence |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.jpg) | ![Command Center](docs/screenshots/command-center.jpg) | ![Map Intelligence](docs/screenshots/map-intelligence.jpg) |

</div>

### Forecasting and enforcement

<div align="center">

| Forecast | Enforcement | AI Copilot |
|---|---|---|
| ![Forecast](docs/screenshots/forecast.jpg) | ![Enforcement](docs/screenshots/enforcement.jpg) | ![AI Copilot](docs/screenshots/ai-copilot.jpg) |

</div>

### Analytics and reporting

<div align="center">

| Analytics | Reports | Training Center |
|---|---|---|
| ![Analytics](docs/screenshots/analytics.jpg) | ![Reports](docs/screenshots/reports.jpg) | ![Training Center](docs/screenshots/training-center.jpg) |

</div>

### Model and live operations

<div align="center">

| Model Metrics | Live Camera | Simulator |
|---|---|---|
| ![Model Metrics](docs/screenshots/model-metrics.jpg) | ![Live Camera](docs/screenshots/live-camera.jpg) | ![Simulator](docs/screenshots/simulator.jpg) |

</div>

---

## Machine Learning Models

### 1. DBSCAN Hotspot Detection

DBSCAN is used to identify spatially dense clusters of violations without requiring a pre-defined number of clusters. This is well suited to traffic data because enforcement hotspots are naturally irregular in shape and density.

Why it works here:

- Detects dense junction-level clusters.
- Handles noise and outlier violations well.
- Adapts to real city layouts better than fixed-grid approaches.

Output:

- hotspot clusters
- noise count
- cluster coverage metrics
- hotspot intensity score

### 2. Forecasting Engine

The forecasting engine uses historical daily violation counts to estimate future congestion activity. It produces short-term trend projections for operational planning.

Why it matters:

- Helps teams prepare for upcoming risk spikes.
- Supports weekly deployment planning.
- Gives a forward-looking view instead of only historical reporting.

Output:

- tomorrow forecast
- 7-day forecast
- 30-day forecast
- RMSE / MAE-based model quality signals

### 3. AI Traffic Copilot

The copilot acts as a natural-language intelligence layer on top of the platform. It is grounded in platform data and can summarize hotspots, trends, forecasts, and recommendations in natural language.

Use cases:

- Ask where hotspots are concentrated.
- Ask which stations are experiencing rising violations.
- Ask for enforcement priorities or summary trends.

### 4. OCR Pipeline

The OCR and number plate recognition flow supports evidence capture from camera feeds.

Typical steps:

- ingest live or uploaded frames,
- detect text and license plate patterns,
- associate evidence with violation records,
- store traceable artifacts in the evidence vault.

---

## DBSCAN Hotspot Detection Explanation

The platform uses DBSCAN because traffic hotspots are not evenly distributed in a grid. A single junction can accumulate violations in a tight spatial cluster, while nearby roads may remain quiet. DBSCAN identifies these dense areas without needing a fixed cluster count.

Benefits:

- No pre-specified cluster count required.
- Robust to noise and outliers.
- Good fit for geographic enforcement patterns.
- Useful for discovering emerging problem zones.

In this project, the hotspot engine converts latitude and longitude into geographic coordinates, clusters the data, and returns a ranked operational view of hotspot risk.

---

## Forecasting Engine Explanation

The forecasting engine models daily violation volume from historical records. It uses time-aware features such as day index, weekday, and month to estimate future demand.

Operational value:

- anticipates near-term enforcement pressure,
- supports shift planning,
- provides early warning for congestion-prone periods,
- gives city teams a simple trend-based forecast layer.

The system persists forecast outputs into the database so the frontend can show future volume predictions consistently across dashboard and reports.

---

## AI Copilot Explanation

The AI copilot is designed as an intelligence assistant for city operations. It is not just a chatbot. It is grounded in platform data and can summarize hotspots, trends, forecasts, and recommendations in natural language.

Practical examples:

- “Where are the highest-risk zones today?”
- “Which police stations need additional deployment?”
- “What changed in the last 7 days?”
- “Summarize the strongest hotspot clusters.”

The goal is to reduce friction between raw analytics and action.

---

## OCR Pipeline Explanation

The OCR pipeline supports live camera intelligence and evidence collection.

Flow:

1. Capture a camera frame or uploaded image.
2. Run image preprocessing and OCR.
3. Extract readable text and license plate candidates.
4. Associate the result with a violation or evidence record.
5. Store the artifact in the evidence vault for review and audit.

This creates a traceable chain from camera feed to operational record.

---

## Performance Metrics

The current pipeline was optimized to keep runtime practical on the real dataset.

### Verified benchmark snapshot

- Training dataframe build: capped at 20,000 rows for model training workflow.
- Hotspot model run: optimized by sampling coordinates for clustering.
- Forecast model run: fast daily aggregation and regression path.
- Full pipeline runtime: under 1 second in direct local execution on the capped path.

### Model outputs from the real dataset

- Hotspot detection returns cluster counts, coverage, and silhouette-based quality signals.
- Forecasting returns RMSE, MAE, and normalized accuracy values.
- The platform persists metrics and model registry entries after training.

> Note: the repository also contains real-world data and generated artifacts in local development history. The updated ignore rules prevent future generated files from being pushed.

---

## API Overview

### Authentication

- `POST /api/auth/login`
- `POST /api/auth/signup`
- `POST /api/auth/refresh`
- `GET /api/auth/profile`

### Intelligence & Analytics

- `GET /api/dashboard/kpis`
- `GET /api/analytics/dashboard`
- `GET /api/temporal-analytics`
- `GET /api/copilot`
- `GET /api/models`

### Operational Modules

- `GET /api/map`
- `GET /api/hotspots`
- `GET /api/forecast`
- `GET /api/recommendations`
- `GET /api/command-center`
- `GET /api/training-center`
- `POST /api/training-center/train`

### Evidence and Camera

- `GET /api/camera-center`
- `GET /api/evidence`
- `POST /api/evidence`
- `POST /api/upload`

---

## Dataset Information

### Source characteristics

- Real-world Bengaluru parking violation dataset.
- 298,445 total records.
- Multiple police stations and junctions.
- Historical date, time, and geo-location coverage.

### Useful fields

- Violation type
- Latitude and longitude
- Police station
- Junction name
- Validation status
- Created date and time
- Time-derived features such as weekday and month

### Why the dataset matters

The dataset is rich enough to support spatial clustering, temporal forecasting, operational summaries, and enforcement planning. It mirrors the type of messy, city-scale data real traffic authorities work with.

---

## Project Structure

```text
Smart-City-Traffic-Intelligence/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── auth/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── services/
│   ├── scripts/
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── data/
│   └── Bengaluru parking violation datasets
├── docs/
│   └── screenshots/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   └── pages/
│   ├── public/
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
└── README.md
```

---

## Installation Guide

### Prerequisites

- Python 3.12 or newer
- Node.js 18 or newer
- PostgreSQL 15 or newer
- Git

### Clone the repository

```bash
git clone https://github.com/ShaniPratapSingh/Smart-City-Traffic-Intelligence.git
cd Smart-City-Traffic-Intelligence
```

---

## Backend Setup

### 1. Create and activate a virtual environment

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Configure environment variables

Copy the example file and update values as needed.

```bash
cp .env.example .env
```

### 4. Run the backend

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`.

---

## Frontend Setup

### 1. Install dependencies

```bash
cd frontend
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

### 3. Run the frontend

```bash
npm run dev
```

The app will be available at `http://localhost:5173`.

---

## Environment Variables

### Backend `.env`

```env
DATABASE_URL=postgresql://user:password@localhost:5432/smart_city
SECRET_KEY=replace-with-secure-secret
JWT_SECRET=replace-with-secure-secret
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
CSV_PATH=../data/jan_to_may_police_violation.csv
OPENAI_API_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=
MAPMYINDIA_API_KEY=
MAPMYINDIA_CLIENT_ID=
MAPMYINDIA_CLIENT_SECRET=
```

### Frontend `.env`

```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_MAP_PROVIDER=osm
VITE_MAPMYINDIA_API_KEY=
```

---

## Performance Notes

- The training pipeline uses a capped row window for practical local training.
- Hotspot clustering uses coordinate sampling to avoid large clustering overhead on oversized datasets.
- API calls use timeout-aware request handling on the frontend.
- The app is structured for deployment with Docker and environment-based configuration.

---

## Future Enhancements

- Add model comparison and experiment tracking.
- Introduce background jobs for long-running training.
- Add richer map filtering and station-level drill-downs.
- Expand OCR evidence automation and review workflows.
- Add streaming camera analytics and alerting.
- Ship a production deployment profile for cloud hosting.

---

## Contributing

Contributions are welcome. If you want to improve the platform:

1. Fork the repository.
2. Create a feature branch.
3. Make your changes with clear commits.
4. Run the available tests and build checks.
5. Open a pull request with a concise summary of what changed.

Please keep contributions aligned with the project goal: practical, production-minded smart city intelligence.

---

## License

This repository currently does not include a license file. If you plan to publish or reuse the project, add the license that matches your intended distribution model.

---

## Acknowledgments

- Real-world Bengaluru traffic data used for the intelligence workflow.
- OpenStreetMap and Leaflet for map visualization.
- FastAPI, React, PostgreSQL, and scikit-learn for the core platform stack.

---

# 👨‍💻 Author

Shani Pratap Singh

AI/ML Enthusiast | Full-Stack Developer | Smart City Solutions Builder

Developer of Smart City Traffic Intelligence Platform.

Focused on:

- Artificial Intelligence
- Machine Learning
- GIS Intelligence
- Predictive Analytics
- Smart City Technologies

GitHub:
[https://github.com/ShaniPratapSingh](https://github.com/ShaniPratapSingh)

---

# Project Credits

Designed and Developed by

Shani Pratap Singh

This project demonstrates the use of Artificial Intelligence, Forecasting, GIS Intelligence, Hotspot Detection, and Decision Support Systems for smart city traffic management.

---

Built with ❤️ by Shani Pratap Singh
