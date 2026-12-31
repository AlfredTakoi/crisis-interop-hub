# Crisis & Health Interoperability Hub

Unified public data & API bank (Indonesia) built with **Next.js App Router**, **Tailwind CSS**, **Recharts**, and **Leaflet**. Designed as a standalone interoperability layer that serves standardized JSON APIs and 3-format visual explorers (**Table**, **Trend & Chart**, and **Interactive Spatial Map**) across health and crisis surveillance platforms.

## Features

- **Unified API Bank (`GET /api/v1/catalog`, `GET /api/v1/[id]`):** Standardized REST JSON endpoints with CORS enabled, in-memory TTL caching, single-flight deduplication, and disk snapshot fallbacks.
- **3-Format Visual Explorer:**
  - **Table View:** Searchable, paginated table with KPI summary cards and clickable official source links.
  - **Trend & Chart View:** Multi-year and regional comparison charts powered by Recharts.
  - **Spatial Map View:** Interactive Leaflet map where clicking any station or province updates the detail panel.
- **Live Connector Editor (`PATCH /api/v1/catalog`):** Edit connector name, category, auth type, official source URL, API endpoint, and toggle enabled views (`Table`, `Chart / Trend`, `Spatial Map`).

## Included Connectors (Milestone 1 — 4 Items)

| ID | Dataset | Source | Endpoint |
|---|---|---|---|
| `water-level` | Indonesia Water Level Monitoring (Katulampa & Greater Jakarta TMA) | Jakarta Water Resources Agency (Posko Banjir) | `/api/v1/water-level` |
| `pos-duga-air` | Indonesia National Water Gauging Stations (1,353 Pos Duga Air) | Ministry of Public Works (PUPR / SIGI GeoAPI) | `/api/v1/pos-duga-air` |
| `indonesia-poverty` | Indonesia Poverty Index (P0, 38 Provinces & 514 Regencies) | Statistics Indonesia (BPS WebAPI - Var 192 & 621) | `/api/v1/indonesia-poverty` |
| `indonesia-hdi` | Indonesia Human Development Index / IPM (38 Provinces) | Statistics Indonesia (BPS WebAPI - Var 2207) | `/api/v1/indonesia-hdi` |

## Setup

```bash
cp .env.example .env
# Add your BPS_API_KEY in .env

npm install
npm run dev
```

Open **http://localhost:3020**.
