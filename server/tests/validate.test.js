import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { setPasswordSchema } from "../src/utils/validators.js";
import { validate } from "../src/middleware/validate.js";

function createMockReqRes({ body = {}, query = {}, params = {} } = {}) {
  const req = { body, query, params };
  let statusCode = 200;
  let jsonResponse = null;

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      jsonResponse = data;
      return this;
    },
    getStatusCode: () => statusCode,
    getJsonResponse: () => jsonResponse,
  };

  return { req, res };
}

describe("validate middleware error formatting", () => {
  test("returns meaningful validation message instead of generic 'Validation Error'", async () => {
    const { req, res } = createMockReqRes({
      body: {
        email: "user@example.com",
        password: "short",
      },
    });
    let nextCalled = false;

    await validate(setPasswordSchema)(req, res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.getStatusCode(), 400);
    const json = res.getJsonResponse();
    assert.strictEqual(json.status, 0);
    assert.strictEqual(json.message, "Password must be at least 8 characters");
    assert.deepEqual(json.errors, [
      {
        path: "body.password",
        message: "Password must be at least 8 characters",
      },
    ]);
  });

  test("joins multiple validation messages cleanly", async () => {
    const { req, res } = createMockReqRes({
      body: {
        email: "not-an-email",
        password: "123",
      },
    });

    await validate(setPasswordSchema)(req, res, () => {});

    assert.strictEqual(res.getStatusCode(), 400);
    const json = res.getJsonResponse();
    assert.strictEqual(
      json.message,
      "Invalid email address. Password must be at least 8 characters"
    );
  });
});
