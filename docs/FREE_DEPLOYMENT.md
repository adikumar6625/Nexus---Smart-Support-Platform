# Free-tier Nexus demo

[render-free.yaml](../render-free.yaml) defines one Render Free web service. It builds the React storefront and runs the five Nexus processes inside one Docker container. Only the gateway is public. The storefront and gateway share an HTTPS origin, and browser requests use `/api`, so refresh cookies work without a custom domain.

The processes share one service's CPU and memory. A service crash restarts the container, and Render can suspend it while idle. Use this option for a portfolio demo. Use [the separate-service Blueprint](DEPLOYMENT.md) when each backend needs its own deployment and compute.

## Set up free resources

1. Create a Neon Free PostgreSQL project and copy a connection string with TLS enabled. The app runs the schema migration when the container starts. [Neon Free plan](https://neon.com/blog/neon-free-plan-1-gb-per-project)
2. Create an Atlas Free cluster. Set up a database user for the catalog and allow the Render service's documented outbound addresses in Atlas. Put the intended database name in the MongoDB connection string. [Atlas Free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)
3. In Render, create a Blueprint from the repository and set the Blueprint path to `render-free.yaml`. Confirm the plan is **Free** and provide `DATABASE_URL` and `MONGO_URL` in Render. Render generates the JWT and inventory signing values. `GEMINI_API_KEY` and `GEMINI_MODEL` can be added later if you want general Gemini chat. Catalog and order support work without them.
4. Wait for deployment. Open the assigned Render URL directly and check `/api/ready` and `/api/products?limit=1`. Sign in with a sample account. A cold start can take about a minute. Check provider quotas before sharing publicly. [Render free-tier limits](https://render.com/docs/free)
5. Register an admin account and promote it through the Neon SQL editor using `UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';` with the real demo account email. Sign in again to add catalog items. Use sample shipping and support data.

This option serves the full demo from Render. The existing Vercel preview can remain a separate frontend preview.

## Local verification

Build with `docker build -f Dockerfile.demo -t nexus-free-demo .`. Run the image with PostgreSQL and MongoDB replica-set URLs, strong development signing values, and `FRONTEND_URL` set to the browser's local origin. Check SPA routes and `/api/ready`, then run `node frontend/tests/storefront.cjs` with `NEXUS_FRONTEND_URL` set to that origin and the Compose test database available.
