"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Inbox } from "lucide-react";
import { OPS_CLAIM_QUEUES, type OpsClaimPage, type OpsClaimQueue, type OpsClaimRow } from "@arca/contracts";

import { useFailure } from "@/components/app/AppContext";
import {
  Badge, Card, EmptyState, FilterPills, LoadFailed, RowsSkeleton, SkeletonRegion, buttonClass,
} from "@/components/app/ui";
import { ApiError } from "@/lib/api/client";
import { CLAIM_STATE_LABEL, CLOCK_LABEL, QUEUE_LABEL, formatMoment } from "@/lib/app/claims";
import { commandClaim, listOpsClaims } from "@/lib/app/claims-client";

// The console's queue (DN-15 §5): where each case stands and what is due on it, and nothing of what is in it. Which cases open and which
// can be taken comes in each row, from the API.

const QUEUES = OPS_CLAIM_QUEUES.map(key => ({ key, label: QUEUE_LABEL[key] }));

const EMPTY: Record<OpsClaimQueue, { title: string; description: string }> = {
  open: { title: "No open claims", description: "Claims show here once a firm reports them, until they close. Circumstances are listed apart." },
  mine: { title: "No claims are assigned to you", description: "The claims and circumstances you take, or a lead assigns to you, show here." },
  unassigned: { title: "No unassigned claims", description: "An open claim shows here until somebody takes it or a lead assigns it." },
  circumstances: { title: "No circumstances noted", description: "What a firm reports before anybody makes a demand shows here." },
  closed: { title: "No closed claims", description: "Closed claims show here, with those the firm withdrew after reporting them." },
};

const FLAGS: { flag: keyof OpsClaimRow["flags"]; label: string; tone: "danger" | "warning" }[] = [
  { flag: "urgent", label: "Urgent", tone: "danger" },
  { flag: "lateNotice", label: "Late notice", tone: "warning" },
  { flag: "outOfPeriod", label: "Out of period", tone: "warning" },
  { flag: "onHold", label: "On hold", tone: "warning" },
  { flag: "updateDue", label: "Update due", tone: "warning" },
];

const caseHref = (claimId: string) => `/app/admin/claims/${claimId}`;

export function Queue() {
  const [queue, setQueue] = useState<OpsClaimQueue>("open");
  return (
    <>
      <FilterPills items={QUEUES} active={queue} onChange={setQueue} label="Queue" />
      {/* A list of its own for each queue: neither its rows nor an answer still on its way can end up in another one. */}
      <QueueList key={queue} queue={queue} />
    </>
  );
}

function QueueList({ queue }: { queue: OpsClaimQueue }) {
  const router = useRouter();
  const fail = useFailure();
  const [page, setPage] = useState<OpsClaimPage | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Bumped to read the queue again from its start: by Try again, and when a case could not be taken because it had changed.
  const [attempt, setAttempt] = useState(0);
  // The next page being read, or why it could not be, for the list it extends: that list may be read again meanwhile.
  const [more, setMore] = useState<{ list: OpsClaimPage; failure: string | null } | null>(null);
  const [taking, setTaking] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = useRef(false);
  const shown = useRef(true);
  const alert = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => listOpsClaims({ queue }))
      .then(answer => {
        if (!cancelled) setPage(answer);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setFailure(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [queue, attempt, fail]);

  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);

  // The button that was pressed may be gone from the list by now, and the focus with it.
  useEffect(() => {
    if (problem) alert.current?.focus();
  }, [problem]);

  async function loadMore(list: OpsClaimPage, before: number) {
    setMore({ list, failure: null });
    try {
      const next = await listOpsClaims({ queue, before });
      setPage(current => (current === list ? { claims: [...list.claims, ...next.claims], nextBefore: next.nextBefore } : current));
    } catch (cause) {
      setMore(current => (current?.list === list ? { list, failure: fail(cause) } : current));
    }
  }

  async function take(row: OpsClaimRow) {
    // A ref, since a second click can come before the first one's render.
    if (busy.current) return;
    busy.current = true;
    setTaking(row.id);
    setProblem(null);
    try {
      await commandClaim(row.id, row.revision, { type: "take" });
      // Still busy until the case opens. Somebody who left this list meanwhile is not brought back.
      if (shown.current) router.push(caseHref(row.id));
    } catch (cause) {
      busy.current = false;
      setTaking(null);
      if (cause instanceof ApiError && (cause.code === "claim_changed" || cause.code === "claim_move_refused")) {
        const why = cause.code === "claim_changed" ? "it changed after this list was read" : "it can no longer be taken";
        setProblem(`You did not take ${row.caseNumber}: ${why}. Check how it stands now.`);
        setAttempt(value => value + 1);
      } else {
        setProblem(fail(cause));
      }
    }
  }

  const extending = page !== null && more?.list === page ? more : null;
  const next = page?.nextBefore ?? null;
  return (
    <div className="mt-4">
      {problem && (
        <p ref={alert} role="alert" tabIndex={-1} className="mb-4 text-sm text-rojo">
          {problem}
        </p>
      )}
      {failure ? (
        <LoadFailed
          message={failure}
          onRetry={() => {
            setPage(null);
            setFailure(null);
            setAttempt(value => value + 1);
          }}
        />
      ) : page === null ? (
        <SkeletonRegion label="Loading claims…">
          <span className="block rounded-3xl border border-marino/10 bg-white px-5 sm:px-6">
            <RowsSkeleton rows={4} action />
          </span>
        </SkeletonRegion>
      ) : page.claims.length === 0 ? (
        <EmptyState icon={Inbox} {...EMPTY[queue]} />
      ) : (
        <Card>
          <div role="region" aria-label="Claims table" tabIndex={0} className="relative overflow-x-auto">
            <table aria-label={`${QUEUE_LABEL[queue]} claims`} className="w-full min-w-[60rem] text-left text-sm">
              <thead>
                <tr className="border-b border-marino/10 text-xs uppercase tracking-wide text-marino/65">
                  <th scope="col" className="py-2 pr-4 font-semibold">Case</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">State</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Reported</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Flags</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Next deadline</th>
                  <th scope="col" className="py-2 pr-4 font-semibold">Assigned to</th>
                  <th scope="col" className="py-2 font-semibold">
                    <span className="sr-only">Take</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-marino/10">
                {page.claims.map(row => (
                  <tr key={row.id} className="align-top">
                    <th scope="row" className="whitespace-nowrap py-3 pr-4 font-semibold">
                      {row.canOpen ? (
                        <Link href={caseHref(row.id)} className="underline underline-offset-2">
                          {row.caseNumber}
                        </Link>
                      ) : (
                        row.caseNumber
                      )}
                    </th>
                    <td className="py-3 pr-4">{CLAIM_STATE_LABEL[row.state]}</td>
                    <td className="py-3 pr-4 text-marino/80">{formatMoment(row.reportedAt)}</td>
                    <td className="py-3 pr-4">
                      <span className="flex flex-wrap gap-1">
                        {FLAGS.filter(({ flag }) => row.flags[flag]).map(({ flag, label, tone }) => (
                          <Badge key={flag} tone={tone}>
                            {label}
                          </Badge>
                        ))}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <Deadline due={row.nextDue} />
                    </td>
                    <td className="break-words py-3 pr-4 text-marino/80">
                      {row.assignedTo ? (row.assignedTo.email ?? "Assigned, with no email on record") : "Unassigned"}
                    </td>
                    <td className="py-2 text-right">
                      {row.canTake && (
                        <button
                          type="button"
                          aria-label={`Take ${row.caseNumber}`}
                          disabled={taking !== null}
                          onClick={() => take(row)}
                          className={buttonClass.secondary}
                        >
                          {taking === row.id ? "Taking…" : "Take"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {extending?.failure && (
        <p role="alert" className="mt-4 text-sm text-rojo">
          {extending.failure}
        </p>
      )}
      {!failure && page && next !== null && (
        <button
          type="button"
          disabled={extending !== null && extending.failure === null}
          onClick={() => loadMore(page, next)}
          className={`${buttonClass.secondary} mt-4`}
        >
          {extending && extending.failure === null ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}

function Deadline({ due }: { due: OpsClaimRow["nextDue"] }) {
  if (!due) return <span className="text-marino/65">None</span>;
  return (
    <>
      {CLOCK_LABEL[due.clock]}
      <span className="block text-marino/70">{formatMoment(due.dueAt)}</span>
      {due.paused ? (
        <span className="block font-semibold text-marino/70">Paused</span>
      ) : (
        due.overdue && <span className="block font-semibold text-rojo">Overdue</span>
      )}
    </>
  );
}
