# Nexus deployment

## Local first

Run commands from the repository root.

- Copy `.env.example` to `.env`. Set `JWT_SECRET` to a long random secret and optionally set the Gemini variables.
- Run `docker compose up --build`. Fresh PostgreSQL volumes apply the schema automatically. For existing volumes, run the following from the repo root in PowerShell.

```powershell
Get-Content -Raw services/auth-service/src/config/init.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U appuser -d authdb
```

Register your demo administrator first. On your local demo database, substitute their email and run:

```powershell
docker compose exec postgres psql -U appuser -d authdb -c "UPDATE users SET role='admin' WHERE email='admin@example.com';"
```

Sign in again to get a new role claim. Create catalog entries from the admin's Catalog page.

## Render, Atlas and Vercel

1. Create PostgreSQL and MongoDB databases. Restrict database network access to the backend and configure TLS per the providers. MongoDB must be a replica set or sharded cluster that supports transactions. Local Compose initializes a single-node replica set automatically.
2. Run `npm ci --prefix scripts` if a lockfile is present, or `npm install --prefix scripts`. Set `DATABASE_URL` to a database connection URL with verified TLS and run `node scripts/migrate.js`. Apply migrations before routing traffic.
3. On Render create the four downstream Docker services on a private network using their service directories as Docker contexts. Set Auth and Order `DATABASE_URL`, Product `MONGO_URL`, Order `PRODUCT_SERVICE_URL`, and Chat `ORDER_SERVICE_URL`. Set `JWT_SECRET` in Auth and Gateway. Set the same dedicated `INVENTORY_SERVICE_KEY` in Product and Order. Set `GEMINI_API_KEY` and `GEMINI_MODEL` in Chat.
4. Expose only the Gateway. Use its Dockerfile in `api-gateway/`, set the four `*_SERVICE_URL` variables to downstream private URLs, configure `FRONTEND_URL` for the exact frontend origin and use `/health` for its health probe.
5. On Vercel set the root to `frontend`, use the Vite build and publish `dist`. Set `VITE_GATEWAY_URL` to the gateway HTTPS URL and redeploy after changing it. The existing SPA rewrite handles direct route navigation.
6. Run the [acceptance checks](TESTING.md). Verify database persistence, HTTPS, CORS, service isolation and browser connectivity before publishing a demo URL.

Private services and database instances may carry charges. Confirm pricing, availability, cold-start behavior and limits for each service before provisioning. Browser sessions need same-site frontend and API hostnames in production, such as app.example.com and api.example.com. Set `SESSION_COOKIE_SECURE=true` in Auth and configure FRONTEND_URL to the exact HTTPS origin. Use localhost consistently across both local origins. A Render Blueprint is not included. Verify the hosted UI and API together before publishing a full demo link.
