# Role Specification --- Waiter

## 1. Mission

Enable service staff to manage tables, create and update customer
orders, send items to kitchen, and track fulfillment.

## 2. Application

-   Mobile: Flutter Android and iOS
-   Local storage: SQLite with Drift
-   Connectivity: local branch API over Wi-Fi; cloud fallback only
    according to deployment policy

## 3. Navigation

1.  My Tables
2.  Floor Plan
3.  New Order
4.  Active Orders
5.  Kitchen Status
6.  Ready Orders
7.  Bill Request
8.  Notifications
9.  My Shift / Profile

## 4. Functional requirements

-   Secure login and device registration.
-   Show only assigned branch and permitted sections.
-   View table occupancy and availability.
-   Start a table session or assign a guest to a table.
-   Create orders with menu items, variants, modifiers, add-ons,
    quantities, and notes.
-   Save a draft before submission.
-   Submit order to the local branch service.
-   Receive order acknowledgement and ticket number.
-   Add items to an existing order using a new order revision or
    incremental ticket.
-   Request cancellation or item removal with reason and approval when
    required.
-   Transfer tables with permission and audit history.
-   See item-level kitchen status.
-   Mark order served only when policy allows.
-   Request bill; do not collect or alter payments unless separately
    authorized.
-   Receive push or in-app notifications.

## 5. Offline requirements

-   Cache menu, assigned tables, and permitted configuration.
-   Store draft orders locally.
-   When connected to local edge, submit and receive a durable
    acknowledgement.
-   When disconnected from both local edge and cloud, queue commands
    locally and show clearly that the order has not yet reached the
    kitchen.
-   Do not claim that an offline queued order is visible to kitchen
    staff until the edge server acknowledges it.
-   Resolve stale table availability before confirming a new table
    session.

## 6. Permissions

-   `tables.read_assigned`
-   `tables.assign`
-   `orders.create`
-   `orders.read_assigned`
-   `orders.add_items`
-   `orders.request_cancel`
-   `orders.read_kitchen_status`
-   `orders.request_bill`
-   `orders.transfer_limited`

## 7. Key API endpoints

-   `GET /api/v1/waiter/tables`
-   `POST /api/v1/orders`
-   `GET /api/v1/orders/assigned`
-   `POST /api/v1/orders/{orderId}/items`
-   `POST /api/v1/orders/{orderId}/cancel-requests`
-   `POST /api/v1/tables/{tableId}/transfer-requests`
-   `POST /api/v1/orders/{orderId}/bill-requests`

## 8. Acceptance criteria

-   Waiter cannot access another branch's orders.
-   An order is not shown as sent until acknowledged by the local
    service.
-   Kitchen status updates arrive in real time when connected.
-   Repeated submission does not duplicate items.
-   Cancellation and transfer actions are auditable.
-   App remains usable for cached and locally queued work during
    internet loss.
