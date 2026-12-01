// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import { Skeleton, SkeletonRegion, SkeletonText } from "./Skeleton";

afterEach(cleanup);

describe("the skeleton loading", () => {
  it("is one busy, named status that says what is loading, with its shapes hidden from screen readers", () => {
    render(
      <SkeletonRegion label="Loading members…">
        <Skeleton className="h-4 w-20" />
        <SkeletonText lines={3} />
      </SkeletonRegion>,
    );
    const region = screen.getByRole("status", { name: "Loading members…" });
    expect(region.getAttribute("aria-busy")).toBe("true");
    // Said as text too, so a live region that reads its content says the same words.
    expect(region.textContent).toBe("Loading members…");
    for (const block of region.querySelectorAll(".skeleton")) expect(block.closest("[aria-hidden]")).not.toBeNull();
  });

  it("draws the lines of a paragraph, the last one shorter", () => {
    const { container } = render(<SkeletonText lines={3} />);
    const lines = container.querySelectorAll(".skeleton");
    expect(lines).toHaveLength(3);
    expect(lines[2].className).toContain("w-2/3");
  });
});
