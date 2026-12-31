"use client";

import { useEffect } from "react";

// Something written that is neither saved nor sent. While there is any, the person is asked before a reload, a link of the app, another
// organization or Sign out throws it away. The browser's Back is not covered: Next's router has no way to stop it.

const LEAVE = "Leave this page? What you wrote here has not been saved or sent, and it will be lost.";

/** The texts on screen that would be lost. */
const texts = new Set<{ stays: boolean }>();

/** False when the person would rather stay. For what leaves the page without being a link. */
export const mayLeave = () => texts.size === 0 || window.confirm(LEAVE);

const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();

function onClick(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
  // Another site unloads the page, and the browser asks by itself.
  if (link.origin !== window.location.origin) return;
  const here = link.pathname === window.location.pathname && link.search === window.location.search;
  if (here && [...texts].every(text => text.stays)) return;
  if (mayLeave()) return;
  event.preventDefault();
  event.stopPropagation();
}

/** `stays` says that a link to the page's own address, such as a notice about the claim on screen, leaves the text where it is. */
export function useUnsaved(dirty: boolean, stays = false) {
  useEffect(() => {
    if (!dirty) return;
    const text = { stays };
    texts.add(text);
    window.addEventListener("beforeunload", onUnload);
    // On its way down from the window, before the link or anything else hears of it.
    window.addEventListener("click", onClick, true);
    return () => {
      texts.delete(text);
      if (texts.size > 0) return;
      window.removeEventListener("beforeunload", onUnload);
      window.removeEventListener("click", onClick, true);
    };
  }, [dirty, stays]);
}
