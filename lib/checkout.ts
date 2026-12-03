import type { PaymentOptionId, QuoteLimit, UnderwritingResult } from "@arca/contracts";

// The policy checkout (contracts 0.7.0): the firm picks a limit and a way to pay on its results, /checkout opens Stripe's page, and
// Stripe sends it back to /checkout/confirmation (paid) or /checkout (cancelled). Only opaque ids and the choice travel in the URL
// (CLAUDE.md §8); the same choice is kept in this tab, so the pages Stripe returns to find it whatever their URL carries.

export type CheckoutChoice = {
  scanId: string;
  assessmentId: string;
  limitAmount: number;
  paymentOption: PaymentOptionId;
};

const KEY = "arca.checkout";
/** Where an ended scan session goes: /quote, which says so. */
export const SESSION_EXPIRED_HREF = "/quote?expired=1";
/** The confirmation asks for the issued policy once a second, for about fifteen seconds. */
export const POLL_INTERVAL_MS = 1000;
export const POLL_ATTEMPTS = 15;
const PAYMENT_OPTIONS: readonly string[] = ["annual", "monthly"];

export function checkoutHref({ scanId, assessmentId, limitAmount, paymentOption }: CheckoutChoice): string {
  const params = new URLSearchParams({ scan: scanId, a: assessmentId, limit: String(limitAmount), pay: paymentOption });
  return `/checkout?${params.toString()}`;
}

/** The choice in a URL's parameters, or null when one is missing or malformed. The API still decides whether it is valid. */
export function choiceFromParams(params: URLSearchParams): CheckoutChoice | null {
  const scanId = params.get("scan");
  const assessmentId = params.get("a");
  const limitAmount = Number(params.get("limit"));
  const paymentOption = params.get("pay");
  if (!scanId || !assessmentId || !Number.isInteger(limitAmount) || limitAmount <= 0) return null;
  if (!paymentOption || !PAYMENT_OPTIONS.includes(paymentOption)) return null;
  return { scanId, assessmentId, limitAmount, paymentOption: paymentOption as PaymentOptionId };
}

export function rememberChoice(choice: CheckoutChoice): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // Storage blocked: the URL still carries the choice; only the return from Stripe loses it.
  }
}

export function recallChoice(): CheckoutChoice | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<CheckoutChoice> | null;
    if (!value || typeof value !== "object") return null;
    return choiceFromParams(new URLSearchParams({
      scan: String(value.scanId ?? ""), a: String(value.assessmentId ?? ""), limit: String(value.limitAmount ?? ""),
      pay: String(value.paymentOption ?? ""),
    }));
  } catch {
    return null;
  }
}

/** The quote's limits that can be bought: the ones the API priced with ways to pay. A quote from before config 1.3.0 has none. */
export function buyableLimits(outcome: UnderwritingResult["outcome"]): QuoteLimit[] {
  if (outcome.type !== "quote") return [];
  return outcome.quote.limits.filter(limit => (limit.paymentOptions?.length ?? 0) > 0);
}

/**
 * The choice checked against the stored result: the limit has to be one of the quote's, and the plan one the API priced for it.
 * Null when it is not, so a hand-edited URL never reaches the payment. The amounts are always read from the API, never computed.
 */
export function validChoice(result: UnderwritingResult, choice: CheckoutChoice) {
  const limit = buyableLimits(result.outcome).find(option => option.limit === choice.limitAmount);
  const plan = limit?.paymentOptions?.find(option => option.id === choice.paymentOption);
  return limit && plan ? { limit, plan } : null;
}
