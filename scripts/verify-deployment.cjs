const assert = require("node:assert/strict");

function origin(value, name) {
  const url = new URL(value ?? "");
  assert.equal(url.protocol, "https:", name + " must use HTTPS.");
  assert.equal(
    url.href,
    url.origin + "/",
    name + " must be an origin without a path.",
  );
  return url.origin;
}

function request(url, options) {
  return fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
}

async function main() {
  if (process.argv.length !== 4) {
    throw new Error(
      "Usage: node scripts/verify-deployment.cjs https://app.example.com https://api.example.com",
    );
  }
  const frontend = origin(process.argv[2], "Frontend");
  const gateway = origin(process.argv[3], "Gateway");

  const [homepage, directRoute, health, catalog, preflight] = await Promise.all(
    [
      request(frontend + "/"),
      request(frontend + "/products"),
      request(gateway + "/ready"),
      request(gateway + "/products?limit=1", { headers: { Origin: frontend } }),
      request(gateway + "/auth/refresh", {
        method: "OPTIONS",
        headers: {
          Origin: frontend,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "content-type",
        },
      }),
    ],
  );
  assert.equal(homepage.status, 200, "Frontend homepage");
  assert.equal(directRoute.status, 200, "Frontend SPA routing");
  assert.equal(health.status, 200, "Gateway readiness");
  assert.equal((await health.json()).status, "ready", "Readiness response");
  assert.equal(catalog.status, 200, "Public catalog");
  assert.equal(
    catalog.headers.get("access-control-allow-origin"),
    frontend,
    "Catalog CORS",
  );
  assert.ok(Array.isArray((await catalog.json()).products), "Catalog response");
  assert.ok(preflight.ok, "Auth cookie preflight");
  assert.equal(
    preflight.headers.get("access-control-allow-origin"),
    frontend,
    "Auth CORS",
  );
  assert.equal(
    preflight.headers.get("access-control-allow-credentials"),
    "true",
    "Auth credentials",
  );

  const html = await homepage.text();
  assert.match(
    await directRoute.text(),
    /id=["']root["']/,
    "Direct route serves the React shell",
  );
  const modules = [
    ...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi),
  ]
    .map(([, src]) => new URL(src, frontend))
    .filter((url) => url.origin === frontend);
  assert.ok(modules.length, "Frontend bundle");
  const bundles = await Promise.all(
    modules.map(async (url) => {
      const response = await request(url);
      assert.ok(response.ok, "Published frontend asset");
      return response.text();
    }),
  );
  assert.ok(
    bundles.some((bundle) => bundle.includes(gateway)),
    "Published bundle uses the supplied gateway origin",
  );
  console.log(
    "Hosted frontend, SPA routing, gateway readiness, catalog, and credentialed CORS passed.",
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
