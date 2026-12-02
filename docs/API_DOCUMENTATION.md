# Nexus API reference

The gateway exposes **14 business method/path pairs and one health endpoint**. Each of the four downstream services has an internal health endpoint, giving **19 Express route definitions across the five apps**. The core routes have been verified through local Docker. Live general Gemini chat depends on configuration.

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
| PUT /products/:id | Admin | Product fields, including optional imageUrl and stock | 200, updated product | 400, 401, 403, 404, 500 |
| DELETE /products/:id | Admin | — | 204, deleted product | 400, 401, 403, 404, 500 |
| POST /orders | Customer session | items array with productId and integer quantity | 201, new order or 200, existing order for the same Idempotency-Key | 400, 401, 409, 500, 503 |
| GET /orders/:userId | Matching JWT subject | — | 200, newest-first order array | 401, 403, 500 |
| POST /chat/message | Customer session | message, up to 2,000 characters | 200, reply | 400, 401, 429, 503 |

For checkout retries, send the same UUID in Idempotency-Key. A different cart with that key receives 409. Login and refresh set a browser session cookie. A proxy connection failure can return 502. Products contain `_id`, `name`, `price`, `description` and `category`. Orders contain `id`, `user_id`, `items`, `status` and `created_at`. Each stored item has `productId`, `quantity`, `name` and `price`. Chat currently supports an exact prompt such as “Where is my order?” for deterministic lookup. The Gemini model receives only general messages, with no direct access to records.

The machine-readable contract is available in [openapi.json](../openapi.json).

Catalog listing returns { products, total, page, limit } when page or limit is supplied. Sort values are newest, price_asc, and price_desc. Stock is optional for earlier products. Checkout checks recorded stock without reserving or decrementing it.
