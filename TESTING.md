# Nexus testing

Run `node --test tests/checkout.test.cjs tests/order-access.test.cjs tests/chat.test.cjs tests/rate-limit.test.cjs`, followed by `npm ci --prefix frontend` and `npm run build --prefix frontend`. GitHub Actions runs these checks and parses the Compose configuration.

Regression tests cover authoritative pricing, invalid and duplicate items, catalog failures, and order-history ownership. Tests use controlled dependencies. They do not create a database, boot the gateway, or contact Gemini.

## Live verification checklist

- Start Compose and confirm gateway health.
- Register an admin and customer, promote the admin, and sign in again.
- Create a product as admin and confirm the customer cannot create one.
- As customer, add an item to cart, check out and check order history.
- As a different customer, verify that the first customer's orders are inaccessible.
- Ask **Where is my order?** as the customer and compare the reply with order history.
- Configure Gemini and test a general shopping question plus a provider failure.
- Repeat from the deployed frontend before claiming that Render and Vercel are live.
