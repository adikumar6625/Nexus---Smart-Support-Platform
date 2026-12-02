const assert = require("node:assert/strict");
const test = require("node:test");
const {
  normalizeOrderItems,
} = require("../services/order-service/src/checkout");

const productId = "abcdef123456abcdef123456";
const item = { productId, quantity: 2 };

test("checkout canonicalizes IDs and strips client-supplied prices", () => {
  const result = normalizeOrderItems([
    { ...item, productId: productId.toUpperCase(), price: 0 },
  ]);
  assert.deepEqual(result, [item]);
});

test("checkout rejects invalid and duplicate products", () => {
  for (const items of [
    [{ ...item, quantity: 0 }],
    [item, { ...item, productId: productId.toUpperCase() }],
    [{}],
    [],
  ]) {
    assert.throws(() => normalizeOrderItems(items), { status: 400 });
  }
});

test("equivalent carts normalize to the same stable ordering", () => {
  const second = { productId: "000000000000000000000001", quantity: 1 };
  assert.deepEqual(
    normalizeOrderItems([item, second]),
    normalizeOrderItems([second, item]),
  );
});
