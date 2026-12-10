# Role Specification --- Hotel Manager

## 1. Mission

Run day-to-day branch operations under the authority and limits set by
the business owner.

## 2. Application

-   Web: React manager dashboard
-   Optional mobile: Flutter
-   Suggested route root: `/manager`
-   Backend modules: `orders`, `tables`, `staff`, `shifts`, `kitchen`,
    `inventory`, `purchases`, `approvals`, `reports`

## 3. Navigation

1.  Operations Dashboard
2.  Live Orders
3.  Tables & Floor
4.  Staff & Shifts
5.  Kitchen Status
6.  Inventory
7.  Stock Requests
8.  Purchase Requests
9.  Discounts & Approvals
10. Customer Issues
11. Shift Reports
12. Activity Log

## 4. Functional requirements

-   View live branch status and current service metrics.
-   Assign sections and tables to waiters.
-   Reassign tables and orders with audit history.
-   Monitor order delays and kitchen station workload.
-   Manage staff attendance and shift assignments if authorized.
-   Create purchase requests; approve only within owner-configured
    limits.
-   Review low-stock and wastage alerts.
-   Approve discounts, voids, or refunds only within configured limits.
-   Record reasons for cancellations, voids, stock adjustments, and
    overrides.
-   Resolve customer complaints and record outcomes.
-   Close operational shifts and submit reconciliation to the owner.

## 5. Restrictions

-   No subscription or platform administration.
-   No editing tenant ownership or legal identity.
-   No unrestricted access to owner-only profitability, payroll, or
    banking information.
-   Cannot override approval thresholds.
-   Cannot erase audit history or completed financial records.

## 6. Permissions

-   `branch.dashboard.read`
-   `orders.read_branch`
-   `orders.update_status`
-   `tables.manage`
-   `staff.read_branch`
-   `shifts.manage`
-   `kitchen.read`
-   `inventory.read`
-   `inventory.adjust_limited`
-   `purchases.request`
-   `discounts.approve_limited`
-   `refunds.approve_limited`
-   `reports.shift.read`

## 7. Key API endpoints

-   `GET /api/v1/manager/dashboard`
-   `GET /api/v1/orders/live`
-   `PATCH /api/v1/orders/{orderId}/status`
-   `POST /api/v1/tables/{tableId}/assign`
-   `GET /api/v1/staff/shifts`
-   `POST /api/v1/purchases/requests`
-   `POST /api/v1/approvals/{approvalId}/decision`
-   `GET /api/v1/reports/shifts/{shiftId}`

## 8. Acceptance criteria

-   Manager sees only assigned branches.
-   Every override checks limits on the server.
-   Approval requests record requester, approver, reason, amount, and
    timestamp.
-   Order and table reassignment is visible in activity history.
-   Shift reports can be submitted but not silently altered after
    finalization.
