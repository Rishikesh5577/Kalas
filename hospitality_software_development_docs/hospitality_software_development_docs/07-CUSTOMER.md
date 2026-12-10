# Role Specification --- Customer (Optional)

## 1. Mission

Allow guests to discover a business, view menus, order, pay, book tables
where supported, track orders, and manage loyalty preferences.

## 2. Applications

-   Web: React + TypeScript
-   Mobile: Flutter, if a dedicated customer app is commercially
    justified
-   Guest checkout should be supported where business rules allow.

## 3. Navigation

1.  Restaurant Discovery
2.  Restaurant Profile
3.  Menu
4.  Cart
5.  Checkout
6.  Order Tracking
7.  Order History
8.  Loyalty & Offers
9.  Feedback
10. Profile & Preferences

## 4. Functional requirements

-   Browse public restaurant information and available menus.
-   Select branch before ordering.
-   Check branch-specific hours, delivery/pickup availability, and item
    availability.
-   Add items, modifiers, notes, and quantities to cart.
-   Display fees, taxes, discounts, and total before payment.
-   Support guest checkout or account login.
-   Submit online order and receive order reference.
-   Track confirmed order status.
-   Pay using an approved payment gateway.
-   View receipts and order history.
-   Submit ratings and feedback subject to moderation.
-   Manage marketing consent and communication preferences.
-   Redeem loyalty points only after server-side eligibility checks.

## 5. Security and privacy

-   Public APIs must expose only public menu and business information.
-   Customer must only access their own orders and profile.
-   Use secure payment provider flows; never store card security codes.
-   Apply rate limits and abuse protection to public ordering endpoints.
-   Protect against coupon abuse, automated ordering, and replayed
    checkout requests.
-   Provide account deletion/export processes according to applicable
    law and retention obligations.

## 6. Permissions

-   `public.menu.read`
-   `customer.profile.read_own`
-   `customer.profile.update_own`
-   `customer.orders.create_own`
-   `customer.orders.read_own`
-   `customer.feedback.create`
-   `customer.loyalty.read_own`

## 7. Key API endpoints

-   `GET /api/v1/public/restaurants`
-   `GET /api/v1/public/restaurants/{slug}/menu`
-   `POST /api/v1/customer/cart/quote`
-   `POST /api/v1/customer/orders`
-   `GET /api/v1/customer/orders/{orderId}`
-   `GET /api/v1/customer/orders`
-   `POST /api/v1/customer/feedback`
-   `GET /api/v1/customer/loyalty`

## 8. Acceptance criteria

-   Customer cannot access another customer's order by changing an ID.
-   Price, tax, availability, coupon, and delivery fee are recalculated
    by the server at checkout.
-   Payment success is verified server-side.
-   Guest checkout does not expose unnecessary personal information.
-   Marketing messages are sent only with valid consent and opt-out
    support.
