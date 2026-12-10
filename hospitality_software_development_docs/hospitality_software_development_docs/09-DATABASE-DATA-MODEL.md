# MongoDB and Device Data Model

## 1. Design principles

MongoDB is the operational document database. Use explicit schemas and
validation even though the database is schema-flexible. Keep documents
bounded, avoid unbounded arrays, and embed only data commonly read and
updated together.

## 2. Suggested collections

### Platform

-   `platform_users`
-   `tenants`
-   `subscription_plans`
-   `subscriptions`
-   `platform_invoices`
-   `platform_payments`
-   `feature_flags`
-   `support_tickets`

### Organization and access

-   `hotels`
-   `branches`
-   `users`
-   `memberships`
-   `roles`
-   `permissions`
-   `devices`
-   `sessions`

### Restaurant configuration

-   `menu_categories`
-   `menu_items`
-   `menu_variants`
-   `modifiers`
-   `tables`
-   `floor_sections`
-   `kitchen_stations`

### Operations

-   `orders`
-   `order_events`
-   `kitchen_tickets`
-   `invoices`
-   `payments`
-   `refunds`
-   `cash_shifts`
-   `cash_movements`

### Inventory and procurement

-   `ingredients`
-   `recipes`
-   `inventory_balances`
-   `stock_movements`
-   `suppliers`
-   `purchase_orders`
-   `goods_receipts`
-   `wastage_records`

### Customer and reporting

-   `customers`
-   `loyalty_accounts`
-   `loyalty_transactions`
-   `feedback`
-   `daily_sales_summaries`
-   `branch_metrics`

### System

-   `outbox_events`
-   `sync_events`
-   `sync_cursors`
-   `audit_logs`
-   `notifications`
-   `idempotency_records`

## 3. Common ownership fields

For tenant-owned documents:

``` json
{
  "_id": "globally-unique-id",
  "tenantId": "tenant-id",
  "branchId": "branch-id-or-null",
  "createdAt": "UTC timestamp",
  "updatedAt": "UTC timestamp",
  "version": 1,
  "schemaVersion": 1
}
```

Do not add fields that imply unsupported sync behavior. Keep sync
metadata in the sync subsystem or a clearly defined envelope.

## 4. Order document example

``` json
{
  "_id": "order-uuid",
  "tenantId": "tenant-uuid",
  "branchId": "branch-uuid",
  "orderNumber": "B-2026-000123",
  "orderType": "DINE_IN",
  "tableId": "table-12",
  "status": "CONFIRMED",
  "items": [
    {
      "itemId": "menu-item-uuid",
      "nameSnapshot": "Paneer Tikka",
      "quantity": 2,
      "unitPriceMinor": 25000,
      "modifiers": [],
      "taxSnapshot": []
    }
  ],
  "totals": {
    "subtotalMinor": 50000,
    "discountMinor": 0,
    "taxMinor": 2500,
    "totalMinor": 52500,
    "currency": "INR"
  },
  "createdBy": "user-uuid",
  "createdAt": "UTC timestamp",
  "version": 1
}
```

Use integer minor units for money where currency rules permit, or a
precise decimal type with explicit rounding rules. Never use binary
floating point for money.

## 5. Index strategy

Candidate indexes, to be validated with real query plans: -
`{ tenantId: 1, branchId: 1, createdAt: -1 }` -
`{ tenantId: 1, branchId: 1, status: 1, createdAt: -1 }` -
`{ tenantId: 1, branchId: 1, orderNumber: 1 }` unique where numbering
rules permit - `{ tenantId: 1, emailNormalized: 1 }` with appropriate
uniqueness scope - `{ tenantId: 1, externalReference: 1 }` for provider
reconciliation - `{ tenantId: 1, eventId: 1 }` unique for event
idempotency

## 6. Financial integrity

-   Issued invoices are immutable; corrections use credit notes or
    adjustment records as applicable.
-   Payment state transitions are explicit.
-   Refunds reference original payment and have independent idempotency
    keys.
-   Store provider references and reconciliation state.
-   Use an append-only audit trail for sensitive financial actions.
-   Do not assume multi-document atomicity without verifying MongoDB
    deployment and transaction configuration.

## 7. Local device storage

SQLite should hold: - Cached configuration/menu - Assigned tables and
branch context - Draft orders - Pending commands/outbox - Last
successful sync cursor - Device registration metadata - Limited local
reports/cache

Protect local data with OS-level access controls and encryption where
appropriate. Define retention and secure wipe behavior for revoked
devices.
