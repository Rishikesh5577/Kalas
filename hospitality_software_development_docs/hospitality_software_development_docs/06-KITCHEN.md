# Role Specification --- Kitchen Staff / Kitchen Display System

## 1. Mission

Receive confirmed orders, route items to the correct preparation
station, track preparation, and communicate readiness to waiters and
POS.

## 2. Application

-   Primary: React + TypeScript PWA on a kitchen display screen
-   Optional: Flutter tablet application
-   Connectivity: local edge API and WebSocket over LAN
-   Local browser cache for application shell; local edge remains source
    of branch orders

## 3. Navigation

1.  Kitchen Queue
2.  Station View
3.  In Progress
4.  Ready
5.  Delayed Orders
6.  Completed
7.  Station Settings (manager-authorized)

## 4. Functional requirements

-   Receive confirmed kitchen tickets in real time.
-   Display ticket number, table/order type, elapsed time, item,
    quantity, modifiers, notes, and priority.
-   Route items to stations such as main kitchen, tandoor, beverages,
    bakery, or desserts.
-   Start, pause where allowed, and complete preparation.
-   Mark individual items ready and order ready.
-   Notify waiter/POS when an item or ticket is ready.
-   Support bump, recall, and reprint according to permissions.
-   Highlight delayed orders based on configurable preparation targets.
-   Maintain an event history for status transitions.
-   Handle additional items as separate ticket updates without losing
    the original ticket context.

## 5. Restrictions

-   Kitchen staff cannot alter prices, taxes, payments, or invoices.
-   Kitchen staff cannot delete orders.
-   Cancellation is a request or a manager-authorized workflow.
-   Only authorized users can change station configuration.

## 6. Permissions

-   `kitchen.tickets.read_station`
-   `kitchen.ticket.start`
-   `kitchen.item.ready`
-   `kitchen.ticket.complete`
-   `kitchen.ticket.recall`
-   `kitchen.station.manage_limited`

## 7. Key API endpoints

-   `GET /api/v1/kitchen/tickets`
-   `GET /api/v1/kitchen/stations`
-   `POST /api/v1/kitchen/tickets/{ticketId}/start`
-   `POST /api/v1/kitchen/items/{itemId}/ready`
-   `POST /api/v1/kitchen/tickets/{ticketId}/complete`
-   `POST /api/v1/kitchen/tickets/{ticketId}/recall`

## 8. Acceptance criteria

-   A confirmed order appears at the correct station.
-   Duplicate events do not create duplicate kitchen tickets.
-   Reconnection restores missed updates from a durable cursor/API
    fetch.
-   Kitchen status changes are visible to waiter and manager clients.
-   Screen remains readable at a distance and supports touch operation.
