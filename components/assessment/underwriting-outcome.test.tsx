// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import UnderwritingOutcome, { SCHEDULE_LINE } from "@/components/assessment/UnderwritingOutcome";
import { fixtureUnderwritingResult } from "@/lib/test-fixtures/assessment";

afterEach(cleanup);

describe("bank 4.0's outcome", () => {
  it("shows the premium of the default limit and switches only between the premiums the API priced", async () => {
    const { container } = render(<UnderwritingOutcome outcome={fixtureUnderwritingResult().outcome} />);
    expect(screen.getByText("$12,707")).toBeTruthy();
    // Read as a quote, not as an estimate (Prompt 15): the payload's `indicative` flag is not shown.
    expect(screen.getByRole("heading", { name: "Your quote is ready." })).toBeTruthy();
    expect(container.textContent).not.toMatch(/indicative|estimate|not an offer/i);
    expect(screen.getByRole("button", { name: "$1M" }).getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "$2M" }));
    expect(screen.getByText("$17,154")).toBeTruthy();
    expect(screen.queryByText("$12,707")).toBeNull();
  });

  it("lists the conditions of a bind with conditions", () => {
    const result = fixtureUnderwritingResult();
    if (result.outcome.type !== "quote") throw new Error("fixture is a quote");
    result.outcome.quote.conditions = [{ what: "Always, no exception", why: "Does a lawyer review all of it?", dueDays: 90, fromQuestion: "P3-1" }];
    render(<UnderwritingOutcome outcome={result.outcome} />);
    // Framed as what keeps the rate, not as an obligation; the condition's own words are the API's.
    expect(screen.getByRole("heading", { name: "To keep this rate" })).toBeTruthy();
    expect(screen.getByText("1 step within the first 90 days.")).toBeTruthy();
    expect(screen.queryByText(/Within the first/)).toBeNull();
    expect(screen.getByText("Always, no exception")).toBeTruthy();
  });

  it("gives a booking link and no number at all when an underwriter has to look", () => {
    const { container } = render(<UnderwritingOutcome outcome={{ type: "schedule", schedule: {
      message: "A member of our underwriting team will go through your answers with you.",
      bookingUrl: "https://calendly.com/arcacover/discovery", withWhom: "underwriter" } }} />);
    // Read as part of the process, not as a sign that something went wrong.
    expect(screen.getByRole("heading", { name: "An underwriter will finish this with you." })).toBeTruthy();
    expect(screen.getByText(SCHEDULE_LINE)).toBeTruthy();
    expect(screen.getByText("A member of our underwriting team will go through your answers with you.")).toBeTruthy();
    const link = screen.getByRole("link", { name: /Book a time/ });
    expect(link.getAttribute("href")).toBe("https://calendly.com/arcacover/discovery");
    expect(container.textContent).not.toMatch(/\$\d/);
  });

  it("names a senior underwriter when the API asks for one", () => {
    render(<UnderwritingOutcome outcome={{ type: "schedule", schedule: {
      message: "A senior underwriter will review your firm.", bookingUrl: "https://calendly.com/arcacover/discovery",
      withWhom: "senior underwriter" } }} />);
    expect(screen.getByRole("heading", { name: "A senior underwriter will finish this with you." })).toBeTruthy();
  });

  it("leaves a decline to its own screen", () => {
    const { container } = render(<UnderwritingOutcome outcome={{ type: "declined", declined: {
      message: "Not this time.", bookingUrl: "https://calendly.com/arcacover/discovery", reassessAfterDays: 90 } }} />);
    expect(container.textContent).toBe("");
  });
});
