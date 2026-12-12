# Kalas Hospitality Platform

A full-stack, multi-tenant **Hospitality & Restaurant SaaS Platform** built with **1 unified Spring Boot (Java 21) backend**, **MongoDB Atlas**, **real-time WebSockets**, and **7 completely standalone React + TypeScript web panels** tailored for every operational role.

---

## Architecture Overview

- **Backend (`apps/backend`)** — Modular Spring Boot `3.4.5` REST & WebSocket API (`:8080`, Swagger UI at `/swagger-ui.html`) backed by **MongoDB Atlas**. Uses strict tenant (`tenantId`) and branch (`branchId`) isolation, JWT authentication with refresh-session rotation, fine-grained RBAC across 10 roles, integer minor-unit (`paise`) financial calculations, idempotent billing/payment commands, and real-time branch event broadcasting.
- **7 Independent Frontend Panels (`apps/*-web`)** — Each panel runs on its own Vite `6` + React `19` + TypeScript `5.7` app with its own `.env`, role allowlist (`VITE_ALLOWED_ROLES`), security headers, session isolation, and `/api` + `/ws` proxy:

| # | Panel | Directory | Default Port | Target Roles |
|---|---|---|---|---|
| 1 | **Super Admin Console** | `apps/super-admin-web` | `http://localhost:5171` | `PLATFORM_OWNER`, `PLATFORM_OPERATIONS`, `PLATFORM_SUPPORT`, `PLATFORM_FINANCE` |
| 2 | **Hotel Admin / Owner** | `apps/hotel-admin-web` | `http://localhost:5172` | `HOTEL_ADMIN` |
| 3 | **Hotel Branch Manager** | `apps/manager-web` | `http://localhost:5173` | `HOTEL_MANAGER`, `HOTEL_ADMIN` |
| 4 | **Cashier POS Terminal** | `apps/cashier-web` | `http://localhost:5174` | `CASHIER`, `HOTEL_MANAGER`, `HOTEL_ADMIN` |
| 5 | **Waiter Service Terminal** | `apps/waiter-web` | `http://localhost:5175` | `WAITER`, `HOTEL_MANAGER`, `HOTEL_ADMIN` |
| 6 | **Kitchen Display (KDS)** | `apps/kitchen-display-web` | `http://localhost:5176` | `KITCHEN_STAFF`, `HOTEL_MANAGER`, `HOTEL_ADMIN` |
| 7 | **Customer Ordering Portal** | `apps/customer-web` | `http://localhost:5177` | `CUSTOMER` |

---

## Core Modules & Capabilities

- **Multi-Tenant SaaS Governance (Super Admin):** Tenant onboarding/suspension/reactivation, subscription plans & server-enforced capacity limits (`maxBranches`, `maxUsers`, `maxDevices`), feature flags & emergency kill switches, consent-logged support tickets (2h scoped consent), announcements, platform audit logs, and live MongoDB health/telemetry.
- **Restaurant Setup, Menu & Inventory (Hotel Admin):** Multi-branch management, custom dining areas & visual SVG table/chair floor builder, channel-specific menu pricing (`Dine In`, `Takeaway/Pick Up`, `Delivery`) with variants/modifiers/addon rules, recipe-linked ingredient inventory with automatic stock deduction on KOT & restore on void, supplier purchase orders, accounting & expense reconciliation, CSV reports, CRM/loyalty, and staff user provisioning (`Manager`, `Cashier`, `Waiter`, `Kitchen`).
- **Branch Floor Operations (Manager):** Live operations KPIs, dining area waiter assignment & reservations, shift duty/password controls, kitchen SLA backlog monitor, low-stock alerts, stock adjustments, purchase requests, threshold discount/refund approvals, and Z-reports.
- **Fast POS Billing & Kitchen Workflow (Cashier, Waiter & KDS):**
  - PetPooja-style Cashier POS (`Dine In`, `Delivery`, `Pick Up`) with item short codes, hold/resume bills, split/batch payments (`Cash`, `UPI`, `Card`, `Due`), immutable GST invoices, cash drawer/shift open-close controls, and Z-summary.
  - **Live Kitchen KOT Tracker** Kanban board (`Pending Queue`, `Cooking Now`, `Ready at Pass`, `Delayed SLA`) and station-wise KDS ticket execution (`TANDOOR`, `MAIN_KITCHEN`, `BEVERAGES`, `DESSERTS`).
- **Customer Portal:** Public branch discovery, live customizable menu & coupons (`WELCOME10`, `FEAST100`), order tracking, order history, loyalty tier/points, and feedback.

---

## Tech Stack

- **Backend:** Java 21, Spring Boot 3.4.5, Spring Security, Spring Data MongoDB, Spring WebSocket (`STOMP`), JJWT (`0.12.6`), SpringDoc OpenAPI (`2.8.6`), Maven Wrapper
- **Database:** MongoDB Atlas (with automatic index creation & idempotent startup seeder)
- **Frontend:** React 19, TypeScript 5.7, Vite 6, Lucide Icons, pnpm Workspaces

---

## Getting Started

### Prerequisites

- **Java 21+**
- **Node.js 20+** and **pnpm 10+**
- **MongoDB Atlas** cluster URI (or MongoDB connection string)

### 1. Environment Setup

Copy the template files and fill in your credentials (`*.env` files are gitignored):

```bash
# Backend
cp apps/backend/.env.example apps/backend/.env
```

Set your MongoDB Atlas credentials in `apps/backend/.env`:

```env
SERVER_PORT=8080
MONGODB_USERNAME=<atlas_username>
MONGODB_PASSWORD=<atlas_password>
MONGODB_DATABASE=kalas_cloud
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/kalas_cloud?retryWrites=true&w=majority
JWT_SECRET=<32_char_plus_random_secret>
CORS_ALLOWED_ORIGINS=http://localhost:5171,http://localhost:5172,http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176,http://localhost:5177
APP_SEED_ENABLED=true
APP_SWAGGER_ENABLED=true
```

> Make sure each `apps/*-web/.env` exists (copied from its `.env.example` with `BACKEND_PROXY_TARGET=http://localhost:8080` and `VITE_API_BASE_URL=` for local dev).

### 2. Install & Run

```bash
# Install frontend workspace dependencies
pnpm install

# Start Spring Boot backend (:8080) — automatically seeds Atlas on first run when APP_SEED_ENABLED=true
pnpm dev:backend

# In a second terminal, start all 7 web frontends (:5171 - :5177)
pnpm dev:all-web
```

You can also start individual panels: `pnpm dev:super-admin`, `pnpm dev:hotel-admin`, `pnpm dev:manager`, `pnpm dev:cashier`, `pnpm dev:waiter`, `pnpm dev:kitchen`, `pnpm dev:customer`.

### 3. Typecheck, Build & Tests

```bash
# Typecheck and production-build all 7 web panels
pnpm typecheck
pnpm build:web

# Run backend unit tests
.\mvnw.cmd -f apps\backend\pom.xml test "-Dtest=MoneyAndPricingEngineTest,PermissionAndIsolationTest"
```

---

## Seeded Development Accounts

When `APP_SEED_ENABLED=true`, `DataSeeder` initializes tenants (`Saffron Heritage Hospitality`, `Coastal Spice Kitchen`), branches, menus, tables, KOTs, invoices, payments, expenses, stock movements, and audit logs. Default seeded password: `Password123!`

| Role | Email | Panel Port |
|---|---|---|
| Platform Owner | `superadmin@kalas.io` | `:5171` |
| Platform Support | `support@kalas.io` | `:5171` |
| Hotel Admin | `owner@saffron.io` | `:5172` |
| Branch Manager | `manager@saffron.io` | `:5173` |
| Cashier | `cashier@saffron.io` | `:5174` |
| Waiter | `waiter@saffron.io` | `:5175` |
| Kitchen Staff | `kitchen@saffron.io` | `:5176` |
| Customer | `customer@saffron.io` | `:5177` |

---

## Project Structure

```text
Kalas/
├── apps/
│   ├── backend/               # Unified Spring Boot 3.4.5 API + MongoDB Atlas + WebSockets
│   ├── super-admin-web/       # Platform governance console (:5171)
│   ├── hotel-admin-web/       # Hotel owner management console (:5172)
│   ├── manager-web/           # Branch operations console (:5173)
│   ├── cashier-web/           # Cashier POS billing & KOT tracker (:5174)
│   ├── waiter-web/            # Waiter ordering terminal (:5175)
│   ├── kitchen-display-web/   # Kitchen Display System (:5176)
│   └── customer-web/          # Customer online ordering portal (:5177)
├── docs/architecture/         # Running & setup notes
├── hospitality_software_development_docs/ # Product blueprint & domain specs
├── infrastructure/            # Docker & MongoDB index scripts
└── package.json               # Monorepo scripts
```
