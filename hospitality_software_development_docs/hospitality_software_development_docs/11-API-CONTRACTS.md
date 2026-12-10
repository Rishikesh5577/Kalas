# API Contract and Integration Guide

## 1. Conventions

-   Base path: `/api/v1`
-   JSON request/response.
-   UTC timestamps in ISO 8601.
-   Stable error codes.
-   Cursor pagination for high-volume collections.
-   Idempotency key on retryable commands.
-   Tenant and branch scope derived from authenticated context.

## 2. Standard response

``` json
{
  "data": {},
  "meta": {
    "requestId": "uuid"
  }
}
```

## 3. Standard error

``` json
{
  "error": {
    "code": "ORDER_NOT_FOUND",
    "message": "The requested order was not found.",
    "requestId": "uuid",
    "details": []
  }
}
```

## 4. Authentication

-   `POST /auth/login`
-   `POST /auth/refresh`
-   `POST /auth/logout`
-   `POST /auth/mfa/verify`
-   `GET /auth/me`
-   `GET /auth/memberships`

Use short-lived access tokens and refresh-token rotation. Browser token
storage must be selected with CSRF/XSS risks in mind. Device clients
require revocable device credentials.

## 5. Core endpoint groups

-   `/platform/**`
-   `/tenants/**`
-   `/hotels/**`
-   `/branches/**`
-   `/users/**`
-   `/roles/**`
-   `/menu/**`
-   `/tables/**`
-   `/orders/**`
-   `/kitchen/**`
-   `/bills/**`
-   `/payments/**`
-   `/refunds/**`
-   `/inventory/**`
-   `/purchases/**`
-   `/customers/**`
-   `/reports/**`
-   `/subscriptions/**`
-   `/sync/**`

## 6. Example order command

`POST /api/v1/orders` Headers: - `Authorization: Bearer ...` -
`Idempotency-Key: <unique-command-key>`

Request:

``` json
{
  "branchId": "branch-uuid",
  "orderType": "DINE_IN",
  "tableId": "table-uuid",
  "items": [
    {
      "menuItemId": "item-uuid",
      "quantity": 2,
      "modifierIds": [],
      "notes": "Less spicy"
    }
  ]
}
```

The server validates current menu price, tax, availability, modifiers,
table state, and user permission. The client must not be authoritative
for totals.

## 7. WebSocket topics

Use authorized subscriptions such as: -
`/topic/branches/{branchId}/orders` -
`/topic/branches/{branchId}/kitchen` - `/user/queue/notifications`

The server must verify membership and permissions before subscription.
Do not trust a branch ID in a topic path.

## 8. API documentation

Generate OpenAPI from Spring Boot and publish versioned documentation.
Add contract tests between backend, Flutter clients, and React
applications. Avoid breaking changes; use additive evolution and
deprecation windows.
