# Role Specification --- Cashier / Windows POS

## 1. Mission

Provide fast, reliable billing, payment collection, receipt printing,
and cash-shift management.

## 2. Application

-   Desktop: Flutter Windows executable
-   Local persistence: SQLite
-   Local branch API: Spring Boot edge service over LAN
-   Suggested interface: touch-friendly POS with keyboard shortcuts

## 3. Navigation

1.  POS Billing
2.  Active Orders
3.  Table Orders
4.  Takeaway / Delivery
5.  Payment
6.  Receipt / Invoice
7.  Cash Drawer
8.  Shift Open / Close
9.  Reprint History
10. Sync Status

## 4. Functional requirements

### POS

-   Search and browse menu items quickly.
-   Support categories, variants, modifiers, add-ons, quantity, notes,
    and item availability.
-   Create dine-in, takeaway, and delivery bills.
-   Retrieve waiter-created orders.
-   Apply only authorized discounts.
-   Split bills by item or amount; merge bills only under policy.
-   Support multiple payment tenders where configured.
-   Display taxes, service charges, discounts, rounding, and total
    transparently.

### Payments

-   Support cash, UPI, card, and configured payment gateway methods.
-   Record payment reference, method, amount, status, and
    terminal/provider response.
-   Never mark an online payment successful solely because the client
    says so; verify provider response or signed webhook.
-   Use idempotency keys to prevent duplicate capture.
-   Handle pending, failed, reversed, and refunded states.

### Receipts and invoices

-   Print through supported ESC/POS printers.
-   Support USB and LAN printers through a controlled hardware
    integration layer.
-   Reprint with a visible duplicate/reprint marker and audit entry.
-   Use server/branch-issued invoice numbering rules; offline numbering
    must be reserved or allocated safely to avoid collisions.

### Cash sessions

-   Open shift with opening float.
-   Record cash movements with reason.
-   Reconcile expected versus counted cash.
-   Close shift and submit variance.
-   Restrict reopening a closed shift to authorized users.

### Offline operation

-   Save local commands in a durable SQLite outbox before showing
    success.
-   Send commands to the local edge server when LAN is available.
-   Keep clear pending/synced/failed indicators.
-   Retry safely using idempotency keys.
-   Never silently discard a pending bill or payment.
-   If the local edge server is unavailable, use an explicitly designed
    standalone fallback mode with reserved identifiers and
    reconciliation rules.

## 5. Permissions

-   `orders.read_branch`
-   `orders.create`
-   `billing.create`
-   `billing.print`
-   `payments.collect`
-   `cash_shift.open`
-   `cash_shift.close`
-   `discounts.apply_limited`
-   `refunds.request`
-   `billing.reprint`

Refund approval, void, price override, and cash adjustment should be
separately permissioned.

## 6. Key API endpoints

-   `POST /api/v1/orders`
-   `GET /api/v1/orders/active`
-   `POST /api/v1/bills`
-   `POST /api/v1/payments`
-   `POST /api/v1/payments/{paymentId}/refund-requests`
-   `POST /api/v1/cash-shifts/open`
-   `POST /api/v1/cash-shifts/{shiftId}/close`
-   `GET /api/v1/pos/sync-status`

## 7. Acceptance criteria

-   A repeated submit does not create duplicate orders or payments.
-   POS remains usable during cloud internet loss when local edge
    connectivity is available.
-   Receipt totals match server-calculated totals.
-   Unauthorized discount, refund, void, or price override is rejected
    server-side.
-   Printer failure does not lose the bill.
-   Shift reconciliation is auditable.
