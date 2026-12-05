<<<<<<< HEAD
# ONE BAG OF BLOOD

**Every Drop Counts. Every Second Matters.**

An emergency blood donor coordination platform built for **Karachi, Pakistan**, connecting patients and families urgently needing blood with compatible, nearby, explicitly available donors under strict consent-based privacy safeguards.

---

## Project Overview

In medical emergencies across Karachi, families frequently lose critical time posting unverified messages across WhatsApp groups, Facebook pages, and personal contacts while trying to locate a compatible blood group near a specific hospital. **One Bag of Blood** replaces fragmented social-media searches with a structured, consent-protected, location-aware coordination workflow connecting **Donors**, **Patients / Requesters**, and **Administrators**.

### Clinical & Privacy Guardrails
- **Not a medical clearance system:** Red-cell compatibility results assist coordination only; final donor eligibility, screening, and cross-matching must always be confirmed by qualified hospital blood bank professionals.
- **Zero unsolicited phone exposure:** Donor phone numbers, emails, and exact addresses are masked until a donor explicitly accepts an incoming emergency request with contact consent.
- **No fabricated verification:** Donors default to `UNVERIFIED` until reviewed by an administrator; Karachi hospital listings remain marked `Directory Reference Only` unless explicitly verified.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`frontend/`)** | React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Lucide Icons, Leaflet + OpenStreetMap |
| **Backend (`backend/`)** | Node.js (v24+), Express, TypeScript, Zod validation, `bcryptjs`, JWT (`HttpOnly` cookie sessions), Helmet |
| **Database** | SQLite via built-in `node:sqlite` (`DatabaseSync`) with foreign keys, `CHECK` constraints, and WAL mode |
| **Real-Time & Notifications** | Server-Sent Events (`/api/events/stream`) + persisted SQLite `notifications` table (optional `SMTP_*` and `TWILIO_*` env hooks) |

---

## Architecture Explanation

The repository maintains a **cleanly separated Frontend and Backend**:

- **`frontend/` (SPA Client — `http://localhost:5173`):**
  - Proxies `/api/*` requests to `http://localhost:5000` via `vite.config.ts` so `HttpOnly` `SameSite=Lax` cookies work seamlessly in local development.
  - Supports **English (LTR)** and **Urdu (RTL)** switching via `LanguageContext.tsx`, accessible `#main-content` skip links, and responsive layouts across mobile, tablet, and desktop.
- **`backend/` (REST + SSE API Server — `http://localhost:5000`):**
  - **Authentication & RBAC (`middleware/auth.ts`, `services/auth.service.ts`):** `bcryptjs` password hashing, server-tracked JWT sessions (`user_sessions.jti`) stored in `HttpOnly` cookies, instant session revocation on logout or deactivation, and role enforcement (`DONOR`, `REQUESTER`, `ADMIN`).
  - **Smart Matching Engine (`services/matching.service.ts`, `data/bloodCompatibility.ts`):** Evaluates all 8 RBC blood groups (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`), donor availability, contact consent, and Haversine distance across 18+ Karachi areas with rounded (~1.1 km) neighborhood coordinates.
  - **Request Lifecycle & Prioritization (`routes/request.routes.ts`, `services/prioritization.service.ts`):** Tracks unique `OBB-KHI-YYYY-XXXXXX` requests from `PENDING` → `SEARCHING_DONORS` → `DONOR_RESPONSE_RECEIVED` → `CONTACT_ESTABLISHED` → `COMPLETED` (or `CANCELLED`) with audit entries in `request_status_history`.

---

## Database Structure (SQLite)

Initialized idempotently in `backend/src/db/schema.ts` and persisted in `backend/data/one_bag_of_blood.db` across **12 relational tables** with foreign keys and **13 indexes**:

1. `users` — Accounts (`full_name`, `email`, `phone`, `password_hash`, `role`, `is_active`)
2. `user_sessions` — Active & revoked session JTIs for immediate logout/deactivation enforcement
3. `password_reset_tokens` — SHA-256 hashed single-use password reset tokens
4. `donor_profiles` — Blood group, Karachi area, rounded neighborhood coordinates, eligibility DOB, `availability_status`, `verification_status`, consent & reminder preferences
5. `hospitals` — Karachi hospitals directory with area coordinates and explicit `blood_bank_verified` flag
6. `blood_requests` — Emergency requests (`request_code`, patient identifier, units, hospital, urgency, status)
7. `donor_matches` — Per-request donor alerts, match score, distance km, `response_status`, `contact_consented`
8. `notifications` — Persisted real-time alerts for donors and requesters
9. `request_status_history` — Timestamped audit trail of every status transition
10. `verification_records` — Donor-submitted document references reviewed by administrators
11. `reported_accounts` — User safety reports queued for admin moderation
12. `admin_activity_logs` & `platform_settings` — Immutable administrator audit trail and persisted operational configuration

---

## Installation & Running Instructions

### Prerequisites
- Node.js `v22.5+` or `v24+` (for built-in `node:sqlite`)
- npm `v10+`

### 1. Start the Backend API
```bash
cd backend
cp .env.example .env   # Configure JWT_SECRET (optional: SMTP_* and TWILIO_* credentials)
npm install
npm run dev
```
Runs at `http://localhost:5000` (`GET /api/health`, `GET /api/stats`). Demo accounts and 10 Karachi hospitals are seeded idempotently on startup (`DEMO_SEED=true` / default local seed).

### 2. Start the Frontend Web App
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Runs at `http://localhost:5173`.

### Production Typecheck & Build
```bash
# Backend
cd backend && npm run typecheck && npm run build

# Frontend
cd frontend && npm run build
```

---

## Demo Accounts (Clearly Labelled Test Credentials)

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Donor** | `demo.donor@onebagofblood.pk` | `DonorDemo@123` | `/donor/dashboard` |
| **Patient / Requester** | `demo.requester@onebagofblood.pk` | `RequesterDemo@123` | `/requester/dashboard` |
| **Administrator** | `demo.admin@onebagofblood.pk` | `AdminDemo@123` | `/admin/dashboard` |

*(Five additional sample Karachi demo donors across `O-`, `A+`, `B+`, `AB+`, and `A-` are also seeded idempotently for immediate matching demonstrations.)*

---

## Live Demo Workflow (Step-by-Step)

1. **Landing & Compatibility (`/`, English / Urdu RTL toggle):** View live SQLite network counts (`StatsSection`), test the interactive Hero 8-group blood matcher, and inspect the RBC compatibility matrix.
2. **Karachi Map & Hospitals (`/map`, `/hospitals`):** Browse 10 Karachi medical centers (marked explicitly as `Directory Reference Only` until admin-verified) and ~1.1 km neighborhood donor zones on OpenStreetMap/Leaflet.
3. **Donor Onboarding (`/register-donor`):** Register a donor with DOB screening (ages 18–65), blood group, Karachi neighborhood, explicit availability, and consent-to-contact.
4. **Emergency Request & Smart Matching (`/request-blood`, `/find-donors`):** Sign in as Requester, submit an urgent request (`OBB-KHI-YYYY-XXXXXX`), inspect compatibility-ranked donors with phone numbers hidden prior to consent, and dispatch alerts.
5. **Donor Response & Real-Time Tracking (`/donor/dashboard`, `/requester/dashboard`):** Sign in as Donor to see the incoming alert via SSE/Notifications, accept with explicit consent (or decline), and watch the Requester dashboard reveal the consented phone number and advance the 6-stage lifecycle (`Contact Established` → `Completed`).
6. **Admin Operations (`/admin/dashboard`):** Review analytics charts, approve/reject pending donor verification submissions, toggle user account status, add/verify hospitals, moderate reported accounts, update platform settings, and inspect audit logs.

---

## Known Limitations & Future Improvements

### Known Limitations
- **External Email/SMS Delivery:** Without `SMTP_*` or `TWILIO_*` environment variables configured, alerts work in-app (persisted in SQLite + live SSE), and password reset returns a development token rather than dispatching external email/SMS.
- **Approximate Geolocation:** Donor coordinates are deliberately snapped to Karachi area centroids (~1.1 km precision) for privacy rather than live GPS tracking.
- **Manual Clinical Verification:** Donor verification validates submitted reference text via admin workflow rather than integrating with hospital LIMS or NADRA APIs.

### Future Improvements
- **Hospital Blood Bank API Integration:** Direct inventory feeds and hospital staff accounts to verify unit availability in real time.
- **WhatsApp / Push Notifications:** Official WhatsApp Business Cloud API + Web Push (`VAPID`) alerts when SMTP/Twilio or mobile push is enabled.
- **Automated Eligibility Cooldown:** Automatic 56-day post-donation cooldown reminders tied to confirmed completed donations.

---

## Development Stages Completed

- [x] **Stage 1:** Project inspection & separated architecture scaffolding
- [x] **Stage 2:** Frontend design system & landing page
- [x] **Stage 3:** Authentication, roles & SQLite database schema
- [x] **Stage 4:** Donor registration & profile management
- [x] **Stage 5:** Emergency blood requests
- [x] **Stage 6:** Blood group compatibility & nearby Karachi donor matching
- [x] **Stage 7:** Donor dashboard & live request tracking
- [x] **Stage 8:** Interactive Karachi map, hospital directory, alerts & Urdu support
- [x] **Stage 9:** Admin dashboard, verification & analytics
- [x] **Stage 10:** End-to-end testing, responsive fixes & hackathon documentation
=======
# competition
Full Stack Web Application with Frontend, Backend, and Database Integration. 
>>>>>>> 39221e2f2082fd8758be2a50b1c07f66cbaae48c
