# Nexus API reference

The gateway exposes **8 business method/path pairs and one health endpoint**. Each of the four downstream services has an internal health endpoint, giving **13 Express route definitions across the five apps**. These are source counts. Full live validation is pending.

Use JSON request bodies and `Authorization: Bearer <access-token>` for protected routes. JSON errors use `{ "error": "message" }`. Gateway responses carry an `x-request-id`.

| Method and path | Authorization | Body | Success | Common errors |
|---|---|---|---|---|
| GET /health | Public | — | 200, gateway status | — |
| POST /auth/signup | Public | email, password | 201, user and confirmation | 400, 409, 429, 500 |
| POST /auth/login | Public | email, password | 200, token and expiresIn | 400, 401, 429, 500 |
| GET /products | Public | — | 200, product array | 500 |
| GET /products/:id | Public | — | 200, one product | 400, 404, 500 |
| POST /products | Admin | name, price, optional description and category | 201, product | 400, 401, 403, 500 |
| POST /orders | Customer session | items array with productId and integer quantity | 201, order snapshot | 400, 401, 409, 500, 503 |
| GET /orders/:userId | Matching JWT subject | — | 200, newest-first order array | 401, 403, 500 |
| POST /chat/message | Customer session | message, up to 2,000 characters | 200, reply | 400, 401, 429, 503 |

A proxy connection failure can return 502. Products contain `_id`, `name`, `price`, `description` and `category`. Orders contain `id`, `user_id`, `items`, `status` and `created_at`. Each stored item has `productId`, `quantity`, `name` and `price`. Chat currently supports an exact prompt such as “Where is my order?” for deterministic lookup. The Gemini model receives only general messages, with no direct access to records.

The machine-readable contract is available in [openapi.json](openapi.json).
