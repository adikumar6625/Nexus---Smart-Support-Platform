# Nexus API reference

The gateway exposes **29 business method/path pairs and two health endpoints**. Each of the four downstream services has internal liveness and readiness endpoints, giving **39 Express route definitions across the five apps**. The core routes have been verified through local Docker. Live general Gemini chat depends on configuration.

Use JSON request bodies and `Authorization: Bearer <access-token>` for protected routes. JSON errors use `{ "error": "message" }`. Gateway responses carry an `x-request-id`.

| Method and path | Authorization | Body | Success | Common errors |
|---|---|---|---|---|
| GET /health | Public | — | 200, gateway status | — |
| POST /auth/signup | Public | email, password | 201, user and confirmation | 400, 409, 429, 500 |
| POST /auth/login | Public | email, password | 200, token and expiresIn | 400, 401, 429, 500 |
| POST /auth/refresh | Refresh cookie | — | 200, new access token and rotated cookie | 401, 403, 429 |
| POST /auth/logout | Refresh cookie when present | — | 204, revoked refresh session and cleared cookie | 403, 429 |
| GET /auth/profile | Customer or admin | — | 200, own profile | 401, 404, 429 |
| PATCH /auth/profile | Customer or admin | displayName | 200, updated profile | 400, 401, 404, 429 |
| GET /products | Public | Query: q, category, sort, page, limit | 200, product array or paginated results | 400, 500 |
| GET /products/:id | Public | — | 200, one product | 400, 404, 500 |
| POST /products | Admin | name, price, optional description and category | 201, product | 400, 401, 403, 500 |
| PUT /products/:id | Admin | Product fields, including optional imageUrl and stock | 200, updated product | 400, 401, 403, 404, 409, 500 |
| DELETE /products/:id | Admin | — | 204, deleted product | 400, 401, 403, 404, 500 |
| POST /orders | Customer session | items array with productId and integer quantity, optional shippingAddressId | 201, new order or 200, existing order for the same Idempotency-Key | 400, 401, 404, 409, 500, 503 |
| GET /orders/:userId | Matching JWT subject | — | 200, newest-first order array | 401, 403, 500 |
| GET /orders/addresses | Customer session | ? | 200, own saved addresses | 401, 500 |
| POST /orders/addresses | Customer session | Address | 201, saved address | 400, 401, 500 |
| PUT /orders/addresses/:id | Address owner | Address | 200, updated address | 400, 401, 404, 500 |
| DELETE /orders/addresses/:id | Address owner | ? | 204, deleted saved address | 400, 401, 404, 500 |
| GET /auth/admin/users | Admin | Query: q, page | 200, account page and counts | 400, 401, 403, 429, 500 |
| PATCH /auth/admin/users/:id/role | Admin | role | 200, updated account | 400, 401, 403, 404, 409, 429, 500 |
| GET /products/admin/analytics | Admin | ? | 200, catalog count and low-stock summary | 401, 403, 500 |
| GET /orders/admin/analytics | Admin | ? | 200, totals, status distribution, 30-day trend and product rankings | 401, 403, 500 |
| GET /orders/admin | Admin | — | 200, up to 100 latest orders | 401, 403, 500 |
| GET /orders/detail/:id | Owner or admin | — | 200, order and status history | 400, 401, 404, 500 |
| POST /orders/detail/:id/cancel | Owner or admin | — | 200, cancelled order or 202, cancellation pending | 400, 401, 404, 409, 500 |
| PATCH /orders/detail/:id/status | Admin | status | 200, updated order with history | 400, 401, 403, 404, 409, 500 |
| POST /chat/message | Customer session | message, optional save and conversationId | 200, reply or saved turn | 400, 401, 404, 409, 429, 503 |
| GET /chat/conversations | Customer session | ? | 200, up to 50 own conversations | 401, 429, 503 |
| GET /chat/conversations/:id | Conversation owner | ? | 200, conversation with recent messages | 400, 401, 404, 429, 503 |
| DELETE /chat/conversations/:id | Conversation owner | ? | 204, deleted | 400, 401, 404, 429, 503 |

For checkout retries, send the same UUID in Idempotency-Key. A different cart with that key receives 409. Login and refresh set a browser session cookie. A proxy connection failure can return 502. Products contain `_id`, `name`, `price`, `description` and `category`. Orders contain `id`, `user_id`, `items`, `status` and `created_at`. Each stored item has `productId`, `quantity`, `name` and `price`. Chat currently supports an exact prompt such as “Where is my order?” for deterministic lookup. The Gemini model receives only general messages, with no direct access to records.

The machine-readable contract is available in [openapi.json](../openapi.json).

Catalog listing returns { products, total, page, limit } when page or limit is supplied. Sort values are newest, price_asc, and price_desc. Stock is optional for earlier products. Checkout reserves and decrements tracked stock atomically for the cart. A definitive stock conflict returns 409. After a 503, retry with the same key because the durable attempt may complete in the background. To update stock safely while orders are being placed, send the previously read quantity as expectedStock. Omitting stock from a product update preserves the current quantity.


Admin status progresses from pending to processing, shipped, then delivered. Only pending orders can be cancelled. A 202 response means inventory release will be retried and order details can be polled for the final status.

An address requires label, recipient, line1, city, and country. It also accepts line2, region, and postalCode. The web checkout requires a saved address. The API still accepts orders without an address from existing demo clients. Checkout and order details return the captured shipping_address when present.

Set save to true to start saving a conversation or supply an existing conversationId to append. A saved response contains conversation metadata and the new pair of messages. The service retains the last 100 messages in each conversation. Explicit prompts such as Find products or Find products for headphones return current catalog matches without Gemini.
