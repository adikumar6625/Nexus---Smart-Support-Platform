const assert = require("node:assert/strict");
const test = require("node:test");
const { resolveOrderItems } = require("../services/order-service/src/checkout");

const productId = "abcdef123456abcdef123456";
const baseUrl = "http://catalog";
const item = { productId, quantity: 2 };

test("checkout uses catalog price and name in place of client values", async () => {
  const result = await resolveOrderItems([{ ...item, price: 0, name: "Fake" }], baseUrl, async (url) => {
    assert.equal(url, baseUrl + "/" + productId);
    return { ok: true, json: async () => ({ name: "Headphones", price: 49.95 }) };
  });
  assert.deepEqual(result, [{ ...item, name: "Headphones", price: 49.95 }]);
});

test("invalid or duplicate items are rejected before catalog requests", async () => {
  const unexpectedLookup = () => assert.fail("unexpected product lookup");
  for (const items of [[{ ...item, quantity: 0 }], [item, { ...item, productId: productId.toUpperCase() }], [{}]]) {
    await assert.rejects(resolveOrderItems(items, baseUrl, unexpectedLookup), { status: 400 });
  }
});

test("checkout handles a removed product or a catalog outage", async () => {
  await assert.rejects(resolveOrderItems([item], baseUrl, async () => ({ status: 404 })), { status: 409 });
  await assert.rejects(resolveOrderItems([item], baseUrl, async () => { throw new Error("offline"); }), { status: 503 });
});
