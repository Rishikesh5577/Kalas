# Offline-First and Local-to-Cloud Synchronization Design

## 1. Topology

-   Cloud: Spring Boot cloud application + MongoDB Atlas.
-   Branch edge: Spring Boot local application + local MongoDB.
-   Devices: Flutter/React clients with local SQLite/cache.
-   Branch LAN: devices connect to edge service for normal branch
    operations.
-   Cloud sync: edge service exchanges durable changes with cloud.

The branch edge service is the operational authority for branch
transactions while internet is unavailable. Device SQLite is a durable
client queue/cache, not a competing master database.

## 2. Command flow

1.  Client creates a command with a globally unique command ID and
    idempotency key.
2.  Client persists the command locally before showing it as queued.
3.  Client sends command to local edge API.
4.  Edge validates user, tenant, branch, permission, business rules, and
    current state.
5.  Edge commits business change and outbox event.
6.  Edge returns durable acknowledgement.
7.  WebSocket notifies other branch clients.
8.  Sync worker uploads outbox events to cloud.
9.  Cloud validates device/branch authority, event identity, version,
    and schema.
10. Cloud records event and returns acknowledgement.
11. Edge advances cursor and marks event synchronized.

## 3. Event envelope

``` json
{
  "eventId": "uuid",
  "commandId": "uuid",
  "tenantId": "tenant-id",
  "branchId": "branch-id",
  "deviceId": "device-id",
  "aggregateType": "ORDER",
  "aggregateId": "order-id",
  "aggregateVersion": 4,
  "eventType": "OrderCreated",
  "occurredAtDevice": "UTC timestamp",
  "acceptedAtEdge": "UTC timestamp",
  "schemaVersion": 1,
  "payload": {}
}
```

Device time is informational. The edge acceptance time and aggregate
version govern branch ordering.

## 4. Conflict policy

Define conflict policy by entity: - Orders: append state-transition
events; do not last-write-wins. - Payments: provider/edge-authoritative
state; idempotent capture and refund. - Invoices: immutable issued
records; controlled number allocation. - Menu: versioned configuration;
owner/manager-approved updates. - Inventory: append stock movements;
derive balances. - Staff profiles: versioned edits with explicit
conflict resolution. - Customer profile: field-level merge only where
safe and consented.

Never use a blanket last-write-wins policy for financial or stock data.

## 5. Idempotency and retries

-   Every command has an idempotency key scoped to tenant and operation.
-   Store command result so a retry returns the original result.
-   Use bounded exponential backoff with jitter.
-   Poison events go to a dead-letter queue with operator visibility.
-   Do not advance a sync cursor past an unprocessed required event.

## 6. Inbound cloud changes

Cloud-originated changes must be scoped and authorized: - Plan
entitlements - Menu/configuration updates where cloud is the owner -
User membership/permission updates - Platform notices - Remote
support/configuration commands

Remote commands must be signed/authorized, versioned, expiry-limited,
and auditable. A cloud command must not silently overwrite a locally
accepted financial transaction.

## 7. Offline capability matrix

Define per feature whether it is: - Fully available on branch LAN -
Available from device cache - Queueable but not yet confirmed -
Online-only

Examples: - Local order creation: available on LAN. - Kitchen update:
available on LAN. - Cloud-wide analytics: stale/unavailable offline. -
Online payment: online-only unless the payment provider explicitly
supports an approved offline flow. - New user provisioning: normally
online-only.

## 8. Monitoring

Track: - Oldest pending event age - Pending event count - Failed event
count - Last successful cloud sync - Cursor lag - Per-device last seen -
Schema incompatibility errors - Duplicate/idempotent command rate

## 9. Recovery tests

Test internet outage, edge restart, device restart, cloud outage,
duplicate delivery, out-of-order delivery, clock skew, expired device
credentials, schema upgrade, disk full, and interrupted upload.
