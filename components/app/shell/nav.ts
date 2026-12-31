import {
  Activity, BellRing, ClipboardCheck, CreditCard, FileText, FileWarning, FolderOpen, LayoutDashboard, LifeBuoy, Scale, Settings,
  ShieldCheck, ShieldHalf, Users,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: typeof Activity;
  /** Which counter shows next to it: the plan's open actions (real) or the unread alerts (sample). */
  counter?: "actions" | "alerts";
  /** Listed only while the API says claims are on (`/me`, DN-15 §11). */
  claims?: true;
};

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      { href: "/app", label: "Overview", icon: LayoutDashboard },
      { href: "/app/analyses", label: "Analyses", icon: FileText },
      { href: "/app/action-plan", label: "Action plan", icon: ClipboardCheck, counter: "actions" },
      { href: "/app/monitoring", label: "Monitoring", icon: BellRing, counter: "alerts" },
      { href: "/app/coverage", label: "Coverage", icon: ShieldCheck },
      { href: "/app/claims", label: "Claims", icon: FileWarning, claims: true },
      { href: "/app/documents", label: "Documents", icon: FolderOpen },
    ],
  },
  {
    label: "Organization",
    items: [
      { href: "/app/members", label: "Members", icon: Users },
      { href: "/app/billing", label: "Billing", icon: CreditCard },
      { href: "/app/settings", label: "Settings", icon: Settings },
      { href: "/app/activity", label: "Activity", icon: Activity },
    ],
  },
];

export const HELP_ITEM: NavItem = { href: "/app/help", label: "Help & support", icon: LifeBuoy };

export const ADMIN_ITEM: NavItem = { href: "/app/admin", label: "Platform admin", icon: ShieldHalf };

/** ARCA's side of insurance claims: for its operations roles, and for a platform admin, who sees it without content. */
export const CLAIMS_CONSOLE_ITEM: NavItem = { href: "/app/admin/claims", label: "Claims console", icon: Scale, claims: true };

/**
 * Overview only on /app itself, and the panel only on its own page, since the claims console is below it; every other item also on
 * the pages below it (an analysis under Analyses).
 */
export function isCurrent(href: string, pathname: string): boolean {
  if (href === "/app" || href === ADMIN_ITEM.href) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
