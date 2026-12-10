# Shared Technical Architecture

## 1. Architecture style

Start with a modular monolith in Spring Boot, with explicit domain
modules and internal interfaces. Deploy cloud and local-edge profiles
from shared code where practical. Keep platform-specific concerns behind
adapters.

Extract microservices only when load testing, independent release
cadence, team boundaries, or fault isolation justify extraction.

## 2. Logical modules

-   Identity and authentication
-   Tenant and organization
-   Branch and device management
-   RBAC and policy evaluation
-   Menu and pricing
-   Tables and floor plans
-   Orders and order state machine
-   Kitchen tickets and stations
-   POS and cash shifts
-   Billing, taxes, invoices
-   Payments and refunds
-   Inventory, recipes, stock movements
-   Suppliers and procurement
-   Customer CRM and loyalty
-   Expenses and finance
-   Reporting and analytics
-   Subscriptions and entitlements
-   Notifications
-   Synchronization
-   Audit and compliance

## 3. Multi-tenancy

-   Tenant is the business/customer account.
-   Branch is a physical operating location.
-   A user may have memberships in multiple tenants or branches.
-   Resolve tenant and branch scope from authenticated membership, not
    arbitrary client input.
-   Apply tenant filters in repository/service boundaries.
-   Consider MongoDB database-per-tenant only for large or regulated
    tenants; do not create unbounded operational complexity prematurely.
-   Test cross-tenant access attempts systematically.

## 4. API design

-   Prefix: `/api/v1`
-   JSON REST for commands and queries.
-   WebSocket for live UI updates.
-   OpenAPI specification generated and versioned.
-   Cursor pagination for high-volume lists.
-   Consistent error envelope with stable machine-readable codes.
-   Idempotency keys for retryable commands.
-   Use optimistic concurrency/version fields where concurrent edits are
    possible.

## 5. Real-time design

-   WebSocket messages are notifications, not the sole source of truth.
-   Persist important state transitions.
-   Clients reconnect and fetch changes after their last durable cursor.
-   Use tenant/branch-scoped topics and authorize subscriptions
    server-side.
-   Do not allow clients to subscribe to arbitrary tenant IDs.

## 6. Event-driven design

Introduce an outbox pattern before adding Kafka. Persist domain change
and outbox record atomically where the chosen database transaction model
supports it. Publish events asynchronously. Consumers must be
idempotent.

Example events: - `OrderCreated` - `OrderItemAdded` -
`KitchenTicketCreated` - `KitchenItemReady` - `PaymentAuthorized` -
`PaymentCaptured` - `InvoiceIssued` - `StockMovementRecorded` -
`SubscriptionChanged`

Kafka is appropriate when event volume, replay, consumer independence,
and operational capability justify it. It is not required for the first
release.

## 7. Reliability

-   Timeouts on all network calls.
-   Bounded retries with exponential backoff and jitter.
-   Circuit breakers for external providers.
-   Dead-letter handling for unprocessable events.
-   Health/readiness endpoints.
-   Graceful shutdown and in-flight request handling.
-   Database connection pool limits.
-   Rate limiting and abuse protection.
-   Disaster recovery runbooks.

## 8. Security

-   Spring Security with short-lived access tokens and rotating refresh
    tokens.
-   Prefer secure, HttpOnly cookies for browser sessions where suitable;
    protect against CSRF.
-   Device-bound credentials for POS/mobile devices.
-   Password hashing using a modern adaptive algorithm.
-   MFA for platform and high-privilege accounts.
-   TLS for all network connections.
-   Secrets manager; never commit secrets.
-   Audit sensitive reads and all privileged mutations.
-   Validate uploaded files and use signed object-storage URLs.
-   Use least-privilege service identities.
-   Conduct dependency, SAST, DAST, and penetration testing.

## 9. Observability

-   Structured logs with correlation ID, tenant ID, branch ID, device
    ID, and request ID where safe.
-   Never log passwords, access tokens, payment secrets, or unnecessary
    personal data.
-   OpenTelemetry traces across API, database, queue, and external
    calls.
-   Metrics for latency, throughput, error rate, queue lag, sync lag,
    database pool saturation, and WebSocket connections.
-   Alerts tied to user impact and SLOs.

## 10. Performance and scale

-   Establish workload models before capacity commitments.
-   Load test representative flows, not only synthetic health requests.
-   Use indexes based on observed query plans.
-   Cache only data with a defined invalidation strategy.
-   Use asynchronous jobs for exports and heavy reports.
-   Separate analytics workloads from operational POS reads as the
    product grows.
-   Shard MongoDB only after measured need and a reviewed shard-key
    design.
-   Avoid global synchronous dependencies for local POS operations.
