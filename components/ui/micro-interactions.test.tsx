// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ToastProvider, useToast } from "@/components/app/ui/Toast";
import { Checkbox } from "@/components/ui/Checkbox";
import { PopNumber } from "@/components/ui/PopNumber";
import { shake } from "@/lib/shake";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("PopNumber", () => {
  it("holds the figure once as text, so a live region reads only the final one", () => {
    const { container, rerender } = render(<p aria-live="polite"><PopNumber>$4,500</PopNumber></p>);
    expect(container.textContent).toBe("$4,500");
    rerender(<p aria-live="polite"><PopNumber>$4,900</PopNumber></p>);
    expect(container.textContent).toBe("$4,900");
  });

  it("remounts only the digits that changed", () => {
    const { container, rerender } = render(<PopNumber>$4,500</PopNumber>);
    const before = [...container.querySelectorAll(".pop-char")];
    rerender(<PopNumber>$4,900</PopNumber>);
    const after = [...container.querySelectorAll(".pop-char")];
    expect(after.map((node, index) => node === before[index])).toEqual([true, true, true, false, true, true]);
  });
});

describe("Checkbox", () => {
  it("is the browser's checkbox, with the tick drawn beside it", () => {
    const change = vi.fn();
    const { container, rerender } = render(<Checkbox checked={false} aria-label="Agree" onChange={change} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Agree" }));
    expect(change).toHaveBeenCalledOnce();
    expect(container.querySelector(".check-tick")?.hasAttribute("data-checked")).toBe(false);
    rerender(<Checkbox checked aria-label="Agree" onChange={change} />);
    expect(container.querySelector(".check-tick")?.hasAttribute("data-checked")).toBe(true);
  });
});

describe("shake", () => {
  it("plays on every call, and not at all with reduced motion", () => {
    const animate = vi.fn();
    const node = Object.assign(document.createElement("input"), { animate });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    shake(node);
    shake(node);
    expect(animate).toHaveBeenCalledTimes(2);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    shake(node);
    expect(animate).toHaveBeenCalledTimes(2);
  });
});

describe("Toast", () => {
  function Trigger() {
    const notify = useToast();
    return <button type="button" onClick={() => notify("Saved")}>Save</button>;
  }

  it("plays its exit and then goes, by itself after five seconds or when dismissed", () => {
    vi.useFakeTimers();
    const { container } = render(<ToastProvider><Trigger /></ToastProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    act(() => void vi.advanceTimersByTime(5000));
    expect(container.querySelector(".toast")?.hasAttribute("data-leaving")).toBe(true);
    act(() => void vi.advanceTimersByTime(180));
    expect(screen.queryByText("Saved")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    act(() => void vi.advanceTimersByTime(180));
    expect(screen.queryByText("Saved")).toBeNull();
  });
});
