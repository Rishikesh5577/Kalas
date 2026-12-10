# Hospitality Management Platform --- Development Documentation

## Purpose

This documentation defines the product requirements and implementation
blueprint for a multi-tenant, offline-first hospitality SaaS platform.

## Selected technology stack

-   Backend: Java 21+, Spring Boot 3.x, Spring Security, Spring Data
    MongoDB
-   Cloud database: MongoDB Atlas
-   Local branch database: MongoDB Community/Enterprise deployment
-   Device storage: SQLite (Drift for Flutter; a suitable SQLite library
    for React/PWA where needed)
-   Mobile and Windows desktop: Flutter
-   Web panels: React + TypeScript + Vite
-   Kitchen display: React PWA
-   Real-time updates: WebSocket
-   Cache and distributed coordination: Redis
-   Event streaming: Kafka (introduce when scale and operational
    maturity justify it)
-   Cloud infrastructure: AWS, Docker; Kubernetes/EKS when operationally
    justified
-   Observability: OpenTelemetry, Prometheus, Grafana, centralized logs,
    Sentry

## Product roles

1.  Super Admin --- platform owner
2.  Hotel Admin --- business owner
3.  Hotel Manager
4.  Cashier
5.  Waiter
6.  Kitchen Staff
7.  Customer (optional)

## Product architecture

Use one shared identity and authorization platform, with role-specific
web/mobile/desktop experiences. Start with a modular monolith with
strict module boundaries. Extract services only when measured scaling,
team ownership, or fault isolation requires it.

The local branch deployment runs a local Spring Boot edge service and
local MongoDB. POS and mobile devices also keep a local SQLite store for
device-level offline work. The local edge service is authoritative for
branch operations while the cloud is unreachable. A durable
application-level sync engine transfers changes between the edge
deployment and cloud. MongoDB replication is not a substitute for this
cross-deployment synchronization.

## Repository structure

``` text
hospitality-platform/
  apps/
    cloud-backend/
    local-edge-backend/
    super-admin-web/
    hotel-admin-web/
    manager-web/
    flutter-mobile/
    flutter-windows-pos/
    kitchen-display-web/
    customer-web/
  packages/
    api-contracts/
    shared-permissions/
    react-ui/
    flutter-ui/
  infrastructure/
    docker/
    aws/
    mongodb/
    monitoring/
    backup/
  docs/
    roles/
    architecture/
    api/
    database/
    operations/
    testing/
```

The web applications may initially be one React application with
route-level panel boundaries. The repository layout describes logical
ownership, not a requirement for separate deployments.

## Core engineering rules

-   Every business-owned record must be scoped by `tenantId`;
    branch-owned records must also carry `branchId`.
-   Enforce tenant, branch, role, and permission checks on the server
    for every operation.
-   Never trust a role or tenant ID supplied by the client without
    validating it against the authenticated membership.
-   Use immutable financial events and corrective entries; do not
    silently overwrite issued invoices or completed payments.
-   Use idempotency keys for order submission, payment capture, refunds,
    sync ingestion, and other retryable commands.
-   Use server-generated identifiers or globally unique UUIDs. Do not
    rely on device clocks for financial ordering.
-   Keep APIs versioned and documented with OpenAPI.
-   Use audit logs for privileged and financial actions.
-   Design offline behavior explicitly per feature. Do not imply that
    every cloud feature is available offline.
-   Encrypt traffic in transit, protect secrets, and encrypt sensitive
    local data where appropriate.
-   Test restore procedures, not just backup creation.

## Suggested delivery sequence

1.  Product discovery, workflows, and acceptance criteria
2.  Tenant model, identity, RBAC, and audit foundation
3.  Cloud and local-edge deployment foundations
4.  Menu, tables, orders, kitchen, POS, billing, and payments
5.  Durable offline queues and cloud synchronization
6.  Inventory, purchasing, suppliers, expenses, and reporting
7.  Role-specific panels and customer ordering
8.  SaaS subscriptions, support, observability, security hardening
9.  Pilot deployment and load testing
10. Scale-out and service extraction based on measured bottlenecks

## Definition of done

A feature is not complete until it has: - Role and tenant authorization
tests - Validation and error handling - Audit requirements - Unit and
integration tests - API documentation - Loading, empty, error, and
offline UI states where relevant - Accessibility and responsive behavior
where relevant - Observability and operational runbook updates -
Migration and rollback plan where data changes
