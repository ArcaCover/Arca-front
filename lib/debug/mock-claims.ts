import { DebugClaimsClock, type DebugAdvanceClaims } from "@arca/contracts/debug";

import { apiFailure, apiParse, apiSend } from "@/lib/api/client";

// The clock of the insurance claims the back holds in memory (DN-15 section 10): moving it runs their timer once, which is how
// reminders, targets and closing are tried without waiting. The route refuses a request without the debug header, and answers 404 on a
// back without claims. Only the debug panel reaches this module.

/** Moves the clock forward by whole hours, and says what it reads afterwards. A debug reset puts it back. */
export async function advanceClaimsClock(hours: number): Promise<string> {
  const response = await apiSend("/__debug/claims/advance", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Arca-Debug": "1" },
    body: JSON.stringify({ hours } satisfies DebugAdvanceClaims),
  });
  if (!response.ok) throw await apiFailure(response);
  return apiParse(DebugClaimsClock, await response.json().catch(() => null)).now;
}
