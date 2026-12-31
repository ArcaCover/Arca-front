// The search behind scripts/check-no-debug.mjs (DN-09 6.1 and 8.9), kept apart so it can be imported without running
// the check.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Strings that only debug code carries.
// These live only in debug-only modules (components/debug and what only it imports), so no production module's
// source holds them: they are searched everywhere, source maps included. After the strip's labels come the debug
// panel's role tools and the seeded demo users' domain (DN-11 §6.4), then what the live-debug strip says of the
// webapp it simulates (DN-10 §10), what the strip and the panel say of the webapp the back reports (DN-13 T19), and last the
// panel's clock of insurance claims (DN-15 §10).
const DEBUG_ONLY_MARKERS = [
  /arca-debug-sentinel-7f3c/, /\/__debug\//, /LIVE DEBUG/, /MODE MISMATCH/,
  /Show forbidden actions/, /Seed demo organization/, /demo\.arca\.example/,
  /simulated accounts & billing/,
  /ACCOUNTS MISMATCH/, /real accounts .{1,6} Stripe test/, /stripe listen --forward-to/,
  /Advance claims clock/,
];
// These are also in lib/debug/bridge.ts, which production pages import. Its body folds to `return` in a production
// build, but server source maps keep the module's original source, so in maps they would flag the bridge itself.
// They are searched in everything else, which is the code that ships. Header names may reach the bundle lowercased.
// After them come the storage key of the switch that shows forbidden controls again (DN-11 §6.4) and the line the
// live-debug screens show where someone signs up, signs in or pays (DN-10 §10), with the label of the note that carries
// it: that label is in components/app/SimulationNotice.tsx, a production module with its own literal guard.
const BRIDGE_MARKERS = [/__arcaDebug/, /X-Arca-Debug-Scenario/i, /arca\.debug\.showForbidden/, /Simulated in live-debug/,
  /About this simulation/];

export function findDebugLeaks(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name))
    .filter(file => {
      const markers = file.endsWith('.map') ? DEBUG_ONLY_MARKERS : [...DEBUG_ONLY_MARKERS, ...BRIDGE_MARKERS];
      // latin1 reads any file, text or binary, without throwing on invalid UTF-8.
      const content = readFileSync(file, 'latin1');
      return markers.some(marker => marker.test(content));
    });
}

// DN-13 §8.2: a server secret in the bundle, in any mode. The front only ever holds public values (the Supabase URL and its
// publishable key), so a Supabase secret key, a Stripe secret or restricted key, or a Stripe webhook secret in anything that
// ships means a server variable got inlined. Only a key is a leak, not its prefix: supabase-js names `sb_secret_` to refuse
// such a key in the browser. Real keys run to 24 characters or more after the prefix; 16 is the floor looked for. Source maps
// count too: they are served with the build.
const SECRET_KEY = /(?:sb_secret_|sk_live_|sk_test_|rk_live_|rk_test_|whsec_)[A-Za-z0-9_-]{16,}/;

export function findSecretLeaks(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name))
    .filter(file => SECRET_KEY.test(readFileSync(file, 'latin1')));
}
