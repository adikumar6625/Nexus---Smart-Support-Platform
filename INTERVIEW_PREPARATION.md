# Nexus interview preparation

## 30-second introduction

Nexus is a storefront and customer support project built with React and five Node services. It uses MongoDB for products and PostgreSQL for accounts and orders. Checkout looks up catalog prices on the server, and authenticated support can show a customer's latest order status without sending order records to Gemini.

## Two-minute walkthrough

Start with the gateway. Explain how it routes requests, verifies JWTs and passes identity to private services. Show the PostgreSQL users and orders schema alongside the MongoDB catalog. Walk through catalog-authoritative pricing and the order snapshot, then compare a general Gemini message with the deterministic order lookup. Close with the trade-offs of using two databases and separate services, including how you would handle stock reservations and session revocation.

## Demo and viva

Use the live checklist in TESTING.md. Explain why the checkout cannot trust client prices, what happens when Product is down, and how you would add stock reservation and duplicate-order protection. Demonstrate only flows that passed locally.

## Resume bullets

- Built a React storefront and five Node.js/Express services with centralized API routing, JWT authorization, PostgreSQL order persistence and a MongoDB catalog.
- Implemented cart and checkout with catalog-authoritative pricing, customer-scoped order history and regression coverage for invalid items and upstream failures.
- Integrated a configurable Gemini adapter and an authenticated support route for verified latest-order status. Containerized backend services with Docker Compose and configured a CI build and regression workflow.

## Technical questions

1. **What problem does Nexus address?** It connects a storefront and order history to a support assistant.
2. **Why microservices?** Separate domains can evolve and scale separately. The trade-off is network and deployment complexity.
3. **What are the five services?** Gateway, Auth, Product, Order and AI Chat.
4. **Why PostgreSQL?** Users need unique accounts and orders need durable SQL queries by owner.
5. **Why MongoDB?** The catalog uses MongoDB documents and Mongoose for product data.
6. **What is polyglot persistence?** The app uses different databases for different domains.
7. **Are PostgreSQL databases separate?** Auth and Order own separate tables on one database instance in Compose.
8. **How are passwords stored?** Bcrypt hashes with a cost of 10. Validation respects bcrypt's UTF-8 byte limit.
9. **What is in the JWT?** The token carries subject, email, role and expiration.
10. **How is logout handled?** The browser removes its token. The issued token remains valid until expiry.
11. **Are refresh tokens implemented?** No. A future refresh flow needs rotation, server-side storage and revocation.
12. **How are roles assigned?** Registration uses the default customer role. A database operator explicitly promotes a demo admin.
13. **Where is admin access enforced?** The gateway verifies the token and requires the admin role on product creation.
14. **How does the gateway route a request?** It selects a downstream service by path prefix and proxies the request.
15. **Where is identity forwarded?** The gateway derives the user ID from the verified JWT and adds an internal request header.
16. **What prevents cross-user reads?** The Order controller requires the requested ID to match the authenticated ID.
17. **Why are Docker ports restricted?** Downstream services rely on trusted internal routing and should be reachable only within the service network.
18. **Where does the cart live?** React context holds the cart and localStorage persists it.
19. **What price is stored at checkout?** The current catalog price, captured with the product name and requested quantity.
20. **What happens if the catalog is down?** Checkout returns 503 and skips the database insert.
21. **What happens if a product disappeared?** Checkout returns 409 so the customer can adjust the cart.
22. **How are orders persisted?** A parameterized INSERT stores a JSONB item snapshot and pending status.
23. **Where are transactions used?** Order creation uses a single atomic SQL insert. A multi-step workflow would require transactional writes and inventory compensation.
24. **How is order history queried?** Orders are filtered by user and sorted by creation time using a matching index.
25. **What payment integration exists?** Checkout is a labeled demo. It collects no payment.
26. **Where does Gemini run?** The AI Chat backend calls Gemini with server-side credentials and a configurable model.
27. **How does verified order lookup work?** The supported prompt queries the Order service under the caller's identity and formats the latest status without Gemini.
28. **How is prompt injection limited?** The model cannot invoke data tools or modify records. Unstructured responses are still probabilistic.
29. **What does a container contain?** Each backend image packages Node, dependencies and service source, and runs as the node user.
30. **How would you deploy it?** Vercel serves Vite output and talks over HTTPS to the Render gateway. Downstream apps must use private networking.
31. **How many APIs should you claim?** Eight business routes plus gateway health. The four internal health checks bring the source total to 13.
32. **What would you scale first?** Measure gateway latency, database pool saturation and Gemini quota. Add replica-safe rate limits before scaling the gateway horizontally.
33. **What is still unverified?** Full live checkout, a live Gemini request and public deployments need environment verification.
