"use client";

import { useState } from "react";

import { useAccount } from "@/components/app/AppContext";
import { Exposure } from "@/components/app/claims-console/Exposure";
import { Queue } from "@/components/app/claims-console/Queue";
import { PageHeader, Tabs, type TabItem } from "@/components/app/ui";

type Tab = "queue" | "exposure";
const TABS: TabItem<Tab>[] = [
  { key: "queue", label: "Queue" },
  { key: "exposure", label: "Exposure" },
];

/**
 * ARCA's claims (DN-15 §5): the queue for those who handle them, the exposure for the underwriters, both for a platform admin. Only the
 * part on screen is mounted, so nobody asks for a list the API would refuse them. ClaimsGate keeps everybody else out.
 */
export default function ClaimsConsolePage() {
  const { me } = useAccount();
  const [tab, setTab] = useState<Tab>("queue");
  const roles = me.opsRoles ?? [];
  const seesQueue = me.platformAdmin || roles.includes("claims_handler") || roles.includes("claims_lead");
  const seesExposure = me.platformAdmin || roles.includes("underwriter");

  return (
    <>
      <PageHeader title="Claims console" description="The insurance claims firms have reported to ARCA. Times are New York time." />
      {seesQueue && seesExposure ? (
        <Tabs items={TABS} active={tab} onChange={setTab} label="Claims console" panel={tab === "queue" ? <Queue /> : <Exposure />} />
      ) : seesQueue ? (
        <Queue />
      ) : (
        seesExposure && <Exposure />
      )}
    </>
  );
}
