# Jal Mitra (ಜಲ ಮಿತ್ರ) 💧

> **Vijayapura District Water Quality Reporting & Resolution Tracking System**  
> **Origin:** VTU 1BCP308 — Community / Societal Project (Topic 54), engineered for real-world municipal & Gram Panchayat operations.

[![VTU 1BCP308](https://img.shields.io/badge/VTU-1BCP308%20Community%20Project-blue.svg)](https://vtu.ac.in)
[![SDG 6](https://img.shields.io/badge/UN%20SDG-6%3A%20Clean%20Water%20%26%20Sanitation-00AED9.svg)](https://sdgs.un.org/goals/goal6)
[![Bilingual](https://img.shields.io/badge/Languages-English%20%7C%20%E0%B2%95%E0%B2%A8%E0%B3%8D%E0%B2%A8%E0%B2%A1-green.svg)](#-roles--application-flows)
[![Stack](https://img.shields.io/badge/Stack-Cloudflare%20Workers%20%2B%20R2%20%2B%20Supabase-F38020.svg)](#-architecture--tech-stack)

---

## 📌 Overview

**Jal Mitra (ಜಲ ಮಿತ್ರ)** is a bilingual (**English & ಕನ್ನಡ**), security-hardened public drinking-water grievance redressal and field-operations platform built for **Vijayapura (Bijapur) District, Karnataka** — covering all **13 Taluks**, **15 Urban Local Bodies** (Vijayapura City Corporation [35 wards], 5 TMCs [115 wards], and 9 Town Panchayats [155 wards] = **305 Urban Wards**), **328+ primary Gram Panchayat villages**, and **unlisted hamlets / tandas**:

1. **Resident Portal (`/resident`):** Zero-account reporting in under 60 seconds with cascading `Taluk → Urban ULB + Ward / Rural Village (+ Other village/tanda)` selection, automatic draft recovery, per-taluk water control helplines, official bilingual public advisories, lost-ticket recovery by mobile number, Before/After proof visibility, FTK water-quality readings, and two-way citizen confirmation or reopen.
2. **Multi-Section Department Officer Console (`/department/*`):** Role-scoped operations workspace (`district_admin`, `taluk_officer`, `ulb_officer`) featuring **Command Overview & SLA Analytics**, searchable/exportable **Complaint Queue**, full-district **GIS Map** (exact GPS + approximate ULB/Taluk pins), **Hotspots & Bilingual Advisories** publisher, **Field Staff / Linemen Directory**, 1-tap **Call / WhatsApp Dispatch**, **After-work proof photo** uploads, and **Field Test Kit (FTK)** logging.

---

## 🔄 Roles & Application Flows

```text
PUBLIC LANDING PAGE (/) — Live Vijayapura Monitor, Official Advisories, 4-Stage Workflow & Quick Track
└── ROLE PORTAL (/portal) — Session-Aware Role Selector
    ├── Resident Portal (/resident) — No Login Required
    │   ├── 1. District Status (/resident)
    │   │      • Official Bilingual Advisories + Open Contamination Hotspot Banners (>= 3 open in 7d)
    │   │      • Open / Resolved KPIs, all 13 Taluk cards, emergency helpline directory
    │   ├── 2. Report Water Issue (/resident/report)
    │   │      • 6 categories (auto-mapped to Critical/High/Normal SLA priority)
    │   │      • Cascading Taluk -> Urban ULB+Ward OR Rural Searchable Village (+ Other hamlet/tanda)
    │   │      • Optional GPS + EXIF-stripped photo + session draft recovery + dynamic taluk helpline
    │   └── 3. Track My Report (/resident/track/:ticket)
    │          • Lookup by Ticket ID OR recover lost tickets by Mobile Number + Taluk
    │          • Shows assigned lineman contact, Department's After-work photo, FTK pH/chlorine card
    │          • 4-step timeline + resident Confirm Fixed / Reopen verification
    │
    └── Department Officer Console (/department/*) — Authenticated, Jurisdiction-Scoped
        ├── 1. Command Overview (/department)
        │      • Live KPIs (Open, SLA Overdue, Critical, Resolved 30d, Avg Resolution Hours)
        │      • Clickable active hotspots, active advisories, category breakdown, 13-Taluk SLA table
        ├── 2. Complaint Queue (/department/queue)
        │      • Search (`q`), Status/Overdue pills, Taluk -> ULB -> Area -> Category -> Lineman -> Sort
        │      • CSV Export (formula-injection safe) & Print view
        │      • Action Sheet: Before/After photos, FTK form, 1-tap Call & WhatsApp lineman dispatch,
        │        full state machine (`Assign & Start`, `Progress / Reassign`, `Resolve w/ Proof`, `Reject`)
        ├── 3. District GIS Map (/department/map)
        │      • Plots up to 250 matching complaints across Vijayapura (solid exact GPS + dashed approx pins)
        ├── 4. Hotspots & Advisories (/department/advisories)
        │      • 1-click prefill from auto-detected hotspots, publish & clear bilingual public advisories
        └── 5. Field Staff (/department/staff)
               • Linemen directory across all 13 taluks with live open workload, Add & Activate/Deactivate
```

---

## 🛡️ Security Architecture (Real-World Vulnerability Mitigations)

* **Zero Browser DB / Storage Exposure:** The React SPA never contacts Supabase or R2 directly. All credentials remain inside the Cloudflare Worker (`SUPABASE_SERVICE_ROLE_KEY` secret + private `MEDIA` R2 binding).
* **Server-Side Officer Jurisdiction Enforcement:** Every admin API route (`GET/PATCH /api/admin/reports/*`, `/overview`, `/linemen`, `/advisories`, `/export.csv`) enforces `officer.taluk_id` and `officer.ulb_id` server-side — cross-jurisdiction access returns `403 FORBIDDEN_JURISDICTION`.
* **PostgreSQL RLS Deny-All + Atomic PL/pgSQL RPCs:** Row Level Security is enabled on every table (`taluks`, `linemen`, `officers`, `reports`, `report_logs`, `advisories`) with zero public policies and revoked `anon`/`authenticated` grants. Mutations lock rows with `pg_advisory_xact_lock`.
* **Privacy-Preserving Citizen Identity:** Mobile numbers are never stored in plaintext — only keyed `HMAC-SHA256(PHONE_PEPPER, phone)` digests verify ownership on confirm/reopen and phone ticket recovery.
* **Private Media, EXIF Stripping & Magic-Byte Sniffing:** Client canvas redraw strips EXIF GPS/camera metadata; Worker validates binary JPEG/PNG/WebP headers, cleans up orphaned R2 objects on DB errors, and serves photos with `Content-Security-Policy: default-src 'none'; sandbox` and `X-Content-Type-Options: nosniff`.
* **CSRF, Session & Rate-Limit Hardening:** `__Host-jm_session` (`HttpOnly; Secure; SameSite=Strict`) with sliding renewal, strict `Origin`/`Sec-Fetch-Site` checks, CSV formula-injection neutralization, honeypot spam trapping, and Cloudflare Workers Rate Limiting (`RL_API`, `RL_TRACK`, `RL_WRITE`, `RL_LOGIN`).

---

## 💻 Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, Lucide Icons, self-hosted `Inter` & `Noto Sans Kannada` |
| **Backend API** | Unified Cloudflare Worker (`@cloudflare/vite-plugin`) + **Hono** + **Zod 4** |
| **Database & Staff Auth** | **Supabase PostgreSQL** (tables + PL/pgSQL RPCs) + **Supabase Auth** (`officers` allow-list with roles & jurisdiction) |
| **Photo Storage** | **Cloudflare R2** (private `MEDIA` bucket for `reports/*` and `resolutions/*`) |
| **Mapping** | **Leaflet.js + OpenStreetMap** |

---

## 🚀 Getting Started

### 1. Instant Local Preview (Zero External Keys Needed)
On `localhost`, when `.dev.vars` holds the placeholder `SUPABASE_URL`, the Worker automatically uses Miniflare's local R2-backed store seeded with all 13 Vijayapura taluks, 14 linemen, realistic overdue/FTK reports, a Ward 12 hotspot, and an active bilingual boil-water advisory:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`:
* **Resident Demo:** Track `JM-7K4Q2X` (open), `JM-2H6V8C` (resolved — confirm/reopen with phone `9876543210`), or recover tickets via **Find by Mobile Number** (`9876543210` in Vijayapura).
* **Department Demo (localhost preview only, password `JalMitra@2026`):**
  * District Executive Engineer (all 13 taluks): `pdo@jalmitra.local`
  * Basavana Bagewadi Taluk Officer (jurisdiction-scoped): `bagewadi@jalmitra.local`

### 2. Production Deployment (Supabase + Cloudflare Workers & R2)

1. Run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) and [`supabase/seed.sql`](supabase/seed.sql) in the Supabase SQL Editor.
2. Create officer users in **Supabase Auth → Users**, then insert them into `public.officers` with their jurisdiction role (`district_admin`, `taluk_officer`, or `ulb_officer`):
   ```sql
   insert into public.officers (auth_user_id, email, full_name, designation, role, taluk_id, ulb_id)
   values ('<AUTH-UUID>', 'ee.vijayapura@karnataka.gov.in', 'Officer Name', 'Executive Engineer', 'district_admin', null, null);
   ```
3. Configure `.dev.vars` locally (copy `.dev.vars.example`) or push secrets to Cloudflare:
   ```bash
   npx wrangler r2 bucket create jal-mitra-media
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put SUPABASE_ANON_KEY
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put PHONE_PEPPER
   npm run deploy
   ```

### 3. Verification Commands
```bash
npm run typecheck   # Strict TypeScript check across React SPA + Cloudflare Worker
npm run build       # Production Worker + Client bundle
npm test            # Full 8-suite E2E & security verification against workerd
```

---

## 📜 License
MIT License — developed for community public-good water governance under **VTU 1BCP308**.
