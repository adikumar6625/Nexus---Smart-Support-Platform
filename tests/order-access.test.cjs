const assert = require("node:assert/strict");
const test = require("node:test");

const modelPath = require.resolve(
  "../services/order-service/src/models/order.model",
);
let queriedUser;
require.cache[modelPath] = {
  exports: {
    findOrderByKey: () => assert.fail("unexpected key lookup"),

    findOrdersByUser: async (userId) => {
      queriedUser = userId;
      return [{ id: "order-1" }];
    },
  },
};

require.cache[require.resolve("../services/order-service/src/reserved-order")] =
  {
    exports: {
      placeReservedOrder: () => assert.fail("unexpected order creation"),
    },
  };

const {
  listOrders,
} = require("../services/order-service/src/controllers/order.controller");

test("order history uses only the authenticated user's identity", async () => {
  const res = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  await listOrders({ headers: {}, params: { userId: "customer" } }, res);
  assert.equal(res.statusCode, 401);
  await listOrders(
    { headers: { "x-user-id": "customer" }, params: { userId: "another" } },
    res,
  );
  assert.equal(res.statusCode, 403);
  assert.equal(queriedUser, undefined);

  res.statusCode = 200;
  await listOrders(
    { headers: { "x-user-id": "customer" }, params: { userId: "customer" } },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(queriedUser, "customer");
  assert.deepEqual(res.body, [{ id: "order-1" }]);
});
