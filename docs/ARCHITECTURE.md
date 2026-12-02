# Nexus architecture

The browser calls Express through the gateway. The gateway verifies JWTs for orders, chat and product creation, and passes a verified subject to internal services. Compose publishes the gateway port only. Order queries Product for authoritative prices before persisting a snapshot. AI Chat queries the caller's order history for the supported order-status prompt and keeps order data out of Gemini requests.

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

The ownership link is currently enforced by authenticated application requests. The schema has no foreign key between these tables. MongoDB product IDs are stored in order snapshots. PostgreSQL is shared infrastructure with service-owned tables. Orders are currently inserted in one statement. Cross-service stock reservation and compensation remain future work.
