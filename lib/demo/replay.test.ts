// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import recording from "./recording.json";
import { createReplay, DEMO_SCAN_MS, freshen, type RecordedExchange, type Recording } from "./replay";

const seed: Recording["seed"] = {
  organization: { id: "org-1", name: "Demo Org" },
  users: [
    { email: "owner@demo.example", role: "owner" },
    { email: "ops@demo.example", role: "platform_admin" },
  ],
};

const exchange = (method: string, path: string, body: unknown, extra: Partial<RecordedExchange> = {}): RecordedExchange => ({
  method,
  path,
  auth: null,
  requestBody: null,
  status: 200,
  contentType: "application/json",
  body,
  encoding: "json",
  ...extra,
});

// A two-chapter story: the organization is unpaid, then the payment closes the chapter and it is paid.
const story: Recording = {
  seed,
  scanning: { scanId: "sc_recorded", status: "RUNNING", elapsed: 1 },
  entries: [
    exchange("GET", "/orgs/1/analyses", { error: "payment_required" }, { status: 402, auth: "Bearer t" }),
    exchange("GET", "/orgs/1/analyses", { error: "payment_required" }, { status: 402, auth: "Bearer t" }),
    exchange("POST", "/__debug/billing/pay", { paid: true }),
    exchange("GET", "/orgs/1/analyses", { analyses: [] }, { auth: "Bearer t" }),
    exchange("POST", "/__debug/auth/login", { token: "owner" }, { requestBody: JSON.stringify({ email: "owner@demo.example" }) }),
    exchange(
      "POST",
      "/__debug/auth/login",
      { token: "ops" },
      { requestBody: JSON.stringify({ email: "ops@demo.example", platformAdmin: true }) },
    ),
    exchange("POST", "/scan", { scanId: "sc_1" }, { status: 202 }),
  ],
};

const analyses = { headers: { Authorization: "Bearer t" } };

describe("the demo's replay", () => {
  let now = 1_000_000;
  const clock = () => now;

  beforeEach(() => sessionStorage.clear());
  afterEach(() => sessionStorage.clear());

  it("answers a read with the state of the chapter reached, however many times it is asked", async () => {
    const answer = createReplay(story, clock);
    for (let visit = 0; visit < 4; visit++) expect(answer("/orgs/1/analyses", analyses).status).toBe(402);
    expect(answer("/__debug/billing/pay", { method: "POST" }).status).toBe(200);
    const paid = answer("/orgs/1/analyses", analyses);
    expect(paid.status).toBe(200);
    expect(await paid.json()).toEqual({ analyses: [] });
  });

  it("signs in any email, as the owner or as the ARCA admin when asked", async () => {
    const answer = createReplay(story, clock);
    const login = (body: object) => answer("/__debug/auth/login", { method: "POST", body: JSON.stringify(body) });
    expect(await login({ email: "someone@else.com" }).json()).toEqual({ token: "owner" });
    expect(await login({ email: "someone@else.com", platformAdmin: true }).json()).toEqual({ token: "ops" });
  });

  it("pretends the scan runs for a while, then answers with the recording", async () => {
    const answer = createReplay(
      { ...story, entries: [...story.entries, exchange("GET", "/scan/sc_1", { status: "completed" })] },
      clock,
    );
    answer("/scan", { method: "POST" });
    now += 1000;
    expect(await answer("/scan/sc_1").json()).toEqual({ scanId: "sc_1", status: "RUNNING", elapsed: 1000 });
    now += DEMO_SCAN_MS;
    expect(await answer("/scan/sc_1").json()).toEqual({ status: "completed" });
  });

  it("refuses what the recording does not know, saying nothing is saved", async () => {
    const answer = createReplay(story, clock);
    const write = answer("/orgs/1/invitations", { method: "POST" });
    expect(write.status).toBe(400);
    expect((await write.json()).message).toMatch(/nothing is saved/);
    expect(answer("/nowhere").status).toBe(404);
  });

  it("lists no policies for the demo organization until the recording carries them", async () => {
    const answer = createReplay(story, clock);
    const read = answer("/orgs/org_1/policies");
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual([]);
  });

  it("pushes every expiry a day ahead, so recorded tokens never expire", () => {
    const later = Date.now() + 23 * 60 * 60 * 1000;
    const body = freshen({ token: "t", expiresAt: "2020-01-01T00:00:00.000Z", nested: [{ expiresAt: "2020-01-01" }] }) as {
      expiresAt: string;
      nested: { expiresAt: string }[];
    };
    expect(Date.parse(body.expiresAt)).toBeGreaterThan(later);
    expect(Date.parse(body.nested[0].expiresAt)).toBeGreaterThan(later);
  });

  it("is built from a recording that covers the funnel and every role", () => {
    const data = recording as unknown as Recording;
    const paths = new Set(data.entries.map(entry => `${entry.method} ${entry.path.replace(/\/(sc|as)_[0-9a-f]+/, "/:id")}`));
    for (const route of ["POST /scan", "POST /claims", "POST /orgs", "POST /__debug/billing/pay", "GET /me"]) {
      expect(paths.has(route), route).toBe(true);
    }
    expect(new Set(data.seed.users.map(user => user.role))).toEqual(
      new Set(["owner", "admin", "member", "viewer", "platform_admin"]),
    );
    // Every recorded answer is a success: a failure in the recording would show up as a broken page in the demo.
    // Two refusals belong to the story: the plan not paid yet, and the policy asked for before the firm has an account.
    const expected = (entry: RecordedExchange) => entry.status === 402 ||
      (entry.status === 409 && (entry.body as { error?: string }).error === "pre_checkout_required");
    expect(data.entries.filter(entry => entry.status >= 400 && !expected(entry))).toEqual([]);
    expect(paths.has("POST /assessment/:id/policy")).toBe(true);
    expect(data.entries.some(entry => /^\/assessment\/[^/]+\/policy$/.test(entry.path) && (entry.body as { status?: string }).status === "issued")).toBe(true);
  });
});

describe("the demo's recorded scenarios", () => {
  let now = 1_000_000;
  const clock = () => now;
  const allDown = { website: "error", bar: "error", avvo: "error", latency: "instant", http: { start: "none", poll: "none", report: "none" }, planner: "default" };
  const scenarios: Recording = {
    ...story,
    scenarios: {
      all_down: { label: "Every source down", kind: "preset", domain: "robust.arca.example", scenario: allDown, exchanges: [
        exchange("POST", "/scan", { scanId: "sc_down" }, { status: 202 }),
        exchange("GET", "/scan/sc_down", { scanId: "sc_down", status: "FAILED" }),
      ] },
      blocked: { label: "Website blocks us", kind: "firm", domain: "blocked.arca.example", scenario: null, exchanges: [
        exchange("POST", "/scan", { scanId: "sc_blocked" }, { status: 202 }),
        exchange("GET", "/scan/sc_blocked", { scanId: "sc_blocked", status: "PARTIAL" }),
        exchange("POST", "/scan/sc_blocked/assessment", { assessmentId: "as_b1" }, { auth: "Bearer blocked" }),
        exchange("PUT", "/assessment/as_b1/answers/G1", { answered: 1 }, { auth: "Bearer blocked" }),
        exchange("GET", "/assessment/as_b1/results", { score: 41 }, { auth: "Bearer blocked" }),
      ] },
    },
  };
  const start = (headers: Record<string, string>, domain = "firm.example") =>
    ({ method: "POST", headers, body: JSON.stringify({ email: "a@b.example", domain }) });

  beforeEach(() => sessionStorage.clear());

  it("serves the preset the scan's header asks for, whatever order its keys come in, and its result once the scan has run", async () => {
    const answer = createReplay(scenarios, clock);
    const header = JSON.stringify({ http: { report: "none", poll: "none", start: "none" }, planner: "default", latency: "instant", avvo: "error", bar: "error", website: "error" });
    expect(await answer("/scan", start({ "X-Arca-Debug-Scenario": header })).json()).toEqual({ scanId: "sc_down" });
    expect((await answer("/scan/sc_down").json()).status).toBe("RUNNING");
    now += DEMO_SCAN_MS;
    expect((await answer("/scan/sc_down").json()).status).toBe("FAILED");
  });

  it("serves the mock firm the website names, and the story for any other website", async () => {
    const answer = createReplay(scenarios, clock);
    expect(await answer("/scan", start({}, "https://www.Blocked.arca.example/")).json()).toEqual({ scanId: "sc_blocked" });
    expect(await answer("/scan", start({})).json()).toEqual({ scanId: "sc_1" });
  });

  it("walks a scenario's own assessment past /score, in chapters of its own that leave the story where it was", async () => {
    const answer = createReplay(scenarios, clock);
    const auth = { Authorization: "Bearer blocked" };
    await answer("/scan", start({}, "blocked.arca.example"));
    expect(await answer("/scan/sc_blocked/assessment", { method: "POST", headers: auth }).json()).toEqual({ assessmentId: "as_b1" });
    expect(await answer("/assessment/as_b1/answers/G1", { method: "PUT", headers: auth, body: "{}" }).json()).toEqual({ answered: 1 });
    // A reload after the answer reads the assessment as it then stood.
    expect(await answer("/assessment/as_b1", { headers: auth }).json()).toEqual({ answered: 1 });
    expect(await answer("/assessment/as_b1/results", { headers: auth }).json()).toEqual({ score: 41 });
    expect(sessionStorage.getItem("arca.demo.chapter")).toBeNull();
    // Scanning the scenario again starts its story over.
    await answer("/scan", start({}, "blocked.arca.example"));
    expect(sessionStorage.getItem("arca.demo.scenarioChapter.blocked")).toBe("0");
  });
});
