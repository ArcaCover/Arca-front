import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, securityHeaders } from "./security-headers";

function directive(policy: string, name: string): string[] {
  const found = policy.split("; ").find(part => part.startsWith(`${name} `));
  return found ? found.split(" ").slice(1) : [];
}

describe("securityHeaders", () => {
  it("enforces only frame-ancestors and sends the full policy as report-only", () => {
    const headers = Object.fromEntries(securityHeaders({}).map(({ key, value }) => [key, value]));
    expect(headers["Content-Security-Policy"]).toBe("frame-ancestors 'none'");
    expect(headers["Content-Security-Policy-Report-Only"]).toContain("default-src 'self'");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Permissions-Policy"]).toContain('payment=(self "https://js.stripe.com" "https://checkout.stripe.com")');
  });
});

describe("contentSecurityPolicy", () => {
  it("falls back to the production API when NEXT_PUBLIC_API_URL is unset", () => {
    expect(directive(contentSecurityPolicy({}), "connect-src")).toContain("https://api.arcacover.com");
  });

  it("allows the configured API and Supabase origins, with the Supabase websocket", () => {
    const policy = contentSecurityPolicy({
      NEXT_PUBLIC_API_URL: "http://localhost:8080/",
      NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
    });
    const connect = directive(policy, "connect-src");
    expect(connect).toEqual(expect.arrayContaining(["http://localhost:8080", "https://abc.supabase.co", "wss://abc.supabase.co"]));
    expect(connect).not.toContain("https://api.arcacover.com");
  });

  it("maps a local http Supabase to ws and skips a malformed one", () => {
    expect(directive(contentSecurityPolicy({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321" }), "connect-src"))
      .toContain("ws://127.0.0.1:54321");
    expect(contentSecurityPolicy({ NEXT_PUBLIC_SUPABASE_URL: "not a url" })).not.toContain("not a url");
  });

  it("allows 'unsafe-eval' only in development", () => {
    expect(directive(contentSecurityPolicy({ NODE_ENV: "production" }), "script-src")).not.toContain("'unsafe-eval'");
    expect(directive(contentSecurityPolicy({ NODE_ENV: "development" }), "script-src")).toContain("'unsafe-eval'");
  });
});
