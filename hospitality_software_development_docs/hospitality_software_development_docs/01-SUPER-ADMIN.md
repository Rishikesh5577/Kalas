# Role Specification --- Super Admin (Platform Owner)

## 1. Mission

Operate the SaaS platform across all tenant businesses. Super Admin
manages platform configuration, tenant lifecycle, subscriptions,
platform support, service health, and platform-wide reporting. Super
Admin is not a normal hotel employee and must not automatically receive
unrestricted access to tenant financial or customer data.

## 2. Application

-   Web: React + TypeScript
-   Suggested route root: `/platform`
-   Backend modules: `platform`, `tenants`, `subscriptions`, `plans`,
    `support`, `feature-flags`, `audit`, `platform-analytics`

## 3. Navigation

1.  Overview
2.  Tenants / Businesses
3.  Plans & Subscriptions
4.  Payments & Invoices
5.  Platform Users
6.  Feature Flags
7.  Support Tickets
8.  Announcements
9.  Platform Analytics
10. System Health
11. Audit Logs
12. Platform Settings

## 4. Functional requirements

### Dashboard

-   Show total tenants, active tenants, trial tenants, suspended
    tenants, active subscriptions, renewals due, monthly recurring
    revenue, failed payments, support backlog, and service health.
-   Filter by date range, plan, region, tenant status, and business
    category.
-   Clearly label estimated versus finalized financial metrics.

### Tenant lifecycle

-   Create tenant or invite owner.
-   Verify business onboarding information.
-   Activate, suspend, reactivate, or close a tenant with reason and
    audit event.
-   View tenant profile, branches, subscription, device count, and
    support history.
-   Never delete a tenant's operational data as a side effect of
    suspension.
-   Provide controlled data export and retention workflows.

### Plans and subscriptions

-   Create plans, pricing, billing intervals, trial rules, feature
    entitlements, branch limits, user limits, device limits, and storage
    limits.
-   Assign or change a plan with effective date and audit record.
-   Handle grace periods, failed payment states, renewals, cancellation,
    and proration rules.
-   Do not hard-code plan entitlements in frontend code.

### Platform payments

-   View gateway references, payment status, settlement status, refunds,
    and platform invoices.
-   Use a payment provider integration; do not store card PAN or CVV.
-   Reconcile gateway webhooks idempotently.

### Feature flags

-   Enable features by plan, tenant, region, or controlled rollout
    cohort.
-   Support emergency kill switches for unsafe or malfunctioning
    features.
-   Record who changed a flag, old value, new value, reason, and
    timestamp.

### Support

-   Create, assign, prioritize, escalate, and resolve support tickets.
-   Allow time-limited, consent-based tenant support access where
    legally and operationally appropriate.
-   Record every support access action. Do not silently impersonate a
    tenant user.

### System health

-   Show API availability, queue lag, sync backlog, database health,
    error rates, and deployment status.
-   Link to observability tools rather than exposing secrets or raw
    infrastructure credentials.

## 5. Permissions

Example permissions: - `platform.dashboard.read` -
`platform.tenants.read` - `platform.tenants.create` -
`platform.tenants.suspend` - `platform.plans.manage` -
`platform.subscriptions.read` - `platform.feature_flags.manage` -
`platform.support.manage` - `platform.audit.read` -
`platform.settings.manage`

Use separate platform-admin roles such as `PLATFORM_OWNER`,
`PLATFORM_OPERATIONS`, `PLATFORM_SUPPORT`, and `PLATFORM_FINANCE`. Apply
least privilege.

## 6. Key API endpoints

-   `GET /api/v1/platform/overview`
-   `GET /api/v1/platform/tenants`
-   `POST /api/v1/platform/tenants`
-   `GET /api/v1/platform/tenants/{tenantId}`
-   `POST /api/v1/platform/tenants/{tenantId}/suspend`
-   `POST /api/v1/platform/tenants/{tenantId}/reactivate`
-   `GET /api/v1/platform/plans`
-   `POST /api/v1/platform/plans`
-   `PATCH /api/v1/platform/plans/{planId}`
-   `GET /api/v1/platform/subscriptions`
-   `GET /api/v1/platform/audit-logs`
-   `GET /api/v1/platform/health`

All endpoints require platform-scoped authorization and pagination.

## 7. Data entities

-   `PlatformUser`
-   `Tenant`
-   `SubscriptionPlan`
-   `Subscription`
-   `PlatformInvoice`
-   `PlatformPayment`
-   `FeatureFlag`
-   `SupportTicket`
-   `PlatformAuditEvent`

## 8. Acceptance criteria

-   A support user cannot change plans unless granted the relevant
    permission.
-   Suspending a tenant blocks new authorized cloud operations according
    to policy but does not erase local records.
-   Every plan, subscription, feature-flag, and tenant-status change is
    auditable.
-   Tenant lists are paginated and filterable.
-   Sensitive tenant access requires explicit authorization and is
    logged.
-   Dashboard totals reconcile against source subscription and payment
    records.
