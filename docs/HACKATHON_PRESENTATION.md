# ONE BAG OF BLOOD — Hackathon Presentation & Pitch Guide

> **Tagline:** *Every Drop Counts. Every Second Matters.*  
> **Target Region:** Karachi, Pakistan  
> **Tracks / Judging Alignment:** Separated Full-Stack Architecture · Working Core Flows · Privacy & Medical Safety · Live Demo Readiness

---

## 1. Problem Statement
Every day in Karachi, families facing surgeries, trauma, thalassemia, or childbirth complications urgently need compatible blood units. Today, that coordination happens through chaotic, unverified social-media posts and forwarded WhatsApp broadcasts where:
- Blood compatibility (especially rare negative types like `O-`, `AB-`, `B-`) is misunderstood.
- Unavailable or out-of-city donors get spammed with calls, causing donor burnout and exposed personal phone numbers.
- Families have no live tracking of whether any compatible donor near their hospital has actually accepted.

## 2. Solution Explanation
**One Bag of Blood** is a dedicated Karachi emergency blood coordination platform built around **three pillars**:
1. **Clinical Compatibility + Distance Ranking:** Server-side matching for all 8 ABO/Rh blood groups (`A+` through `O-`), Haversine distance across 18+ Karachi areas, donor availability, and consent.
2. **Consent-Protected Privacy:** Donor identities are masked (`F. Khan`), coordinates are rounded to ~1.1 km neighborhood zones, and phone/email details are **strictly withheld** until a donor explicitly clicks **Accept & Share Contact** on a specific request.
3. **End-to-End Live Coordination:** Real-time SSE notifications (`/api/events/stream`), persisted alert inbox, 6-stage request tracking (`Pending` → `Searching` → `Response Received` → `Contact Established` → `Completed`), interactive Leaflet/OpenStreetMap view, bilingual **English + Urdu (RTL)** support, and a full **Admin Governance Console**.

---

## 3. Architecture & Technology Stack
- **Frontend (`frontend/`):** React 19 + TypeScript + Vite + Tailwind CSS v4 + React Router + Leaflet/OSM + `LanguageContext` (EN/UR RTL).
- **Backend (`backend/`):** Express + TypeScript + Zod + `bcryptjs` + `HttpOnly` JWT session cookies (`user_sessions` table for instant revocation) + Helmet.
- **Database (`backend/data/one_bag_of_blood.db`):** SQLite (`node:sqlite` `DatabaseSync`) with 12 relational tables, strict `CHECK` constraints, foreign keys, and 13 indexes.

---

## 4. 3-Minute Live Jury Demo Script

1. **Hook & Compatibility Showcase (`http://localhost:5173`, 30s):**
   - Show the live SQLite counters (`StatsSection`), switch the interactive blood matcher to `O-` vs `AB+`, and toggle **اردو** in the navbar to demonstrate full right-to-left Urdu support.
2. **Karachi Network Map & Hospital Directory (`/map`, `/hospitals`, 30s):**
   - Point out the approximate neighborhood donor zones (privacy disclaimer), hospital pins (`Directory Reference Only` vs verified), and live active emergency request markers.
3. **Emergency Workflow: Requester ↔ Donor (`60s`):**
   - Sign in as Requester (`demo.requester@onebagofblood.pk` / `RequesterDemo@123`), create a request (`OBB-KHI-...`), open Smart Donor Finder (`/find-donors`) to show masked names and hidden contact numbers, and dispatch alerts.
   - Sign in as Donor (`demo.donor@onebagofblood.pk` / `DonorDemo@123`) or accept the alert via `/donor/dashboard` with explicit consent.
   - Show the Requester dashboard updating live with the consenting donor's contact info, advancing status to `Contact Established` → `Completed`.
4. **Admin Governance & Analytics (`/admin/dashboard`, 40s):**
   - Sign in as Admin (`demo.admin@onebagofblood.pk` / `AdminDemo@123`), showcase real DB KPI cards, 8-group Blood Distribution chart, Donor Verification Review queue, Hospital Verification toggle, Reported Accounts moderation, and immutable Admin Audit Logs.
5. **Q&A Defense Points:**
   - *"Do you auto-verify donors or confirm medical safety?"* → **No.** Compatibility is coordination support only; donors remain `UNVERIFIED` until admin review, and hospital cross-matching disclaimers appear across workflows.
   - *"How do you protect donor phone numbers?"* → Enforced on the backend query (`donorPhone: contactConsented ? row.phone : null`), never shipped to clients or map endpoints before explicit consent.

---

## 5. Known Limitations & Roadmap
- **Notification Channels:** Built-in in-app + SSE real-time notifications are active out of the box; external email (`SMTP_*`) and SMS (`TWILIO_*`) require provider credentials in `backend/.env`.
- **Geolocation Precision:** Intentionally neighborhood-level (~1.1 km) for privacy.
- **Future Roadmap:** Hospital LIMS verification APIs, WhatsApp Cloud API emergency dispatch, and automated 56-day post-donation eligibility lockouts.
