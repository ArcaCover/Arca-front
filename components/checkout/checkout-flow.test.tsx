// @vitest-environment jsdom
import type { AnchorHTMLAttributes } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Policy, PolicyCheckoutResponse, type UnderwritingResult } from "@arca/contracts";

import CheckoutPage from "@/app/checkout/page";
import ConfirmationPage from "@/app/checkout/confirmation/page";
import UnderwritingOutcome from "@/components/assessment/UnderwritingOutcome";
import { ApiError, getAssessmentResult, getPolicy, startPolicyCheckout } from "@/lib/api/client";
import { attachAnalysis, createClaim, getMe } from "@/lib/app/client";
import { loadDraft } from "@/lib/app/pre-checkout";
import { loadPendingClaim, saveAppSession } from "@/lib/app/session";
import { POLL_ATTEMPTS, rememberChoice } from "@/lib/checkout";
import { fixturePayableResult, fixturePolicy, fixtureUnderwritingResult } from "@/lib/test-fixtures/assessment";

const push = vi.fn();
const replace = vi.fn();
let search = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => search,
}));
vi.mock("next/link", () => ({ default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} /> }));
vi.mock("@/lib/api/client", async original => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  getAssessmentResult: vi.fn(),
  startPolicyCheckout: vi.fn(),
  getPolicy: vi.fn(),
}));
vi.mock("@/lib/app/client", () => ({ createClaim: vi.fn(), getMe: vi.fn(), attachAnalysis: vi.fn() }));

const assign = vi.fn();
const CHOICE = { scanId: "sc_demo", assessmentId: "as_demo", limitAmount: 1000000, paymentOption: "annual" as const };
const CHARGE_WORDS = /\bpaid\b|payment received|received your payment|thank you for your payment/i;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  sessionStorage.setItem("arca.scan.sc_demo", "token-1");
  search = new URLSearchParams({ scan: "sc_demo", a: "as_demo", limit: "1000000", pay: "annual" });
  vi.stubGlobal("location", { ...window.location, assign });
  vi.mocked(getAssessmentResult).mockResolvedValue(fixturePayableResult());
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const pending = PolicyCheckoutResponse.parse({
  policyId: fixturePolicy().policyId, status: "pending_payment", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1",
  policy: fixturePolicy({ status: "pending_payment", policyNumber: null, effectiveFrom: null, effectiveTo: null, issuedAt: null }),
});

describe("the quote's buy button", () => {
  const quote = (result: UnderwritingResult) => result.outcome;

  it("lets the firm pick a plan from the API's amounts and links to /checkout with the choice", async () => {
    render(<UnderwritingOutcome outcome={quote(fixturePayableResult())} buy={{ scanId: "sc_demo", assessmentId: "as_demo" }} />);
    expect(screen.getByText("$12,207 once a year · saves $500")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: /Monthly/ }));
    expect(screen.getByText("12 payments of $1,058 · first payment $1,069")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Get coverage/ }).getAttribute("href"))
      .toBe("/checkout?scan=sc_demo&a=as_demo&limit=1000000&pay=monthly");
  });

  it("is not there for a quote without ways to pay, nor without a place to buy it from", () => {
    render(<UnderwritingOutcome outcome={quote(fixtureUnderwritingResult())} buy={{ scanId: "sc_demo", assessmentId: "as_demo" }} />);
    expect(screen.queryByRole("link", { name: /Get coverage/ })).toBeNull();
    expect(screen.getByText("$12,707")).toBeTruthy();
    cleanup();
    render(<UnderwritingOutcome outcome={quote(fixturePayableResult())} />);
    expect(screen.queryByRole("link", { name: /Get coverage/ })).toBeNull();
  });
});

describe("/checkout", () => {
  const continueButton = () => screen.findByRole("button", { name: /Continue to secure payment/ });

  it("sends the choice and goes to Stripe's page, once however often it is clicked", async () => {
    vi.mocked(startPolicyCheckout).mockResolvedValue(pending);
    render(<CheckoutPage />);
    const button = await continueButton();
    expect(document.body.textContent).toContain("$1M per claim");
    await userEvent.dblClick(button);
    expect(startPolicyCheckout).toHaveBeenCalledTimes(1);
    expect(startPolicyCheckout).toHaveBeenCalledWith("as_demo", { limitAmount: 1000000, paymentOption: "annual" }, "token-1");
    expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_1");
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(document.querySelector("input[autocomplete^='cc-'], input[name*='card' i]")).toBeNull();
  });

  it("goes to the confirmation for a policy already issued", async () => {
    vi.mocked(startPolicyCheckout).mockRejectedValue(new ApiError("policy_exists", "Already issued."));
    render(<CheckoutPage />);
    await userEvent.click(await continueButton());
    expect(push).toHaveBeenCalledWith("/checkout/confirmation");
    expect(assign).not.toHaveBeenCalled();
  });

  it("refuses a limit that is not in the quote before calling the API", async () => {
    search = new URLSearchParams({ scan: "sc_demo", a: "as_demo", limit: "5000000", pay: "annual" });
    render(<CheckoutPage />);
    expect(await screen.findByText(/not part of your quote/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to your results" }).getAttribute("href"))
      .toBe("/assessment/results?scan=sc_demo&a=as_demo");
  });

  it("explains a refused choice and points back to the results", async () => {
    vi.mocked(startPolicyCheckout).mockRejectedValue(new ApiError("invalid_request", "Bad limit."));
    render(<CheckoutPage />);
    await userEvent.click(await continueButton());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/choose again/);
    expect(within(alert).getByRole("link", { name: "Back to your results" })).toBeTruthy();
  });

  it("sends an ended session to /quote", async () => {
    vi.mocked(startPolicyCheckout).mockRejectedValue(new ApiError("unauthorized", "No."));
    render(<CheckoutPage />);
    await userEvent.click(await continueButton());
    expect(replace).toHaveBeenCalledWith("/quote?expired=1");
  });

  it("keeps the choice after a network failure and tries again", async () => {
    vi.mocked(startPolicyCheckout).mockRejectedValueOnce(new ApiError("network", "Offline.")).mockResolvedValueOnce(pending);
    render(<CheckoutPage />);
    await userEvent.click(await continueButton());
    expect((await screen.findByRole("alert")).textContent).toMatch(/your choice is kept/);
    await userEvent.click(await continueButton());
    expect(startPolicyCheckout).toHaveBeenLastCalledWith("as_demo", { limitAmount: 1000000, paymentOption: "annual" }, "token-1");
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("starts the account first when the scan belongs to no organization yet, with what the scan knows", async () => {
    vi.mocked(startPolicyCheckout).mockRejectedValue(new ApiError("pre_checkout_required", "Claim first."));
    vi.mocked(createClaim).mockResolvedValue({ claimId: "cl_1", email: "jane@smithlaw.com", expiresAt: "2099-01-01T00:00:00.000Z",
      prefill: { firmName: "Smith Law LLP", addressStreet: null, city: "Miami", state: "FL", phone: null, attorneyCount: 5,
        attorneyCountSource: "assessment" } });
    render(<CheckoutPage />);
    await userEvent.click(await continueButton());
    expect(push).toHaveBeenCalledWith("/app/signup?claim=cl_1");
    expect(loadPendingClaim()).toMatchObject({ claimId: "cl_1", purpose: "policy" });
    expect(loadDraft("cl_1")).toMatchObject({ draft: { legalName: "Smith Law LLP", city: "Miami", attorneyCount: "5" }, attorneysLocked: true });
  });

  it("never leaves for Stripe in the demo: it goes straight to the confirmation, whatever checkoutUrl says", async () => {
    vi.stubEnv("NEXT_PUBLIC_ARCA_MODE", "demo");
    vi.mocked(startPolicyCheckout).mockResolvedValue(pending);
    try {
      render(<CheckoutPage />);
      await userEvent.click(await continueButton());
      expect(push).toHaveBeenCalledWith("/checkout/confirmation");
      expect(assign).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  describe("signed in with an organization", () => {
    const CLAIM = { claimId: "cl_1", email: "jane@smithlaw.com", expiresAt: "2099-01-01T00:00:00.000Z" };
    const ORG = { id: "org_1", name: "Smith Law", domain: "smithlaw.com", billingStatus: "active", role: "owner",
      deletionPending: false, paidAccess: true } as const;
    function signedIn(email = "jane@smithlaw.com", org: Partial<typeof ORG> | Record<string, unknown> = {}) {
      saveAppSession({ token: "app-token", email, expiresAt: "2099-01-01T00:00:00.000Z" });
      vi.mocked(getMe).mockResolvedValue({ user: { id: "u_1", email }, organizations: [{ ...ORG, ...org }], platformAdmin: false } as never);
      vi.mocked(createClaim).mockResolvedValue(CLAIM);
      vi.mocked(attachAnalysis).mockResolvedValue({} as never);
    }

    it("adds the assessment to the organization it already has and opens the payment, with no sign-up", async () => {
      signedIn();
      vi.mocked(startPolicyCheckout).mockRejectedValueOnce(new ApiError("pre_checkout_required", "Claim first.")).mockResolvedValueOnce(pending);
      render(<CheckoutPage />);
      await userEvent.click(await continueButton());
      expect(attachAnalysis).toHaveBeenCalledWith("org_1", "cl_1");
      expect(startPolicyCheckout).toHaveBeenCalledTimes(2);
      expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_1");
      expect(push).not.toHaveBeenCalled();
      expect(loadPendingClaim()).toBeNull();
    });

    it("sends someone signed in with another email, or a role that can't add analyses, through the pre-checkout", async () => {
      vi.mocked(startPolicyCheckout).mockRejectedValue(new ApiError("pre_checkout_required", "Claim first."));
      signedIn("someone@else.com");
      render(<CheckoutPage />);
      await userEvent.click(await continueButton());
      expect(push).toHaveBeenCalledWith("/app/signup?claim=cl_1");
      cleanup();
      push.mockClear();
      signedIn("jane@smithlaw.com", { role: "viewer" });
      render(<CheckoutPage />);
      await userEvent.click(await continueButton());
      expect(push).toHaveBeenCalledWith("/app/signup?claim=cl_1");
      expect(attachAnalysis).not.toHaveBeenCalled();
    });

    it("points to Billing when the organization's plan is not active, and creates no new organization", async () => {
      signedIn();
      vi.mocked(startPolicyCheckout).mockRejectedValue(new ApiError("pre_checkout_required", "Claim first."));
      vi.mocked(attachAnalysis).mockRejectedValue(new ApiError("payment_required", "No subscription."));
      render(<CheckoutPage />);
      await userEvent.click(await continueButton());
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toMatch(/plan is not active/);
      expect(within(alert).getByRole("link", { name: "Go to Billing" }).getAttribute("href")).toBe("/app/billing");
      expect(push).not.toHaveBeenCalled();
    });

    it("does not loop when the payment still asks for the pre-checkout after adding the assessment", async () => {
      signedIn();
      vi.mocked(startPolicyCheckout).mockRejectedValue(new ApiError("pre_checkout_required", "Claim first."));
      render(<CheckoutPage />);
      await userEvent.click(await continueButton());
      expect(await screen.findByRole("alert")).toBeTruthy();
      expect(startPolicyCheckout).toHaveBeenCalledTimes(2);
      expect(push).not.toHaveBeenCalled();
    });
  });

  it("reads the choice kept in the tab when Stripe's cancel comes back without it, and shows no error", async () => {
    search = new URLSearchParams();
    rememberChoice(CHOICE);
    render(<CheckoutPage />);
    expect(await continueButton()).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("/checkout/confirmation", () => {
  beforeEach(() => rememberChoice(CHOICE));

  it("shows the issued policy from the API and closes on the platform, with no charge wording", async () => {
    vi.mocked(getPolicy).mockResolvedValue(Policy.parse(fixturePolicy()));
    render(<ConfirmationPage />);
    expect(await screen.findByRole("heading", { name: "Your policy is issued." })).toBeTruthy();
    expect(screen.getByText("ARCA-FL-2026-000123")).toBeTruthy();
    expect(screen.getByText("Dec 3, 2026 – Dec 3, 2027")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Go to your coverage/ }).getAttribute("href")).toBe("/app/coverage");
    expect(document.body.textContent).not.toMatch(CHARGE_WORDS);
  });

  it("waits for the payment, then says it is processing instead of failing", async () => {
    vi.useFakeTimers();
    vi.mocked(getPolicy).mockResolvedValue(pending.policy);
    render(<ConfirmationPage />);
    expect(screen.getByRole("heading", { name: "Confirming your payment…" })).toBeTruthy();
    for (let second = 0; second < POLL_ATTEMPTS; second += 1) await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(getPolicy).toHaveBeenCalledTimes(POLL_ATTEMPTS);
    expect(screen.getByRole("heading", { name: "We're processing your policy." })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("link", { name: "hello@arcacover.com" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(CHARGE_WORDS);
  });
});
