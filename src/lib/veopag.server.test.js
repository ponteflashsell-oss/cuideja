import { afterEach, expect, test } from "bun:test";
import { testarCredenciaisVeopag } from "./veopag.server";

const originalFetch = globalThis.fetch;
const originalId = process.env["VEOPAG_CLIENT_ID"];
const originalSecret = process.env["VEOPAG_CLIENT_SECRET"];
afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalId === undefined) delete process.env["VEOPAG_CLIENT_ID"];
  else process.env["VEOPAG_CLIENT_ID"] = originalId;
  if (originalSecret === undefined) delete process.env["VEOPAG_CLIENT_SECRET"];
  else process.env["VEOPAG_CLIENT_SECRET"] = originalSecret;
});

test("missing credentials leave Veopag pending without contacting the provider", async () => {
  delete process.env["VEOPAG_CLIENT_ID"];
  delete process.env["VEOPAG_CLIENT_SECRET"];
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("Must not call provider"); };
  expect((await testarCredenciaisVeopag()).ok).toBe(false);
  expect(calls).toBe(0);
});

test("API validation authenticates only and never creates a charge", async () => {
  process.env["VEOPAG_CLIENT_ID"] = "test-fixture-id";
  process.env["VEOPAG_CLIENT_SECRET"] = "test-fixture-secret";
  const requests = [];
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), method: init?.method });
    return Response.json({ token: "test-fixture-token" });
  };
  expect((await testarCredenciaisVeopag()).ok).toBe(true);
  expect(requests).toEqual([{ url: "https://api.veopagbr.com/api/auth/login", method: "POST" }]);
});