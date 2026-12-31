"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { FileWarning } from "lucide-react";
import type { OpsClaimCommand } from "@arca/contracts";

import { useOpsClaim } from "@/components/app/claims/useClaim";
import { EmptyState, LoadFailed, Tabs, buttonClass } from "@/components/app/ui";
import { uploadOpsDocument } from "@/lib/app/claims-client";
import CaseHeader from "./CaseHeader";
import CaseInformation, { type SendFile } from "./CaseInformation";
import CaseRecord from "./CaseRecord";
import CaseReport from "./CaseReport";
import { CaseSkeleton, QueueLink } from "./CaseSkeleton";
import CaseStages from "./CaseStages";

const TABS = [
  { key: "case", label: "Case" }, { key: "information", label: "Information" }, { key: "stages", label: "Coverage & decision" },
  { key: "record", label: "Record" },
] as const;
type Section = (typeof TABS)[number]["key"];

/** One claim, as its handler or a lead works it. The API says what may be done now (`commands`) and nothing here adds to it. */
export default function CasePage({ claimId }: { claimId: string }) {
  const { claim, failure, busy, problem, lost, reload, received, refresh, run: command } = useOpsClaim(claimId);
  const [section, setSection] = useState<Section>("case");
  const [applied, setApplied] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const refusal = useRef<HTMLParagraphElement>(null);

  const run = useCallback(
    async (next: OpsClaimCommand) => {
      const saved = await command(next);
      if (saved) setApplied(count => count + 1);
      return saved;
    },
    [command],
  );
  // A command often takes its own button away. The focus that went with it goes to the claim as it stands now.
  useEffect(() => {
    if (applied && document.activeElement === document.body) top.current?.focus();
  }, [applied]);
  // The reason is told in one place, which may be far above the button that was pressed.
  useEffect(() => {
    if (problem) refusal.current?.focus();
  }, [problem]);

  const send: SendFile = async (file, fields) => {
    received(await uploadOpsDocument(claimId, file, fields), fields);
    await refresh();
  };

  if (lost) {
    return (
      <div ref={top} tabIndex={-1} className="outline-none">
        <Closed title="Somebody else has this claim now" description="It was assigned to another handler, so it no longer opens for you." />
      </div>
    );
  }
  if (!claim) {
    if (failure?.code === "forbidden" || failure?.code === "not_found") {
      return (
        <Closed
          title="This claim is not yours to open"
          description={
            failure.code === "forbidden"
              ? "Only its handler and the claims leads can open a claim. If nobody has it yet, take it from the queue."
              : "Only its handler and the claims leads can open a claim. The link may also be incomplete."
          }
        />
      );
    }
    return (
      <>
        <QueueLink />
        {failure ? <LoadFailed message={failure.message} onRetry={() => void reload()} /> : <CaseSkeleton />}
      </>
    );
  }

  const work = { claim, busy, run };
  // Every tab stays mounted and only one shows, so what is half written in one survives a look at another.
  const panels: Record<Section, ReactNode> = {
    case: <CaseReport {...work} send={send} />,
    information: <CaseInformation {...work} send={send} />,
    stages: <CaseStages {...work} />,
    record: <CaseRecord {...work} active={section === "record"} />,
  };
  return (
    <>
      <QueueLink />
      {problem && (
        <p ref={refusal} role="alert" tabIndex={-1} className="mb-6 scroll-mt-24 rounded-2xl border border-rojo/40 bg-white p-4 text-sm text-rojo">
          {problem}
        </p>
      )}
      <div ref={top} tabIndex={-1} className="scroll-mt-24 outline-none">
        <CaseHeader {...work} />
      </div>
      <div className="mt-8">
        <Tabs<Section>
          label="Parts of the claim"
          items={[...TABS]}
          active={section}
          onChange={setSection}
          panel={TABS.map(({ key }) => (
            <div key={key} hidden={key !== section}>
              {panels[key]}
            </div>
          ))}
        />
      </div>
    </>
  );
}

function Closed({ title, description }: { title: string; description: string }) {
  return (
    <EmptyState
      icon={FileWarning}
      title={title}
      description={description}
      action={
        <Link href="/app/admin/claims" className={buttonClass.secondary}>
          Back to the claims queue
        </Link>
      }
    />
  );
}
