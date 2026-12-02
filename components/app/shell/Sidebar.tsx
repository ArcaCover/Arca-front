"use client";

import Link from "next/link";
import { LogOut, X } from "lucide-react";
import type { MeResponse, OrgView } from "@arca/contracts";

import { ArcaWordmark } from "@/components/brand/ArcaWordmark";
import { useActions } from "@/components/app/ActionsState";
import { useSample } from "@/components/app/SampleState";
import { Avatar } from "@/components/app/ui";
import { navItems, useForbiddenShown } from "@/lib/app/access";
import { ROLE_LABEL } from "@/lib/app/labels";
import { isCurrent, type NavItem } from "./nav";

const STATUS: Record<OrgView["billingStatus"], { label: string; tone: string }> = {
  active: { label: "Plan active", tone: "bg-cielo" },
  // Worded apart from Billing's own status line, which says "Pending payment" and "Past due".
  pending_payment: { label: "Awaiting payment", tone: "bg-oro" },
  past_due: { label: "Payment overdue", tone: "bg-oro" },
  canceled: { label: "Plan canceled", tone: "bg-marino/40" },
};

/**
 * The /app navigation. One element for every width (spec 2026-10-29 §7): fixed on the left from lg up, and a panel
 * that slides in below that. `top` leaves room for the debug strip when there is one. It lists what the role opens
 * (lib/app/access.ts).
 */
export default function Sidebar({
  me, org, pathname, open, onClose, onSignOut, top,
}: {
  me: MeResponse;
  org: OrgView;
  pathname: string;
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
  top: string;
}) {
  const { openCount } = useActions();
  const { unreadAlerts } = useSample();
  const forbiddenShown = useForbiddenShown();
  const { groups, footer } = navItems(org.role, { platformAdmin: me.platformAdmin, forbiddenShown });
  // The plan's count is real, the alerts' a sample, and the pill says which.
  const counters = {
    actions: { count: openCount ?? 0, label: "open actions" },
    alerts: { count: unreadAlerts, label: "sample items" },
  };
  const status = STATUS[org.billingStatus];

  const link = (item: NavItem) => {
    const current = isCurrent(item.href, pathname);
    const counter = item.counter ? counters[item.counter] : null;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onClose}
          aria-current={current ? "page" : undefined}
          className="group flex h-9 items-center gap-3 rounded-full px-3 text-sm text-marino/75 transition-colors hover:bg-marino/[0.04] hover:text-marino focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cielo aria-[current=page]:bg-bruma aria-[current=page]:font-semibold aria-[current=page]:text-marino"
        >
          <item.icon aria-hidden className="h-4 w-4 shrink-0 text-marino/65 group-aria-[current=page]:text-marino" />
          <span className="flex-1 truncate">{item.label}</span>
          {counter && counter.count > 0 && (
            <span
              className="min-w-5 rounded-full bg-marino/[0.07] px-1.5 text-center text-[11px] font-semibold leading-5 tabular-nums text-marino/80 group-aria-[current=page]:bg-white"
              aria-label={`${counter.count} ${counter.label}`}
            >
              {counter.count}
            </span>
          )}
        </Link>
      </li>
    );
  };

  return (
    <>
      {open && <div aria-hidden className="fixed inset-0 z-30 bg-marino/40 lg:hidden" onClick={onClose} />}
      <aside
        aria-label="Workspace navigation"
        style={{ top }}
        className={`fixed bottom-0 left-0 z-40 flex w-64 flex-col border-r border-marino/[0.08] bg-white transition-transform duration-200 ease-out motion-reduce:transition-none lg:translate-x-0 ${
          open ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-6">
          <Link href="/app" onClick={onClose} aria-label="Arca workspace home" className="rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cielo">
            <ArcaWordmark className="h-6 w-auto text-marino" />
          </Link>
          <button type="button" onClick={onClose} aria-label="Close navigation" className="rounded-full p-1.5 hover:bg-marino/5 lg:hidden">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
        <nav aria-label="App" className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
          {groups.map(group => (
            <div key={group.label} className="mt-4 first:mt-0">
              <p className="px-3 pb-2 text-xs font-medium text-marino/65">{group.label}</p>
              <ul className="space-y-0.5">{group.items.map(link)}</ul>
            </div>
          ))}
          <ul className="mt-4 space-y-0.5 border-t border-marino/[0.08] pt-4">{footer.map(link)}</ul>
        </nav>
        <div className="space-y-3 border-t border-marino/[0.08] px-3 py-4">
          <Link
            href="/app/billing"
            onClick={onClose}
            className="flex h-9 items-center gap-2.5 rounded-full px-3 text-xs text-marino/75 transition-colors hover:bg-marino/[0.04] hover:text-marino"
          >
            <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${status.tone}`} />
            <span className="flex-1 font-semibold text-marino">{status.label}</span>
            {org.deletionPending && <span>Deletion requested</span>}
          </Link>
          <div className="flex items-center gap-3 px-3">
            <Avatar name={me.user.email} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{me.user.email}</p>
              <p className="text-xs text-marino/65">{ROLE_LABEL[org.role]}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title="Sign out"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-marino/65 transition-colors hover:bg-marino/[0.06] hover:text-marino focus-visible:outline-2 focus-visible:outline-cielo"
            >
              <LogOut aria-hidden className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
