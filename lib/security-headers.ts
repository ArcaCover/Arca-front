// Security headers for every route, applied from next.config.ts. Next reads them at build time, so the origins below come
// from the env the build sees (the same NEXT_PUBLIC_* values that get inlined into the bundle).

type Env = Record<string, string | undefined>;

// Production default when NEXT_PUBLIC_API_URL is unset (CLAUDE.md, "Hosting backend").
const DEFAULT_API_URL = "https://api.arcacover.com";

/** The origin of a URL, or undefined for an empty or malformed value, so a missing variable never breaks the build. */
function originOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

/** Supabase Realtime opens a websocket on the project URL: https maps to wss, and a local http project to ws. */
function websocketOf(origin: string | undefined): string | undefined {
  return origin?.replace(/^http(s?):/, "ws$1:");
}

/**
 * The full allowlist, built from what the app really loads (grep the code for external origins before changing it):
 * Next's own inline scripts and styles, the self-hosted fonts and ocean video, the API, Supabase Auth, and Stripe
 * Embedded Checkout (Stripe's published CSP list for Stripe.js and Checkout). Calendly is only ever a link.
 */
export function contentSecurityPolicy(env: Env): string {
  const api = originOf(env.NEXT_PUBLIC_API_URL) ?? DEFAULT_API_URL;
  const supabase = originOf(env.NEXT_PUBLIC_SUPABASE_URL);
  const dev = env.NODE_ENV === "development";

  const directives: Record<string, (string | undefined)[]> = {
    "default-src": ["'self'"],
    // 'unsafe-inline' covers the inline scripts Next writes into every page (the RSC payload). The next step is a nonce
    // from proxy.ts with 'strict-dynamic'. Dev mode also needs 'unsafe-eval' for React's debugging tools.
    "script-src": [
      "'self'", "'unsafe-inline'", dev ? "'unsafe-eval'" : undefined,
      "https://js.stripe.com", "https://*.js.stripe.com", "https://checkout.stripe.com",
    ],
    // Inline style attributes are everywhere in the components (animations write transforms through style).
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://*.stripe.com"],
    "font-src": ["'self'", "data:"],
    "media-src": ["'self'"],
    "connect-src": [
      "'self'", api, supabase, websocketOf(supabase),
      "https://api.stripe.com", "https://checkout.stripe.com",
    ],
    // js.stripe.com, *.js.stripe.com, hooks.stripe.com (3D Secure) and checkout.stripe.com (Embedded Checkout).
    "frame-src": ["https://*.stripe.com"],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };

  return Object.entries(directives)
    .map(([name, sources]) => [name, ...sources.filter(Boolean)].join(" "))
    .join("; ");
}

export function securityHeaders(env: Env): { key: string; value: string }[] {
  return [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      // Payment stays open to Stripe: Stripe.js frames on js.stripe.com and Embedded Checkout on checkout.stripe.com.
      value: [
        "camera=()", "microphone=()", "geolocation=()", "usb=()", "serial=()", "hid=()", "bluetooth=()", "midi=()",
        "accelerometer=()", "gyroscope=()", "magnetometer=()", "display-capture=()", "browsing-topics=()",
        'payment=(self "https://js.stripe.com" "https://checkout.stripe.com")',
      ].join(", "),
    },
    // Enforced: only the clickjacking rule, which cannot break anything the app loads.
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    // The full policy is report-only for now: it reports violations in the browser console without blocking anything,
    // so a missed origin (a Stripe frame, a Vercel preview script) cannot take down checkout or a page. Enforce it once
    // previews and a real checkout run clean.
    { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy(env) },
  ];
}
