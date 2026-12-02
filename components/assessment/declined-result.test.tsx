// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import DeclinedResult, { MAX_STEPS } from "@/components/assessment/DeclinedResult";

afterEach(cleanup);

const declined = {
  message: "We can't offer coverage on these answers yet.",
  bookingUrl: "https://calendly.com/arcacover/discovery",
  reassessAfterDays: 90,
};
const steps = Array.from({ length: 5 }, (_, index) => ({
  id: `improve:Q${index}`, title: `Step ${index + 1}`, detail: `Next step: change ${index + 1}.`,
}));

describe("a declined result", () => {
  it("shows the message, at most three improvements and the booking link as its one action", () => {
    render(<DeclinedResult declined={declined} steps={steps} />);
    expect(screen.getByText(declined.message)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What would change the result." })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(MAX_STEPS);
    expect(screen.getByText("Step 1")).toBeTruthy();
    expect(screen.queryByText("Step 4")).toBeNull();
    const link = screen.getByRole("link", { name: /Talk to us/ });
    expect(link.getAttribute("href")).toBe(declined.bookingUrl);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("You can run a new assessment in 90 days.")).toBeTruthy();
  });

  it("prints no score, no points and no price", () => {
    const { container } = render(<DeclinedResult declined={declined} steps={steps} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.textContent).not.toMatch(/\$\d|points|\/ 100|score/i);
  });

  it("skips the improvements when the plan is empty", () => {
    render(<DeclinedResult declined={{ ...declined, reassessAfterDays: 1 }} steps={[]} />);
    expect(screen.queryByRole("heading", { name: "What would change the result." })).toBeNull();
    expect(screen.getByText("You can run a new assessment in 1 day.")).toBeTruthy();
  });
});
