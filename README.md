# Crisis & Health Interoperability Hub

Unified public data & API bank (Indonesia) built with **Next.js App Router**, **Tailwind CSS**, **Recharts**, and **Leaflet**. Designed as a standalone interoperability layer that serves standardized JSON APIs and 3-format visual explorers (**Table**, **Trend & Chart**, and **Interactive Spatial Map**) across health and crisis surveillance platforms.

## Features

- **Unified API Bank (`GET /api/v1/catalog`, `GET /api/v1/[id]`):** Standardized REST JSON endpoints with CORS enabled, in-memory TTL caching, single-flight deduplication, and disk snapshot fallbacks.
- **3-Format Visual Explorer:**
  - **Table View:** Searchable, paginated table with KPI summary cards and clickable official source links.
  - **Trend & Chart View:** Multi-year and regional comparison charts powered by Recharts.
  - **Spatial Map View:** Interactive Leaflet map where clicking any station or province updates the detail panel.
- **Live Connector Editor (`PATCH /api/v1/catalog`):** Edit connector name, category, auth type, official source URL, API endpoint, and toggle enabled views (`Table`, `Chart / Trend`, `Spatial Map`).

## Included Connectors (Milestone 3 — 10 Items)

| ID | Dataset | Source | Endpoint |
|---|---|---|---|
| `water-level` | Indonesia Water Level Monitoring (Katulampa & Greater Jakarta TMA) | Jakarta Water Resources Agency (Posko Banjir) | `/api/v1/water-level` |
| `pos-duga-air` | Indonesia National Water Gauging Stations (1,353 Pos Duga Air - PUPR) | Ministry of Public Works (PUPR / SIGI GeoAPI) | `/api/v1/pos-duga-air` |
| `indonesia-poverty` | Indonesia Poverty Index (BPS WebAPI - Var 192 & 621) | Statistics Indonesia (BPS WebAPI) | `/api/v1/indonesia-poverty` |
| `indonesia-hdi` | Indonesia Human Development Index / IPM (BPS WebAPI - Var 2207) | Statistics Indonesia (BPS WebAPI) | `/api/v1/indonesia-hdi` |
| `indonesia-density` | Indonesia Population Density (BPS WebAPI - Var 141) | Statistics Indonesia (BPS WebAPI) | `/api/v1/indonesia-density` |
| `indonesia-wash` | Indonesia Safe Water & Sanitation / WASH (BPS WebAPI) | Statistics Indonesia (BPS WebAPI) | `/api/v1/indonesia-wash` |
| `indonesia-elderly` | Indonesia Vulnerable Population — Elderly 60+ (BPS WebAPI) | Statistics Indonesia (BPS WebAPI) | `/api/v1/indonesia-elderly` |
| `indonesia-immunization` | Indonesia Complete Basic Immunization & Measles Coverage (BPS WebAPI) | Statistics Indonesia (BPS WebAPI) | `/api/v1/indonesia-immunization` |
| `indonesia-air-quality` | Indonesia Air Quality & PM2.5 / US AQI Monitor (38 Provinces) | Open-Meteo Air Quality API | `/api/v1/indonesia-air-quality` |
| `indonesia-earthquakes` | Indonesia Seismic & Earthquake Early Warning Feed (USGS M3.5+) | USGS Earthquake Hazards Program | `/api/v1/indonesia-earthquakes` |

## Setup

```bash
cp .env.example .env
# Add your BPS_API_KEY in .env

npm install
npm run dev
```

Open **http://localhost:3020**.
