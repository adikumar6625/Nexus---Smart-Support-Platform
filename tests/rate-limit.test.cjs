const assert = require("node:assert/strict");
const test = require("node:test");
const rateLimit = require("../api-gateway/middleware/rate-limit");

test("rate limits independent callers and resets counts after the window", () => {
  let now = 0;
  const limit = rateLimit({ maximum: 1, windowMs: 1000, now: () => now });
  const res = {
    setHeader(name, value) {
      assert.equal(name, "Retry-After");
      assert.equal(value, 1);
    },
    status(code) {
      assert.equal(code, 429);
      return this;
    },
    json(body) {
      return body;
    },
  };
  const caller = { ip: "127.0.0.1", user: { sub: "one" } };
  assert.equal(
    limit(caller, res, () => "allowed"),
    "allowed",
  );
  assert.match(
    limit(caller, res, () => assert.fail("request should be blocked")).error,
    /Too many/,
  );
  assert.equal(
    limit({ ...caller, user: { sub: "two" } }, res, () => "allowed"),
    "allowed",
  );
  now = 1000;
  assert.equal(
    limit(caller, res, () => "allowed"),
    "allowed",
  );
});
