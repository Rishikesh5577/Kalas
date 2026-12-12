# Kalas Hospitality Web Platform Guide

## Structure
- `apps/backend` — **1 unified Spring Boot 3.4.5 + Java 21 + MongoDB backend** (`http://localhost:8080`, Swagger UI: `http://localhost:8080/swagger-ui.html`) containing separate services inside `src/main/java/com/kalas/hospitality/service/`:
  - `AuthService`, `PlatformService`, `BusinessService`, `ManagerService`, `MenuTableService`, `OrderService`, `KitchenService`, `BillingPaymentService`, `InventoryProcurementService`, `CustomerService`
- **7 completely self-contained React + TypeScript + Vite web panel frontends** (each has its own login, styles, API client, types, and UI modules inside `src/core/`):
  1. `apps/super-admin-web` (`http://localhost:5171`)
  2. `apps/hotel-admin-web` (`http://localhost:5172`)
  3. `apps/manager-web` (`http://localhost:5173`)
  4. `apps/cashier-web` (`http://localhost:5174`)
  5. `apps/waiter-web` (`http://localhost:5175`)
  6. `apps/kitchen-display-web` (`http://localhost:5176`)
  7. `apps/customer-web` (`http://localhost:5177`)

## Seeded Accounts (Password: `Password123!`)
- Super Admin: `superadmin@kalas.io` / Support: `support@kalas.io`
- Hotel Admin (Saffron Heritage): `owner@saffron.io`
- Hotel Admin (Coastal Spice): `owner@coastal.io`
- Hotel Manager: `manager@saffron.io`
- Cashier: `cashier@saffron.io`
- Waiter: `waiter@saffron.io`
- Kitchen Staff: `kitchen@saffron.io`
- Customer: `customer@saffron.io`

## Commands
- Start Backend (`:8080`): `pnpm dev:backend` (or `.\mvnw.cmd -f apps\backend\pom.xml spring-boot:run`)
- Run Backend Tests: `pnpm test:backend` (or `.\mvnw.cmd -f apps\backend\pom.xml test`)
- Start All 7 Separate Web Frontends (`:5171`–`:5177`): `pnpm dev:all-web`
- Build All 7 Web Frontends: `pnpm build:web`

## Environment & Security Setup
- **Backend (`apps/backend/.env` and `apps/backend/.env.example`)**:
  - Update `MONGODB_USERNAME`, `MONGODB_PASSWORD`, `MONGODB_DATABASE`, and `MONGODB_URI` in `apps/backend/.env` with your MongoDB Atlas connection string (`mongodb+srv://...`).
  - Also configures `SERVER_PORT`, `JWT_SECRET`, `JWT_ACCESS_TTL_SECONDS`, `JWT_REFRESH_TTL_DAYS`, strict `CORS_ALLOWED_ORIGINS`, `BACKEND_ENV`, `APP_SEED_ENABLED`, and `APP_SWAGGER_ENABLED`.
  - Keep `.env` files untracked in Git (`.env` and `.env.*` are gitignored while `.env.example` templates are kept).
- **Web Panels (`apps/*-web/.env` and `apps/*-web/.env.example`)**:
  - Each panel has its own `.env` with `VITE_PANEL_ID`, `VITE_PANEL_NAME`, `VITE_APP_PORT`, `BACKEND_PROXY_TARGET`, `VITE_API_BASE_URL`, `VITE_WS_URL`, `VITE_ALLOWED_ROLES`, `VITE_TOKEN_STORAGE` (`sessionStorage` for admin/manager/cashier panels, `localStorage` for waiter/KDS/customer), `VITE_IDLE_TIMEOUT_MINUTES`, unique `VITE_PANEL_SALT`, and `VITE_ENABLE_DEMO_LOGIN`.
  - Each Vite config applies strict port locking (`strictPort: true`), `/api` and `/ws` backend proxying, and HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
