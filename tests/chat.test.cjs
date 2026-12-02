const assert = require("node:assert/strict");
const test = require("node:test");
const Module = require("node:module");

let generated;
const originalLoad = Module._load;
Module._load = function (name, ...args) {
  if (name !== "@google/generative-ai") return originalLoad.call(this, name, ...args);
  return {
    GoogleGenerativeAI: class {
      getGenerativeModel() {
        return {
          generateContent: async (message) => {
            generated = message;
            return { response: { text: () => "Mocked shopping advice." } };
          },
        };
      }
    },
  };
};
const { sendMessage } = require("../services/ai-chat-service/src/controllers/chat.controller");
Module._load = originalLoad;

test("support keeps verified order lookup outside Gemini and handles provider outages", async (t) => {
  const userId = "12345678-1234-1234-1234-123456789abc";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.href, "http://orders/" + userId);
    assert.equal(options.headers["x-user-id"], userId);
    return { ok: true, json: async () => [{ id: "order-1", status: "pending" }] };
  });

  process.env.ORDER_SERVICE_URL = "http://orders";
  process.env.GEMINI_MODEL = "test-model";
  process.env.GEMINI_API_KEY = "mock-key";
  async function request(message, headers = { "x-user-id": userId }) {
    const res = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    return sendMessage({ headers, body: { message } }, res);
  }

  assert.equal((await request("Where is my order?", {})).statusCode, 401);
  assert.match((await request("Where is my order?")).body.reply, /order-1.*pending/);
  assert.equal(generated, undefined);
  assert.equal((await request("How do headphones work?")).body.reply, "Mocked shopping advice.");
  assert.equal(generated, "How do headphones work?");
  delete process.env.GEMINI_API_KEY;
  assert.equal((await request("How do headphones work?")).statusCode, 503);
});
