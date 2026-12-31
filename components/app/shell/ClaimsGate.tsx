"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { FileWarning } from "lucide-react";

import { useAccount } from "@/components/app/AppContext";
import { CLAIMS_CONSOLE_ITEM, isCurrent } from "@/components/app/shell/nav";
import { EmptyState, PageHeader, buttonClass } from "@/components/app/ui";
import { opensClaimsConsole } from "@/lib/app/access";

export const isClaimsConsole = (pathname: string) => isCurrent(CLAIMS_CONSOLE_ITEM.href, pathname);

/**
 * The pages of insurance claims, reached by their address. The front ships before the back (DN-15 §11), so a page whose routes the API
 * does not have, or that is not this person's, never mounts and asks for nothing.
 */
export function ClaimsGate({ pathname, children }: { pathname: string; children: ReactNode }) {
  const { me } = useAccount();
  const console = isClaimsConsole(pathname);
  if (!console && !isCurrent("/app/claims", pathname)) return <>{children}</>;
  if (console ? opensClaimsConsole(me) : me.claimsEnabled === true) return <>{children}</>;
  return (
    <>
      <PageHeader title={console ? "Claims console" : "Claims"} />
      <EmptyState
        icon={FileWarning}
        title="This page isn't available"
        description={console && me.claimsEnabled ? "It is only for ARCA's claims team." : undefined}
        action={
          <Link href="/app" className={buttonClass.secondary}>
            Back to Overview
          </Link>
        }
      />
    </>
  );
}
