# Nexus implementation checklist

## P0
- [x] Inventory the source and audit resume claims
- [x] Guard order ownership and isolate downstream Compose ports
- [x] Validate and reprice checkout
- [x] Add checkout and order-access regression tests
- [ ] Verify registration through checkout against live databases
- [x] Add Auth and Chat request limits and Compose database readiness checks
- [ ] Live readiness, full service health and release verification

## P1
- [x] Customer/admin access claim and admin-only product creation
- [x] Deterministic latest-order support lookup with a mocked regression test
- [x] Environment examples, database schema migration, seed script and manual deployment guide
- [ ] Refresh sessions, profiles, address management and admin user management
- [ ] Product update/delete, inventory reservations, search and pagination
- [ ] Order lifecycle, shipping and duplicate checkout protection
- [ ] Grounded product support, conversation history and richer chat
- [x] OpenAPI contract for gateway routes
- [ ] Render Blueprint and live hosting verification

## P2
- [ ] Public, customer and admin page coverage
- [ ] Real analytics, accessibility review, responsive layout and theme polish
- [ ] Screenshots and recorded demo
- [x] Interview guide and resume wording
