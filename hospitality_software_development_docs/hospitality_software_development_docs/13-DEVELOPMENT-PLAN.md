# End-to-End Development Plan

## Phase 0 --- Product definition

Deliverables: - Confirm restaurant-only versus full hotel accommodation
scope. - Define tenant, hotel, branch, department, terminal, and user
concepts. - Map all role workflows. - Define taxes, invoice rules,
payment methods, and local compliance. - Define offline feature
matrix. - Define measurable scale and availability targets.

Exit criteria: signed-off requirements, user journeys, acceptance
criteria, and domain glossary.

## Phase 1 --- Engineering foundation

-   Monorepo and branch strategy.
-   Spring Boot cloud/local profiles.
-   React and Flutter project foundations.
-   CI pipeline.
-   OpenAPI contracts.
-   MongoDB schema validation and index migrations.
-   Logging, metrics, tracing.
-   Error model and API versioning.

Exit criteria: deployable hello-world cloud and local edge applications,
client apps can authenticate against development APIs.

## Phase 2 --- Identity and SaaS foundation

-   Platform users and tenant registration.
-   Hotel and branch onboarding.
-   Memberships and RBAC.
-   Device registration and revocation.
-   Audit log.
-   Subscription plans and entitlements.

Exit criteria: users can access only their authorized tenant and branch.

## Phase 3 --- Restaurant core

-   Menu, modifiers, variants.
-   Tables and floor plans.
-   Orders and state machine.
-   Kitchen stations and tickets.
-   POS and cash shifts.
-   Bills, taxes, invoices.
-   Payments and refunds.

Exit criteria: full dine-in flow works online and locally.

## Phase 4 --- Offline and sync

-   SQLite client outbox.
-   Local edge command handling.
-   Transactional outbox.
-   Cloud ingestion API.
-   Idempotency and conflict policy.
-   Cursor recovery.
-   Sync dashboard and alerts.

Exit criteria: outage/reconnect tests pass without duplicate or lost
acknowledged transactions.

## Phase 5 --- Role applications

-   Super Admin web
-   Owner web
-   Manager web
-   Flutter cashier POS
-   Flutter waiter app
-   Kitchen display
-   Customer web/app

Exit criteria: every role workflow meets its acceptance criteria.

## Phase 6 --- Inventory and business management

-   Recipes and ingredient consumption.
-   Stock movements.
-   Purchase orders and goods received.
-   Suppliers.
-   Wastage.
-   Expenses.
-   Reports and exports.
-   Customer CRM and loyalty.

Exit criteria: stock and reporting reconcile against operational events.

## Phase 7 --- Commercial readiness

-   Payment provider production certification.
-   Tax/invoice compliance review.
-   Security assessment.
-   Load and resilience testing.
-   Backup restore drills.
-   Hardware compatibility matrix.
-   Pilot deployments.
-   Support processes and documentation.

Exit criteria: pilot restaurants complete real operating days with
monitored issue resolution.

## Phase 8 --- Scale-out

-   Profile bottlenecks.
-   Add replicas and caching.
-   Move heavy reporting to analytics storage.
-   Introduce Kafka where event throughput and decoupling justify it.
-   Extract high-load services.
-   Introduce Kubernetes when operational complexity warrants it.
-   Shard MongoDB only with measured evidence and tested shard key.
-   Add regional deployments with clear data ownership.

## Suggested MVP scope

Build first: - Super Admin basic tenant/plan management - Owner business
and branch setup - Manager operational overview - Cashier POS - Waiter
ordering - Kitchen display - Menu, tables, orders, billing, payments -
Local edge and cloud sync - Basic sales reports

Defer: - Advanced AI - Complex loyalty marketplace - Franchise
settlement - Global multi-region - Deep accounting integrations -
Predictive purchasing

## Release checklist

-   All role permission tests pass.
-   No cross-tenant access.
-   Payment and invoice idempotency pass.
-   Offline/reconnect tests pass.
-   Printer and hardware tests pass on supported devices.
-   Backup restoration succeeds.
-   Monitoring and alerts are active.
-   Operator and support documentation exists.
