const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");

const base = process.env.NEXUS_GATEWAY_URL || "http://localhost:3000";

async function request(path, status, { method = "GET", body, token, cookie, origin, captureCookie, idempotencyKey } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
      ...(origin ? { origin } : {}),
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const result = response.status === 204 ? {} : await response.json();
  assert.ok([status].flat().includes(response.status), method + " " + path + ": expected " + status + ", got " + response.status + " " + JSON.stringify(result.error ?? ""));
  return captureCookie ? { ...result, cookie: response.headers.get("set-cookie") } : result;
}

async function run() {
  const tag = randomUUID();
  const credentials = (role) => ({ email: `nexus-${role}-${tag}@example.test`, password: randomUUID() });
  const admin = credentials("admin");
  const customer = credentials("customer");
  const outsider = credentials("outsider");

  await request("/health", 200);
  for (const account of [admin, customer, outsider]) {
    await request("/auth/signup", 201, { method: "POST", body: account });
  }
  await request("/auth/signup", 409, { method: "POST", body: customer });
  execFileSync("docker", ["compose", "exec", "-T", "postgres", "psql", "-v", "ON_ERROR_STOP=1",
    "-U", "appuser", "-d", "authdb", "-c", `UPDATE users SET role='admin' WHERE email='${admin.email}'`],
    { stdio: "pipe" });
  const login = (body) => request("/auth/login", 200, { method: "POST", body });
  const { token: adminToken } = await login(admin);
  const { token: customerToken } = await login(customer);
  const { token: outsiderToken } = await login(outsider);

  await request("/auth/profile", 401);
  const profile = await request("/auth/profile", 200, { token: customerToken });
  assert.equal(profile.email, customer.email);
  await request("/auth/profile", 400, { method: "PATCH", token: customerToken, body: { displayName: 7 } });
  const updatedProfile = await request("/auth/profile", 200, {
    method: "PATCH", token: customerToken, body: { displayName: "  Demo Customer  ", role: "admin" },
  });
  assert.equal(updatedProfile.display_name, "Demo Customer");
  assert.equal(updatedProfile.role, "customer");

  const body = { name: `Demo headphones ${tag}`, category: "Audio", price: 29.95 };
  await request("/products", 403, { method: "POST", token: customerToken, body });
  const product = await request("/products", 201, { method: "POST", token: adminToken, body });
  await request("/products/" + product._id, 200);
  assert.ok((await request("/products", 200)).some(({ _id }) => _id === product._id));

  const productPath = "/products/" + product._id;
  const updated = { ...body, stock: 4, imageUrl: "https://example.test/headphones.png" };
  await request(productPath, 403, { method: "PUT", token: customerToken, body: updated });
  await request(productPath, 401, { method: "DELETE" });
  await request(productPath, 400, { method: "PUT", token: adminToken, body: { ...updated, stock: -1 } });
  const edited = await request(productPath, 200, { method: "PUT", token: adminToken, body: updated });
  assert.equal(edited.stock, 4);
  const options = new URLSearchParams({ q: tag, category: "Audio", page: 1, limit: 1, sort: "price_asc" });
  const filtered = await request("/products?" + options, 200);
  assert.equal(filtered.total, 1);
  assert.equal(filtered.products[0]._id, product._id);
  await request("/products?sort=__proto__", 400);
  await request("/orders", 409, {
    method: "POST", token: customerToken, body: { items: [{ productId: product._id, quantity: 5 }] },
  });
  await request("/orders", 401, { method: "POST", body: { items: [] } });
  const checkout = {
    method: "POST",
    token: customerToken,
    idempotencyKey: randomUUID(),
    body: { items: [{ productId: product._id, quantity: 2, price: 0 }] },
  };
  const [order, repeat] = await Promise.all([
    request("/orders", [200, 201], checkout),
    request("/orders", [200, 201], checkout),
  ]);
  assert.equal(order.id, repeat.id);
  await request("/orders", 409, { ...checkout, body: { items: [{ productId: product._id, quantity: 3 }] } });
  assert.equal(order.items[0].price, product.price);
  assert.equal(order.items[0].quantity, 2);
  const orders = await request("/orders/" + order.user_id, 200, { token: customerToken });
  assert.equal(orders.filter(({ id }) => id === order.id).length, 1);
  await request("/orders/" + order.user_id, 403, { token: outsiderToken });
  const support = await request("/chat/message", 200, {
    method: "POST", token: customerToken, body: { message: "Where is my order?" },
  });
  assert.ok(support.reply.includes(order.id));
  const outsiderSupport = await request("/chat/message", 200, {
    method: "POST", token: outsiderToken, body: { message: "Where is my order?" },
  });
  assert.ok(!outsiderSupport.reply.includes(order.id));
  await request("/products", 201, { method: "POST", token: adminToken, body: { ...body, name: "Demo storefront item" } });
  await request(productPath, 204, { method: "DELETE", token: adminToken });
  await request(productPath, 404);
  const savedOrder = await request("/orders/" + order.user_id, 200, { token: customerToken });
  assert.ok(savedOrder.some((entry) => entry.id === order.id && entry.items[0].name === product.name));
  const session = await request("/auth/login", 200, { method: "POST", body: customer, captureCookie: true });
  assert.match(session.cookie, /HttpOnly/i);
  const oldCookie = session.cookie.split(";")[0];
  await request("/auth/refresh", 403, { method: "POST", cookie: oldCookie, origin: "https://untrusted.example.test" });
  const refreshed = await request("/auth/refresh", 200, { method: "POST", cookie: oldCookie, captureCookie: true });
  const newCookie = refreshed.cookie.split(";")[0];
  assert.notEqual(oldCookie, newCookie);
  await request("/auth/refresh", 401, { method: "POST", cookie: oldCookie });
  await request("/auth/logout", 204, { method: "POST", cookie: newCookie });
  await request("/auth/refresh", 401, { method: "POST", cookie: newCookie });
  const gemini = await request("/chat/message", [200, 503], {
    method: "POST", token: customerToken, body: { message: "Give me one tip for picking headphones." },
  });
  console.log(gemini.reply ? "Live Gemini response verified." : "General Gemini chat unavailable: " + gemini.error);
  console.log("Gateway, registration, admin catalog, checkout, order ownership, support and session rotation passed.");
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
