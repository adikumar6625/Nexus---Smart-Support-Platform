const assert = require("node:assert/strict");
const { createHash, randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");

const base = process.env.NEXUS_GATEWAY_URL || "http://localhost:3000";

async function request(
  path,
  status,
  {
    method = "GET",
    body,
    token,
    cookie,
    origin,
    captureCookie,
    idempotencyKey,
  } = {},
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
      ...(origin ? { origin } : {}),
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const result = response.status === 204 ? {} : await response.json();
  assert.ok(
    [status].flat().includes(response.status),
    method +
      " " +
      path +
      ": expected " +
      status +
      ", got " +
      response.status +
      " " +
      JSON.stringify(result.error ?? ""),
  );
  return captureCookie
    ? { ...result, cookie: response.headers.get("set-cookie") }
    : result;
}

async function run() {
  const tag = randomUUID();
  const credentials = (role) => ({
    email: `nexus-${role}-${tag}@example.test`,
    password: randomUUID(),
  });
  const admin = credentials("admin");
  const customer = credentials("customer");
  const outsider = credentials("outsider");

  await request("/health", 200);
  assert.equal((await request("/ready", 200)).status, "ready");
  await request("/auth/ready", 404);
  for (const account of [admin, customer, outsider]) {
    await request("/auth/signup", 201, { method: "POST", body: account });
  }
  await request("/auth/signup", 409, { method: "POST", body: customer });
  execFileSync(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "postgres",
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "appuser",
      "-d",
      "authdb",
      "-c",
      `UPDATE users SET role='admin' WHERE email='${admin.email}'`,
    ],
    { stdio: "pipe" },
  );
  const login = (body) => request("/auth/login", 200, { method: "POST", body });
  const { token: adminToken } = await login(admin);
  const { token: customerToken } = await login(customer);
  const { token: outsiderToken } = await login(outsider);

  await request("/auth/profile", 401);
  const profile = await request("/auth/profile", 200, { token: customerToken });
  assert.equal(profile.email, customer.email);
  await request("/auth/profile", 400, {
    method: "PATCH",
    token: customerToken,
    body: { displayName: 7 },
  });
  const updatedProfile = await request("/auth/profile", 200, {
    method: "PATCH",
    token: customerToken,
    body: { displayName: "  Demo Customer  ", role: "admin" },
  });
  assert.equal(updatedProfile.display_name, "Demo Customer");
  assert.equal(updatedProfile.role, "customer");

  const body = {
    name: `Demo headphones ${tag}`,
    category: "Audio",
    price: 29.95,
  };
  await request("/products", 403, {
    method: "POST",
    token: customerToken,
    body,
  });
  const product = await request("/products", 201, {
    method: "POST",
    token: adminToken,
    body,
  });
  await request("/products/" + product._id, 200);
  assert.ok(
    (await request("/products", 200)).some(({ _id }) => _id === product._id),
  );

  const productPath = "/products/" + product._id;
  const updated = {
    ...body,
    stock: 4,
    imageUrl: "https://example.test/headphones.png",
  };
  await request(productPath, 403, {
    method: "PUT",
    token: customerToken,
    body: updated,
  });
  await request(productPath, 401, { method: "DELETE" });
  await request(productPath, 400, {
    method: "PUT",
    token: adminToken,
    body: { ...updated, stock: -1 },
  });
  const edited = await request(productPath, 200, {
    method: "PUT",
    token: adminToken,
    body: updated,
  });
  assert.equal(edited.stock, 4);
  const options = new URLSearchParams({
    q: tag,
    category: "Audio",
    page: 1,
    limit: 1,
    sort: "price_asc",
  });
  const filtered = await request("/products?" + options, 200);
  assert.equal(filtered.total, 1);
  assert.equal(filtered.products[0]._id, product._id);
  await request("/products?sort=__proto__", 400);
  await request("/orders", 409, {
    method: "POST",
    token: customerToken,
    body: { items: [{ productId: product._id, quantity: 5 }] },
  });
  await request("/orders", 401, { method: "POST", body: { items: [] } });
  const addressInput = {
    label: "Demo",
    recipient: "Demo Customer",
    line1: "123 Sample Street",
    city: "Sample City",
    country: "India",
  };
  const addressesPath = "/orders/addresses";
  await request(addressesPath, 401);
  await request(addressesPath, 400, {
    method: "POST",
    token: customerToken,
    body: { ...addressInput, city: "" },
  });
  const shipping = await request(addressesPath, 201, {
    method: "POST",
    token: customerToken,
    body: addressInput,
  });
  const addressPath = addressesPath + "/" + shipping.id;
  assert.equal(
    (await request(addressesPath, 200, { token: outsiderToken })).length,
    0,
  );
  await request(addressPath, 404, {
    method: "PUT",
    token: outsiderToken,
    body: addressInput,
  });
  await request(addressPath, 404, { method: "DELETE", token: outsiderToken });
  await request("/orders", 404, {
    method: "POST",
    token: outsiderToken,
    body: {
      items: [{ productId: product._id, quantity: 1 }],
      shippingAddressId: shipping.id,
    },
  });

  const checkout = {
    method: "POST",
    token: customerToken,
    idempotencyKey: randomUUID(),
    body: {
      items: [{ productId: product._id, quantity: 2, price: 0 }],
      shippingAddressId: shipping.id,
    },
  };
  const [order, repeat] = await Promise.all([
    request("/orders", [200, 201], checkout),
    request("/orders", [200, 201], checkout),
  ]);
  assert.equal(order.id, repeat.id);
  await request("/orders", 409, {
    ...checkout,
    body: { items: [{ productId: product._id, quantity: 3 }] },
  });
  assert.equal(order.items[0].price, product.price);
  assert.equal(order.items[0].quantity, 2);
  assert.equal((await request(productPath, 200)).stock, 2);
  const racingCheckout = () =>
    request("/orders", [201, 409], {
      ...checkout,
      idempotencyKey: randomUUID(),
    });
  const independentOrders = await Promise.all([
    racingCheckout(),
    racingCheckout(),
  ]);
  assert.equal(independentOrders.filter((result) => result.id).length, 1);
  assert.equal((await request(productPath, 200)).stock, 0);
  await request(productPath, 409, {
    method: "PUT",
    token: adminToken,
    body: { ...updated, expectedStock: 4 },
  });
  const metadataOnly = await request(productPath, 200, {
    method: "PUT",
    token: adminToken,
    body,
  });
  assert.equal(metadataOnly.stock, 0);
  const orders = await request("/orders/" + order.user_id, 200, {
    token: customerToken,
  });
  assert.equal(orders.filter(({ id }) => id === order.id).length, 1);
  await request("/orders/" + order.user_id, 403, { token: outsiderToken });
  const support = await request("/chat/message", 200, {
    method: "POST",
    token: customerToken,
    body: { message: "Where is my order?" },
  });
  assert.ok(
    support.reply.includes(independentOrders.find((result) => result.id).id),
  );
  const catalogTurn = await request("/chat/message", 200, {
    method: "POST",
    token: customerToken,
    body: { message: "Find products for " + tag, save: true },
  });
  assert.equal(catalogTurn.messages[1].products[0].id, product._id);
  assert.equal(catalogTurn.messages[1].products[0].price, product.price);
  const conversationId = catalogTurn.conversation.id;
  const conversationPath = "/chat/conversations/" + conversationId;
  await request(conversationPath, 404, { token: outsiderToken });
  await request(conversationPath, 404, {
    method: "DELETE",
    token: outsiderToken,
  });
  await request("/chat/message", 404, {
    method: "POST",
    token: outsiderToken,
    body: { message: "Where is my order?", conversationId },
  });
  await request("/chat/message", 200, {
    method: "POST",
    token: customerToken,
    body: { message: "Where is my order?", conversationId },
  });
  const history = await request(conversationPath, 200, {
    token: customerToken,
  });
  assert.equal(history.messages.length, 4);
  assert.equal(history.messages[3].kind, "order");
  assert.ok(
    (await request("/chat/conversations", 200, { token: customerToken })).some(
      ({ id }) => id === conversationId,
    ),
  );
  await request(conversationPath, 204, {
    method: "DELETE",
    token: customerToken,
  });
  await request(conversationPath, 404, { token: customerToken });
  const outsiderSupport = await request("/chat/message", 200, {
    method: "POST",
    token: outsiderToken,
    body: { message: "Where is my order?" },
  });
  assert.ok(!outsiderSupport.reply.includes(order.id));
  await request("/products", 201, {
    method: "POST",
    token: adminToken,
    body: { ...body, name: "Demo storefront item" },
  });
  const rollbackItem = await request("/products", 201, {
    method: "POST",
    token: adminToken,
    body: { ...body, name: "Rollback verification item", stock: 2 },
  });
  const laterMissingId = "ffffffffffffffffffffffff";
  assert.ok(rollbackItem._id < laterMissingId);
  await request("/orders", 409, {
    ...checkout,
    idempotencyKey: randomUUID(),
    body: {
      items: [
        { productId: rollbackItem._id, quantity: 1 },
        { productId: laterMissingId, quantity: 1 },
      ],
    },
  });
  assert.equal((await request("/products/" + rollbackItem._id, 200)).stock, 2);
  await request("/products/internal/inventory/" + randomUUID(), 404, {
    method: "PUT",
    token: adminToken,
    body: {},
  });
  const recoveryId = randomUUID();
  const recoveryKey = randomUUID();
  const recoveryItems = JSON.stringify([
    { productId: rollbackItem._id, quantity: 1 },
  ]);
  const recoveryHash = createHash("sha256").update(recoveryItems).digest("hex");
  const sql = (statement) =>
    execFileSync(
      "docker",
      [
        "compose",
        "exec",
        "-T",
        "postgres",
        "psql",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        "appuser",
        "-d",
        "authdb",
        "-c",
        statement,
      ],
      { stdio: "pipe" },
    );
  sql(`INSERT INTO checkout_attempts (id, user_id, idempotency_key, request_hash, items, retry_after)
       VALUES ('${recoveryId}', '${order.user_id}', '${recoveryKey}', '${recoveryHash}', '${recoveryItems}', NOW() + INTERVAL '10 minutes')`);
  execFileSync(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "order-service",
      "node",
      "-e",
      `
    fetch(process.env.PRODUCT_SERVICE_URL + "/internal/inventory/" + process.argv[1], {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Inventory-Key": process.env.INVENTORY_SERVICE_KEY },
      body: JSON.stringify({ items: JSON.parse(process.argv[2]) }),
    }).then((response) => { if (!response.ok) process.exitCode = 1; }).catch(() => { process.exitCode = 1; });
  `,
      recoveryId,
      recoveryItems,
    ],
    { stdio: "pipe" },
  );
  assert.equal((await request("/products/" + rollbackItem._id, 200)).stock, 1);
  sql(
    `UPDATE checkout_attempts SET retry_after = NOW() WHERE id = '${recoveryId}'`,
  );
  let recovered;
  for (let attempt = 0; attempt < 10 && !recovered; attempt++) {
    const currentOrders = await request("/orders/" + order.user_id, 200, {
      token: customerToken,
    });
    recovered = currentOrders.find((entry) => entry.id === recoveryId);
    if (!recovered) await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  assert.ok(
    recovered,
    "worker recovers a checkout interrupted after the MongoDB commit",
  );
  assert.equal((await request("/products/" + rollbackItem._id, 200)).stock, 1);
  const orderDetails = "/orders/detail/" + recoveryId;
  await request(orderDetails, 404, { token: outsiderToken });
  await request("/orders/admin", 403, { token: customerToken });
  assert.ok(
    (await request("/orders/admin", 200, { token: adminToken })).some(
      (entry) => entry.id === recoveryId,
    ),
  );
  await request(orderDetails + "/status", 403, {
    method: "PATCH",
    token: customerToken,
    body: { status: "processing" },
  });
  const initial = await request(orderDetails, 200, { token: customerToken });
  assert.deepEqual(
    initial.history.map((event) => event.status),
    ["pending"],
  );

  // Concurrent cancellations of a tracked reservation should credit stock only once.
  const cancellations = await Promise.all(
    [1, 2].map(() =>
      request(orderDetails + "/cancel", 200, {
        method: "POST",
        token: customerToken,
      }),
    ),
  );
  assert.ok(cancellations.every((entry) => entry.status === "cancelled"));
  assert.deepEqual(
    cancellations[0].history.map((event) => event.status),
    ["pending", "cancelling", "cancelled"],
  );
  assert.equal((await request("/products/" + rollbackItem._id, 200)).stock, 2);

  const interrupted = await request("/orders", 201, {
    ...checkout,
    idempotencyKey: randomUUID(),
    body: { items: [{ productId: rollbackItem._id, quantity: 1 }] },
  });
  sql(`WITH changed AS (
         UPDATE orders SET status = 'cancelling', cancellation_retry_after = NOW() + INTERVAL '10 minutes'
         WHERE id = '${interrupted.id}' RETURNING id
       ) INSERT INTO order_status_events (order_id, status) SELECT id, 'cancelling' FROM changed`);
  execFileSync(
    "docker",
    [
      "compose",
      "exec",
      "-T",
      "order-service",
      "node",
      "-e",
      `
    fetch(process.env.PRODUCT_SERVICE_URL + "/internal/inventory/" + process.argv[1], {
      method: "DELETE", headers: { "X-Inventory-Key": process.env.INVENTORY_SERVICE_KEY },
    }).then((response) => { if (!response.ok) process.exitCode = 1; }).catch(() => { process.exitCode = 1; });
  `,
      interrupted.id,
    ],
    { stdio: "pipe" },
  );
  sql(
    `UPDATE orders SET cancellation_retry_after = NOW() WHERE id = '${interrupted.id}'`,
  );
  let resumed;
  for (
    let attempt = 0;
    attempt < 10 && resumed?.status !== "cancelled";
    attempt++
  ) {
    resumed = await request("/orders/detail/" + interrupted.id, 200, {
      token: customerToken,
    });
    if (resumed.status !== "cancelled")
      await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  assert.equal(resumed?.status, "cancelled");
  assert.equal((await request("/products/" + rollbackItem._id, 200)).stock, 2);

  await request(addressPath, 200, {
    method: "PUT",
    token: customerToken,
    body: { ...addressInput, line1: "456 Updated Street" },
  });
  await request(addressPath, 204, { method: "DELETE", token: customerToken });
  const replay = await request("/orders", 200, checkout);
  assert.equal(replay.id, order.id);
  assert.equal(replay.shipping_address.line1, addressInput.line1);

  const advancing = "/orders/detail/" + order.id;
  const detailsWithAddress = await request(advancing, 200, {
    token: customerToken,
  });
  assert.equal(detailsWithAddress.shipping_address.line1, addressInput.line1);
  await request(advancing, 404, { token: outsiderToken });
  await request(advancing + "/status", 409, {
    method: "PATCH",
    token: adminToken,
    body: { status: "shipped" },
  });
  for (const status of ["processing", "shipped", "delivered"]) {
    const result = await request(advancing + "/status", 200, {
      method: "PATCH",
      token: adminToken,
      body: { status },
    });
    assert.equal(result.status, status);
  }
  const delivered = await request(advancing, 200, { token: customerToken });
  assert.deepEqual(
    delivered.history.map((event) => event.status),
    ["pending", "processing", "shipped", "delivered"],
  );
  await request(advancing + "/cancel", 409, {
    method: "POST",
    token: customerToken,
  });
  await request("/products/" + rollbackItem._id, 204, {
    method: "DELETE",
    token: adminToken,
  });
  await request(productPath, 204, { method: "DELETE", token: adminToken });
  await request(productPath, 404);
  const savedOrder = await request("/orders/" + order.user_id, 200, {
    token: customerToken,
  });
  assert.ok(
    savedOrder.some(
      (entry) => entry.id === order.id && entry.items[0].name === product.name,
    ),
  );
  const session = await request("/auth/login", 200, {
    method: "POST",
    body: customer,
    captureCookie: true,
  });
  assert.match(session.cookie, /HttpOnly/i);
  const oldCookie = session.cookie.split(";")[0];
  await request("/auth/refresh", 403, {
    method: "POST",
    cookie: oldCookie,
    origin: "https://untrusted.example.test",
  });
  const refreshed = await request("/auth/refresh", 200, {
    method: "POST",
    cookie: oldCookie,
    captureCookie: true,
  });
  const newCookie = refreshed.cookie.split(";")[0];
  assert.notEqual(oldCookie, newCookie);
  await request("/auth/refresh", 401, { method: "POST", cookie: oldCookie });
  await request("/auth/logout", 204, { method: "POST", cookie: newCookie });
  await request("/auth/refresh", 401, { method: "POST", cookie: newCookie });
  const gemini = await request("/chat/message", [200, 503], {
    method: "POST",
    token: customerToken,
    body: { message: "Give me one tip for picking headphones." },
  });
  console.log(
    gemini.reply
      ? "Live Gemini response verified."
      : "General Gemini chat unavailable: " + gemini.error,
  );
  console.log(
    "Gateway, registration, admin catalog, checkout, order ownership, address isolation and snapshots, status transitions, cancellation recovery, private chat history, catalog support and session rotation passed.",
  );
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
