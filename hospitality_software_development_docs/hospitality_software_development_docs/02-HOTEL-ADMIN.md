# Role Specification --- Hotel Admin (Business Owner)

## 1. Mission

Manage one hospitality business and its branches, staff, menus,
operations, financial configuration, inventory, reports, and customer
engagement.

## 2. Application

-   Web: React + TypeScript
-   Optional mobile: Flutter owner app
-   Suggested route root: `/owner`
-   Backend modules: `tenant`, `hotel`, `branch`, `staff`, `menu`,
    `pos`, `inventory`, `purchase`, `finance`, `reports`, `crm`,
    `settings`

## 3. Navigation

1.  Business Dashboard
2.  Branches
3.  Employees & Roles
4.  Menu & Pricing
5.  Tables & Floor Plans
6.  Orders
7.  POS & Billing
8.  Inventory & Recipes
9.  Suppliers & Purchases
10. Expenses & Finance
11. Customers & Loyalty
12. Reports
13. Integrations
14. Business Settings
15. Audit & Activity

## 4. Functional requirements

### Business and branch management

-   Create and edit business profile, legal details, tax configuration,
    contact details, currency, timezone, and receipt branding.
-   Create branches and configure branch address, business hours, tax
    rules, devices, printers, kitchen stations, and operating status.
-   Assign users to one or more branches.
-   Configure which menus, prices, and inventory rules are shared versus
    branch-specific.

### Staff and access

-   Invite employees, assign roles, branch scope, and granular
    permissions.
-   Configure approval limits for discounts, voids, refunds, cash
    adjustments, and stock adjustments.
-   Deactivate employees and revoke device sessions.
-   Review access and activity logs.

### Menu and pricing

-   Manage categories, items, variants, add-ons, modifiers, tax classes,
    availability schedules, and images.
-   Configure dine-in, takeaway, and delivery prices where permitted.
-   Schedule menu availability and mark items unavailable.
-   Preserve historical order-item snapshots so menu edits do not change
    old bills.

### Operations

-   Monitor live orders, table occupancy, kitchen backlog, order
    cancellations, and service times.
-   Review shift summaries and branch comparisons.
-   Configure table layouts, sections, order types, and kitchen routing.

### Inventory and procurement

-   Define ingredients, units, conversion rules, recipes, and reorder
    thresholds.
-   Review stock movement, wastage, transfers, purchase requests,
    purchase orders, and goods received.
-   Require approval for high-value or unusual stock adjustments.
-   Track supplier pricing and purchase history.

### Finance and reporting

-   Configure taxes and invoice numbering according to applicable local
    rules.
-   Review sales, payment methods, refunds, discounts, expenses, cash
    reconciliation, and profitability.
-   Distinguish gross sales, net sales, tax, discounts, refunds, and
    collected payments.
-   Provide exportable reports with access controls.
-   Do not label revenue minus selected costs as accounting profit
    unless all required cost categories are included.

### Customer management

-   View customer profiles and purchase history subject to privacy
    policy.
-   Configure loyalty rules, coupons, feedback workflows, and
    consent-based marketing.
-   Provide opt-out and communication preference controls.

## 5. Permissions

-   `business.settings.manage`
-   `branches.manage`
-   `staff.manage`
-   `roles.assign`
-   `menu.manage`
-   `orders.read_all`
-   `billing.read`
-   `refunds.approve`
-   `inventory.manage`
-   `purchases.approve`
-   `finance.read`
-   `reports.read`
-   `crm.manage`

Owner access is limited to their tenant. Branch-specific access must be
enforced for every query and command.

## 6. Key API endpoints

-   `GET /api/v1/business/dashboard`
-   `GET /api/v1/branches`
-   `POST /api/v1/branches`
-   `GET /api/v1/staff`
-   `POST /api/v1/staff/invitations`
-   `GET /api/v1/menu/items`
-   `POST /api/v1/menu/items`
-   `GET /api/v1/reports/sales`
-   `GET /api/v1/inventory/summary`
-   `GET /api/v1/finance/summary`
-   `PATCH /api/v1/business/settings`

## 7. Acceptance criteria

-   Owner cannot access another tenant's data by changing an ID in a URL
    or request body.
-   Owner can switch between authorized branches and see clearly scoped
    data.
-   Branch-specific menu and pricing overrides are explicit.
-   High-risk actions require appropriate permission and, where
    configured, approval.
-   Financial reports reconcile with invoices, payments, refunds, and
    cash sessions.
-   Changes to tax, invoice, and financial settings are audited.
