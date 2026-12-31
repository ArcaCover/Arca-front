"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  COMMUNICATION_CHANNELS, INCIDENT_CATEGORIES,
  type ClaimActorType, type IncidentCategoryCode, type OpsClaimEventView, type OpsClaimTransition,
} from "@arca/contracts";

import { useFailure } from "@/components/app/AppContext";
import { fits } from "@/components/app/claims/LongText";
import { Badge, Card, LoadFailed, RowsSkeleton, SkeletonRegion, inputClass } from "@/components/app/ui";
import { CLAIM_STATE_LABEL, OPS_EVENT_LABEL, formatCents, formatDay, formatMoment } from "@/lib/app/claims";
import { getOpsClaimLog } from "@/lib/app/claims-client";
import { CommandForm, LAST_DAY, Label, NOTE_MAX, NoteForm, TextBox, personName, type CaseWork } from "./CommandForm";

type Communication = NonNullable<OpsClaimEventView["communication"]>;
const CHANNEL_LABEL: Record<Communication["channel"], string> = {
  email: "Email", phone: "Phone call", letter: "Letter", meeting: "Meeting", other: "Other",
};
const ACTOR_LABEL: Record<ClaimActorType, string> = { insured: "The firm", operations: "ARCA", system: "System" };

const isWritten = (event: OpsClaimEventView) => event.kind === "note" || event.kind === "communication";

/** Everything done on the claim. `active` is whether the tab is open: the moves are asked for only then. */
export default function CaseRecord({ active, ...work }: CaseWork & { active: boolean }) {
  const events = [...work.claim.events].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="space-y-6">
      <Card title="Notes and communications" description="Only ARCA reads these.">
        <div className="mb-5 space-y-4 empty:hidden">
          <NoteForm
            {...work}
            command="add_note"
            title="Add a note"
            submit="Add note"
            saved="The note was added."
            label="Note"
            build={text => ({ type: "add_note", text })}
          />
          <CommunicationForm {...work} />
        </div>
        <EventList label="Notes and communications" events={events.filter(isWritten)} empty="Nothing was written down yet." />
      </Card>
      <Card title="Other events">
        <EventList label="Other events" events={events.filter(event => !isWritten(event))} empty="Nothing else was done yet." />
      </Card>
      <Card title="Moves" description="Every change of state, the oldest first.">
        <Moves claimId={work.claim.id} revision={work.claim.revision} active={active} />
      </Card>
    </div>
  );
}

const WITH_MAX = 200;
const NO_CALL = { channel: "", direction: "", with: "", occurredOn: "", summary: "" };

function CommunicationForm(work: CaseWork) {
  const [draft, setDraft] = useState(NO_CALL);
  const set = (patch: Partial<typeof NO_CALL>) => setDraft({ ...draft, ...patch });
  return (
    <CommandForm
      {...work}
      command="log_communication"
      title="Log a communication"
      submit="Log it"
      saved="The communication was logged."
      ready={Boolean(draft.channel && draft.direction && draft.occurredOn) && fits(draft.with, WITH_MAX) && fits(draft.summary, NOTE_MAX)}
      dirty={draft.with.trim() !== "" || draft.summary.trim() !== ""}
      build={() => ({
        type: "log_communication", channel: draft.channel as Communication["channel"],
        direction: draft.direction as Communication["direction"], with: draft.with.trim(), occurredOn: draft.occurredOn,
        summary: draft.summary.trim(),
      })}
      clear={() => setDraft(NO_CALL)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="How">
          <select required value={draft.channel} onChange={event => set({ channel: event.target.value })} className={inputClass}>
            <option value="">Choose one</option>
            {COMMUNICATION_CHANNELS.map(channel => (
              <option key={channel} value={channel}>
                {CHANNEL_LABEL[channel]}
              </option>
            ))}
          </select>
        </Label>
        <Label text="Direction">
          <select required value={draft.direction} onChange={event => set({ direction: event.target.value })} className={inputClass}>
            <option value="">Choose one</option>
            <option value="inbound">They contacted ARCA</option>
            <option value="outbound">ARCA contacted them</option>
          </select>
        </Label>
        <TextBox label="With whom" max={WITH_MAX} rows={1} value={draft.with} onChange={value => set({ with: value })} />
        <Label text="Day it happened">
          <input
            type="date"
            max={LAST_DAY}
            required
            value={draft.occurredOn}
            onChange={event => set({ occurredOn: event.target.value })}
            className={inputClass}
          />
        </Label>
      </div>
      <TextBox label="What was said" max={NOTE_MAX} value={draft.summary} onChange={summary => set({ summary })} />
    </CommandForm>
  );
}

function EventList({ label, events, empty }: { label: string; events: OpsClaimEventView[]; empty: string }) {
  if (events.length === 0) return <p className="text-sm">{empty}</p>;
  return (
    <ul aria-label={label} className="divide-y divide-marino/10">
      {events.map(event => (
        <Entry key={event.id} title={OPS_EVENT_LABEL[event.kind]} at={event.at} by={event.actor ? personName(event.actor) : null}>
          {event.communication && (
            <p className="mt-1">
              {CHANNEL_LABEL[event.communication.channel]} {event.communication.direction === "inbound" ? "from" : "to"}{" "}
              {event.communication.with}, {formatDay(event.communication.occurredOn)}
            </p>
          )}
          {event.change && <p className="mt-1">{changeText(event)}</p>}
          {event.amountCents !== null && <p className="mt-1">{formatCents(event.amountCents)}</p>}
          {event.text && <p className="mt-1 whitespace-pre-line">{event.text}</p>}
        </Entry>
      ))}
    </ul>
  );
}

function changeText({ kind, change }: OpsClaimEventView): string {
  const name = (value: string | null) => {
    if (kind === "category_confirmed" && value) return INCIDENT_CATEGORIES[value as IncidentCategoryCode]?.label ?? value;
    return value;
  };
  const from = name(change!.from);
  // The email of somebody whose account was deleted is gone.
  const to = name(change!.to) ?? "Deleted account";
  return from && from !== to ? `From “${from}” to “${to}”` : to;
}

function Entry({ title, at, by, children }: { title: ReactNode; at: string; by: string | null; children: ReactNode }) {
  return (
    <li className="min-w-0 break-words py-4 text-sm first:pt-0">
      <p className="font-semibold">{title}</p>
      <p className="text-xs text-marino/65">
        {formatMoment(at)}
        {by && ` · ${by}`}
      </p>
      {children}
    </li>
  );
}

/** The log of moves, read when the tab opens and again when the claim changes. The one shown stays until the next arrives. */
function Moves({ claimId, revision, active }: { claimId: string; revision: number; active: boolean }) {
  const fail = useFailure();
  const [moves, setMoves] = useState<OpsClaimTransition[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    getOpsClaimLog(claimId)
      .then(log => {
        if (cancelled) return;
        setMoves(log.transitions);
        setProblem(null);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setProblem(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [active, claimId, revision, attempt, fail]);

  return (
    <>
      {problem && <LoadFailed message={problem} onRetry={() => setAttempt(count => count + 1)} className="mb-5" />}
      {moves ? (
        <ol aria-label="Moves" className="divide-y divide-marino/10">
          {moves.map(move => (
            <Entry
              key={move.seq}
              title={move.from ? `${CLAIM_STATE_LABEL[move.from]} to ${CLAIM_STATE_LABEL[move.to]}` : CLAIM_STATE_LABEL[move.to]}
              at={move.at}
              by={move.actor ? `${personName(move.actor)} · ${ACTOR_LABEL[move.actorType]}` : ACTOR_LABEL[move.actorType]}
            >
              {move.note && <p className="mt-1 whitespace-pre-line">{move.note}</p>}
              {move.decision && (
                <p className="mt-1">
                  Proposed by {personName(move.decision.proposedBy)}, approved by {personName(move.decision.approvedBy)}{" "}
                  {move.decision.selfApproved && <Badge tone="warning">Same person</Badge>}
                </p>
              )}
            </Entry>
          ))}
        </ol>
      ) : (
        !problem && (
          <SkeletonRegion label="Loading the moves…">
            <RowsSkeleton rows={3} />
          </SkeletonRegion>
        )
      )}
    </>
  );
}
