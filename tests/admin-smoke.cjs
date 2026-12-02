const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");

const base = process.env.NEXUS_GATEWAY_URL || "http://localhost:3000";

async function request(
  path,
  status,
  { method = "GET", token, body, cookie } = {},
) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const data = await response.json();
  assert.equal(
    response.status,
    status,
    method + " " + path + ": " + (data.error ?? ""),
  );
  return { data, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}

async function run() {
  const tag = randomUUID();
  const admin = {
    email: "nexus-admin-" + tag + "@example.test",
    password: randomUUID(),
  };
  const target = {
    email: "nexus-target-" + tag + "@example.test",
    password: randomUUID(),
  };
  for (const body of [admin, target])
    await request("/auth/signup", 201, { method: "POST", body });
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
  const adminToken = (await login(admin)).data.token;
  const targetSession = await login(target);
  const targetToken = targetSession.data.token;
  const auth = { token: adminToken };
  const usersPath = "/auth/admin/users";
  const analyticsPaths = [
    "/orders/admin/analytics",
    "/products/admin/analytics",
  ];
  for (const endpoint of [usersPath, ...analyticsPaths]) {
    await request(endpoint, 401);
    await request(endpoint, 403, { token: targetToken });
  }

  const { data: accounts } = await request(usersPath + "?q=" + tag, 200, auth);
  assert.equal(accounts.total, 2);
  assert.ok(accounts.registered >= 2);
  assert.ok(
    accounts.users.every((user) => !Object.hasOwn(user, "password_hash")),
  );
  const adminId = accounts.users.find((user) => user.email === admin.email).id;
  const targetId = accounts.users.find(
    (user) => user.email === target.email,
  ).id;
  const rolePath = (id) => usersPath + "/" + id + "/role";
  await request(rolePath(adminId), 409, {
    ...auth,
    method: "PATCH",
    body: { role: "customer" },
  });
  await request(rolePath(targetId), 400, {
    ...auth,
    method: "PATCH",
    body: { role: "owner" },
  });
  const promoted = await request(rolePath(targetId), 200, {
    ...auth,
    method: "PATCH",
    body: { role: "admin" },
  });
  assert.equal(promoted.data.role, "admin");
  await request("/auth/refresh", 401, {
    method: "POST",
    cookie: targetSession.cookie,
  });
  const newTargetToken = (await login(target)).data.token;
  await request(usersPath + "?q=" + tag, 200, { token: newTargetToken });
  await request(rolePath(targetId), 200, {
    ...auth,
    method: "PATCH",
    body: { role: "customer" },
  });
  await request(usersPath, 403, { token: newTargetToken });

  const productName = "Low stock test " + tag;
  const { data: product } = await request("/products", 201, {
    ...auth,
    method: "POST",
    body: { name: productName, price: 12.75, stock: 1 },
  });
  const { data: ordersBefore } = await request(analyticsPaths[0], 200, auth);
  const { data: productsBefore } = await request(analyticsPaths[1], 200, auth);
  assert.ok(productsBefore.lowStockCount >= 1);
  assert.ok(productsBefore.total >= productsBefore.lowStockCount);
  assert.ok(productsBefore.lowStock.every((entry) => entry.stock <= 5));
  const { data: order } = await request("/orders", 201, {
    token: targetToken,
    method: "POST",
    body: { items: [{ productId: product._id, quantity: 1 }] },
  });
  for (const status of ["processing", "shipped", "delivered"]) {
    await request("/orders/detail/" + order.id + "/status", 200, {
      ...auth,
      method: "PATCH",
      body: { status },
    });
  }
  const { data: ordersAfter } = await request(analyticsPaths[0], 200, auth);
  assert.equal(ordersAfter.total_orders, ordersBefore.total_orders + 1);
  assert.equal(
    Number(ordersAfter.delivered_value),
    Number(ordersBefore.delivered_value) + 12.75,
  );
  assert.equal(
    ordersAfter.statuses.delivered,
    (ordersBefore.statuses.delivered ?? 0) + 1,
  );
  assert.equal(ordersAfter.trend.length, 30);
  assert.equal(
    ordersAfter.trend.at(-1).count,
    ordersBefore.trend.at(-1).count + 1,
  );
  console.log(
    "Admin role changes, access controls, low stock, and delivered-order analytics passed.",
  );
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
