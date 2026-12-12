import assert from "node:assert/strict";
import test from "node:test";

import { HandshakeApiError, HandshakeClient } from "../src/index.js";

type FetchCall = {
  url: string;
  init?: RequestInit;
};

function mockFetch(payload: unknown, status = 200) {
  const calls: FetchCall[] = [];
  const fetchMock = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), init });
    return new Response(typeof payload === "string" ? payload : JSON.stringify(payload), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return { fetchMock: fetchMock as typeof fetch, calls };
}

test("health calls the public health endpoint without an API key", async () => {
  const payload = { status: "ok", service: "handshake", version: "0.1.0", timestamp: "now" };
  const { fetchMock, calls } = mockFetch(payload);
  const client = new HandshakeClient({ baseUrl: "https://api.example.test/", apiKey: "hs_live_test", fetch: fetchMock });

  const result = await client.health();

  assert.deepEqual(result, payload);
  assert.equal(calls[0]?.url, "https://api.example.test/api/health");
  const headers = calls[0]?.init?.headers as Headers;
  assert.equal(headers.get("x-api-key"), null);
  assert.equal(headers.get("accept"), "application/json");
  assert.equal(calls[0]?.init?.redirect, undefined);
});

test("signal encodes the mint path segment and forwards the API key", async () => {
  const mint = "1".repeat(32);
  const { fetchMock, calls } = mockFetch({ mint, status: "verified" });
  const client = new HandshakeClient({ baseUrl: "https://api.example.test", apiKey: "hs_live_test", fetch: fetchMock });

  await client.signal(mint);

  const url = new URL(calls[0]!.url);
  assert.equal(url.pathname, `/api/signal/${mint}`);
  const headers = calls[0]?.init?.headers as Headers;
  assert.equal(headers.get("x-api-key"), "hs_live_test");
  assert.equal(calls[0]?.init?.redirect, "error");
});

test("api keys require an https baseUrl", () => {
  assert.throws(
    () => new HandshakeClient({ baseUrl: "http://api.example.test", apiKey: "hs_live_test" }),
    /apiKey requires an https baseUrl/,
  );
  assert.doesNotThrow(() => new HandshakeClient({ baseUrl: "http://127.0.0.1:3000" }));
});

test("baseUrl rejects query and fragment components", () => {
  assert.throws(
    () => new HandshakeClient({ baseUrl: "https://api.example.test/prefix?tenant=one" }),
    /baseUrl must not include a query or fragment/,
  );
  assert.throws(
    () => new HandshakeClient({ baseUrl: "https://api.example.test/prefix#tenant" }),
    /baseUrl must not include a query or fragment/,
  );
  assert.throws(
    () => new HandshakeClient({ baseUrl: "https://api.example.test/prefix?" }),
    /baseUrl must not include a query or fragment/,
  );
  assert.throws(
    () => new HandshakeClient({ baseUrl: "https://api.example.test/prefix#" }),
    /baseUrl must not include a query or fragment/,
  );
});

test("signal rejects malformed mints before path normalization", async () => {
  const { fetchMock, calls } = mockFetch({ status: "verified" });
  const client = new HandshakeClient({ baseUrl: "https://api.example.test", fetch: fetchMock });

  for (const mint of ["", ".", "..", "mint/with spaces", "short"]) {
    await assert.rejects(client.signal(mint), /32-44 base58 characters/);
  }
  assert.equal(calls.length, 0);
});

test("signal returns documented 503 error cards", async () => {
  const mint = "1".repeat(32);
  const payload = {
    mint,
    status: "error",
    score: null,
    confidence: null,
    reasons: ["coingecko unavailable"],
    checks: [],
    token: [],
    market: [],
    onchain: [],
    checkedAt: "now",
    freshness: "unavailable",
    sources: ["coingecko", "helius"],
    attribution: {},
    errors: [{ source: "coingecko", code: "request_failed", message: "upstream unavailable" }],
  };
  const { fetchMock } = mockFetch(payload, 503);
  const client = new HandshakeClient({ baseUrl: "https://api.example.test", fetch: fetchMock });

  const result = await client.signal(mint);

  assert.deepEqual(result, payload);
});

test("signal still rejects malformed 503 responses", async () => {
  for (const payload of [
    "upstream unavailable",
    {
      mint: "1".repeat(32),
      status: "error",
      score: null,
      confidence: null,
      reasons: [],
      checks: [null],
      token: [],
      market: [],
      onchain: [],
      checkedAt: "now",
      freshness: "unavailable",
      sources: [],
      attribution: {},
      errors: [42],
    },
  ]) {
    const { fetchMock } = mockFetch(payload, 503);
    const client = new HandshakeClient({ baseUrl: "https://api.example.test", fetch: fetchMock });

    await assert.rejects(client.signal("1".repeat(32)), (error: unknown) => {
      assert.ok(error instanceof HandshakeApiError);
      assert.equal(error.status, 503);
      return true;
    });
  }
});

test("baseUrl path prefixes are preserved", async () => {
  const { fetchMock, calls } = mockFetch({ status: "ok", service: "handshake", version: "0", timestamp: "now" });
  const client = new HandshakeClient({ baseUrl: "https://api.example.test/prefix/", fetch: fetchMock });

  await client.health();

  assert.equal(calls[0]?.url, "https://api.example.test/prefix/api/health");
});

test("fetch is invoked without the client as its receiver", async () => {
  let receiver: unknown = "not-called";
  function fetchMock(this: unknown): Promise<Response> {
    receiver = this;
    return Promise.resolve(new Response(JSON.stringify({ status: "ok", service: "handshake", version: "0", timestamp: "now" })));
  }
  const client = new HandshakeClient({ baseUrl: "https://api.example.test", fetch: fetchMock as typeof fetch });

  await client.health();

  assert.equal(receiver, undefined);
});

test("HTTP errors expose status, code, detail, and body", async () => {
  const errorBody = { error: { code: "invalid_mint", message: "mint must be canonical" } };
  const { fetchMock } = mockFetch(errorBody, 400);
  const client = new HandshakeClient({ baseUrl: "https://api.example.test", fetch: fetchMock });

  const error = await client.signal("1".repeat(32)).catch((caught: unknown) => caught);

  assert.ok(error instanceof HandshakeApiError);
  assert.equal(error.status, 400);
  assert.equal(error.code, "invalid_mint");
  assert.equal(error.detail, "mint must be canonical");
  assert.deepEqual(error.body, errorBody);
});

test("non-JSON HTTP errors expose the response text", async () => {
  const { fetchMock } = mockFetch("upstream unavailable", 503);
  const client = new HandshakeClient({ baseUrl: "https://api.example.test", fetch: fetchMock });

  await assert.rejects(client.health(), (error: unknown) => {
    assert.ok(error instanceof HandshakeApiError);
    assert.equal(error.status, 503);
    assert.equal(error.detail, "upstream unavailable");
    return true;
  });
});
