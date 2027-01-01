import assert from "node:assert/strict";
import { test } from "node:test";
import { Octokit } from "@octokit/rest";
import { isOutage, ServiceError } from "./outage.js";

const quiet = { debug() {}, info() {}, warn() {}, error() {} };

/** The error Octokit really throws when GitHub sends this response (or none). */
async function githubError(status: number, message: string, headers: Record<string, string> = {}): Promise<unknown> {
  const fetch = async () => {
    if (status === 0) throw new TypeError("fetch failed");
    return new Response(JSON.stringify({ message }), { status, headers: { "content-type": "application/json", ...headers } });
  };
  const octokit = new Octokit({ request: { fetch }, log: quiet });
  return octokit.repos.get({ owner: "me", repo: "repo" }).then(() => assert.fail("expected an error"), (err) => err);
}

test("GitHub's rate limits, errors and dropped connections are outages", async () => {
  assert.ok(isOutage(await githubError(403, "You have exceeded a secondary rate limit.")));
  assert.ok(isOutage(await githubError(403, "Forbidden", { "x-ratelimit-remaining": "0" })));
  assert.ok(isOutage(await githubError(403, "Forbidden", { "retry-after": "60" })));
  assert.ok(isOutage(await githubError(429, "Too many requests")));
  assert.ok(isOutage(await githubError(502, "Bad gateway")));
  assert.ok(isOutage(await githubError(0, "")));
});

test("a refusal that would come back every day isn't an outage", async () => {
  assert.ok(!isOutage(await githubError(403, "Resource not accessible by personal access token", { "x-ratelimit-remaining": "4990" })));
  assert.ok(!isOutage(await githubError(404, "Not Found")));
  assert.ok(!isOutage(new ServiceError("Gemini API error: 400 bad request", 400)));
  assert.ok(!isOutage(new Error("patch rejected: it doesn't parse")));
  assert.ok(!isOutage(new TypeError("x is not a function")));
});
