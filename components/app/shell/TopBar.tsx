"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Menu, Plus, Search } from "lucide-react";

import { useActions } from "@/components/app/ActionsState";
import { useApp } from "@/components/app/AppContext";
import { useSample } from "@/components/app/SampleState";
import { Badge, buttonClass, formatDate } from "@/components/app/ui";
import { canOpen, navItems, useCan, useForbiddenShown } from "@/lib/app/access";
import { ALERT_SEVERITY } from "@/lib/app/mock/alerts";
import { SAMPLE_TEMPLATES } from "@/lib/app/mock/records";

/** The bar above every private page: navigation toggle, organization, search, new analysis and notifications. */
export default function TopBar({ organization, onMenu, top }: { organization: ReactNode; onMenu: () => void; top: string }) {
  // Every way to /quote follows analysis.create (DN-11 §6.2): a new analysis is saved to the organization.
  const canAnalyze = useCan("analysis.create");
  return (
    <div
      style={{ top }}
      className="sticky z-20 flex h-16 items-center gap-3 border-b border-marino/[0.08] bg-white px-4 sm:px-6 lg:px-10"
    >
      <button type="button" onClick={onMenu} aria-label="Open navigation" className="-ml-2 rounded-full p-2 transition-colors hover:bg-marino/[0.06] lg:hidden">
        <Menu aria-hidden className="h-5 w-5" />
      </button>
      <div className="min-w-0 shrink text-[15px]">{organization}</div>
      <div className="ml-auto flex items-center gap-2">
        <WorkspaceSearch />
        {canAnalyze && (
          <Link href="/quote" className={`${buttonClass.primary} max-sm:hidden`}>
            <Plus aria-hidden className="h-4 w-4" />
            New analysis
          </Link>
        )}
        <Notifications />
      </div>
    </div>
  );
}

type Result = { label: string; href: string; group: string };

/**
 * Searches the pages of the sidebar, the plan's actions and the sample items in the browser (spec 2026-10-29 §5), only
 * among what the role opens (DN-11 §6.1). Enter opens the first match.
 */
function WorkspaceSearch() {
  const router = useRouter();
  const { me, org } = useApp();
  const { items } = useActions();
  const { alerts } = useSample();
  const forbiddenShown = useForbiddenShown();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  const index = useMemo<Result[]>(() => {
    const { groups, footer } = navItems(org.role, { platformAdmin: me.platformAdmin, forbiddenShown });
    return [
      ...[...groups.flatMap(group => group.items), ...footer].map(item => ({ label: item.label, href: item.href, group: "Pages" })),
      ...(items ?? []).map(item => ({ label: item.title, href: "/app/action-plan", group: "Action plan" })),
      ...alerts.map(alert => ({ label: alert.title, href: "/app/monitoring", group: "Monitoring" })),
      ...SAMPLE_TEMPLATES.map(doc => ({ label: doc.name, href: "/app/documents", group: "Documents" })),
    ].filter(result => canOpen(org.role, result.href, forbiddenShown));
  }, [me.platformAdmin, org.role, forbiddenShown, items, alerts]);
  const term = query.trim().toLowerCase();
  const results = term ? index.filter(item => item.label.toLowerCase().includes(term)).slice(0, 8) : [];

  function go(href: string) {
    setQuery("");
    setFocused(false);
    router.push(href);
  }

  return (
    <div className="relative">
      <label className="flex h-9 items-center gap-2 rounded-full bg-marino/[0.04] px-3 text-sm transition-colors focus-within:bg-white focus-within:ring-2 focus-within:ring-cielo hover:bg-marino/[0.06]">
        <Search aria-hidden className="h-4 w-4 text-marino/65" />
        <span className="sr-only">Search the workspace</span>
        <input
          type="search"
          value={query}
          placeholder="Search"
          onChange={event => setQuery(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={event => {
            if (event.key === "Enter" && results[0]) go(results[0].href);
            if (event.key === "Escape") setQuery("");
          }}
          className="w-20 bg-transparent outline-none placeholder:text-marino/65 sm:w-48"
        />
      </label>
      {focused && term && (
        <div className="absolute right-0 top-full z-30 mt-2 w-80 rounded-2xl border border-marino/[0.08] bg-white p-2 shadow-lg shadow-marino/10">
          {results.length === 0 ? (
            <p className="px-3 py-2 text-sm text-marino/70">No matches for “{query.trim()}”.</p>
          ) : (
            <ul aria-label="Search results">
              {/* Two of the organization's own actions may share a title, so the position keeps the keys apart. */}
              {results.map((result, position) => (
                <li key={`${result.group}-${result.label}-${position}`}>
                  <button
                    type="button"
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => go(result.href)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-bruma"
                  >
                    <span className="truncate">{result.label}</span>
                    <span className="shrink-0 text-xs text-marino/65">{result.group}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** The bell: sample alerts, a read-all button and a link to Monitoring. Closes on Escape or a click outside. */
function Notifications() {
  const { alerts, unreadAlerts, dispatch } = useSample();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={unreadAlerts ? `Notifications, ${unreadAlerts} unread` : "Notifications"}
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="relative grid h-9 w-9 place-items-center rounded-full text-marino/75 transition-colors hover:bg-marino/[0.06] hover:text-marino aria-expanded:bg-marino/[0.06]"
      >
        <Bell aria-hidden className="h-4 w-4" />
        {unreadAlerts > 0 && (
          <span aria-hidden className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-marino px-1 text-[10px] font-semibold tabular-nums text-white ring-2 ring-white">
            {unreadAlerts}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border border-marino/[0.08] bg-white shadow-lg shadow-marino/10">
          <div className="flex items-center justify-between border-b border-marino/[0.08] px-5 py-4">
            <p className="font-heading font-medium">Notifications</p>
            <span className="text-xs text-marino/65">Sample data</span>
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {alerts.slice(0, 5).map(alert => (
              <li key={alert.id} className="border-b border-marino/[0.06] px-5 py-3 last:border-0">
                <div className="flex items-center gap-2">
                  {!alert.read && (
                    <>
                      <span aria-hidden className="h-2 w-2 rounded-full bg-cielo" />
                      <span className="sr-only">Unread</span>
                    </>
                  )}
                  <Badge tone={alert.severity === "high" ? "danger" : alert.severity === "medium" ? "warning" : "neutral"}>
                    {ALERT_SEVERITY[alert.severity]}
                  </Badge>
                  <span className="ml-auto text-xs tabular-nums text-marino/65">{formatDate(alert.at)}</span>
                </div>
                <p className="mt-1 text-sm">{alert.title}</p>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-marino/[0.08] px-5 py-3 text-sm">
            <button type="button" onClick={() => dispatch({ type: "alert.read_all" })} className="font-semibold text-marino/75 hover:text-marino">
              Mark all as read
            </button>
            <Link href="/app/monitoring" onClick={() => setOpen(false)} className="font-semibold underline-offset-4 hover:underline">
              View all
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
