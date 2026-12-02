# Nexus architecture

The browser calls Express through the gateway. The gateway verifies JWTs for orders, chat and product creation, and passes a verified subject to internal services. Compose publishes the gateway port only. Order asks Product to reserve stock and return authoritative price snapshots. AI Chat queries the caller's order history for the supported order-status prompt and keeps order data out of Gemini requests.

```mermaid
erDiagram
  USERS {
    uuid id PK
    string email UK
    string password_hash
    string role
  }
  ORDERS {
    uuid id PK
    uuid user_id
    jsonb items
    string status
  }
  USERS ||--o{ ORDERS : "logical ownership"
  PRODUCTS {
    objectid id PK
    string name
    number price
    string category
  }
```

The ownership link is currently enforced by authenticated application requests. The schema has no foreign key between these tables. MongoDB product IDs are stored in order snapshots. PostgreSQL is shared infrastructure with service-owned tables. PostgreSQL records a durable checkout attempt before Order contacts Product. Product decrements all tracked stock and writes a reservation record in a single MongoDB transaction. If an item is unavailable, the transaction rolls back the entire cart. Order writes the order snapshot and completes the attempt in one PostgreSQL transaction.

The two databases commit independently. If Order loses the response or stops after the MongoDB commit, its recovery worker replays the attempt. Product uses the attempt UUID to return the original snapshot without decrementing stock again. An unresolved request can complete after the browser receives 503. Completed reservations and attempt records are retained for replay. Order writes each status transition and its history entry in the same PostgreSQL statement. When a pending order is cancelled, Order first records cancelling. Product credits still-tracked items and records release in a single MongoDB transaction. A recovery worker finishes the PostgreSQL transition after a lost response, and replay cannot credit stock twice.

Historical reservations without per-item tracking metadata can be cancelled, but their stock needs manual reconciliation. Deleted products and products whose stock tracking has been disabled are not credited. Shipment statuses are internal workflow states.

Order owns saved shipping addresses. Checkout copies the selected address into the durable attempt and the resulting order. The order keeps its delivery details if the customer edits or deletes the saved address.

The admin dashboard requests service-owned aggregates through the gateway. Auth counts accounts, Product counts catalog items and tracked stock at five units or fewer, and Order aggregates its stored snapshots. Delivered order value is the sum of demo orders marked delivered. The dashboard counts recent daily orders and ranks products by units in active orders from the last 30 days. It does not represent payments collected.

Chat owns its conversation table in PostgreSQL. The gateway forwards the authenticated subject, and every conversation read, update, and delete is scoped to that subject. Catalog results and order statuses come from their respective services. Only previous general-shopping turns are sent to Gemini as context.
