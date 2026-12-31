"use client";

import type { OpsClaimDetail } from "@arca/contracts";

import { formatCents, parseDollars } from "@/lib/app/claims";

import { Fact, Facts } from "./CommandForm";
import { Amount, Box, Stage, StageForm, StageNote, SubHeading, amountProblem, textProblem, type StageProps } from "./stage-parts";
import { useDraft, type Draft } from "./useDraft";

const AMOUNTS = { indemnity: "", defense: "", firstParty: "" };
const PAYABLE = { payee: "", retention: "", retentionNote: "", overLimitNote: "" };
const BREAKDOWN = [
  { key: "indemnity", cents: "indemnityCents", label: "Indemnity" }, { key: "defense", cents: "defenseCents", label: "Defense" },
  { key: "firstParty", cents: "firstPartyCents", label: "First-party costs" },
] as const;

/** The amount agreed and what is payable of it. Nothing here pays: there is no carrier behind it (spec, v1). */
export default function Payment(props: StageProps & {
  /** Something typed in the response is not saved, and agreeing the settlement closes it. */
  unsaved: boolean;
}) {
  const { claim, busy, refused, run, now, unsaved } = props;
  const { commands, settlement, payment } = claim;
  // Held here, which stays on the page, so they survive the case leaving this stage and coming back.
  const amounts = useDraft(AMOUNTS);
  const payable = useDraft(PAYABLE);
  const revising = useDraft({ note: "" });
  const canAgree = commands.includes("agree_settlement");
  if (!canAgree && !settlement) return null;

  return (
    <Stage title="Settlement and payment" now={now}>
      {canAgree && <SettlementForm busy={busy} refused={refused} run={run} draft={amounts} unsaved={unsaved} />}
      {settlement && (
        <dl className="space-y-1 text-sm">
          {BREAKDOWN.map(({ cents, label }) => (
            <Amount key={cents} label={label} cents={settlement.breakdown[cents]} />
          ))}
          <Amount label="Settlement agreed" cents={settlement.amountCents} total />
        </dl>
      )}
      <div className="space-y-4 border-t border-marino/10 pt-5">
        <SubHeading>Payment</SubHeading>
        {!payment.disbursementEnabled && (
          <p className="rounded-2xl bg-bruma p-4 text-sm font-semibold">Disbursement disabled — no carrier</p>
        )}
        {settlement && commands.includes("compute_payable") && (
          <PayableForm
            busy={busy}
            refused={refused}
            run={run}
            draft={payable}
            settlement={settlement}
            limitCents={claim.policy.limitCents}
          />
        )}
        {payment.payableCents !== null && (
          <Facts>
            <Fact label="Payable">{formatCents(payment.payableCents)}</Fact>
            <Fact label="Payee">{payment.payee}</Fact>
            <Fact label="Retention">{payment.retentionCents === null ? "None" : formatCents(payment.retentionCents)}</Fact>
            <Fact label="Note on the retention">{payment.retentionNote}</Fact>
            {payment.overLimitNote && <Fact label="Why it goes over the policy's limit" wide>{payment.overLimitNote}</Fact>}
          </Facts>
        )}
      </div>
      {commands.includes("revise_settlement") && (
        <div className="space-y-4 border-t border-marino/10 pt-5">
          <SubHeading>Correct the settlement</SubHeading>
          <StageNote
            label="Correct the settlement"
            type="revise_settlement"
            submit="Go back to the response"
            hint="The case goes back to the response, where the amounts are agreed again. The ones above stay in the record."
            note={revising}
            run={note => run({ type: "revise_settlement", note })}
            busy={busy}
            refused={refused}
          />
        </div>
      )}
    </Stage>
  );
}

type Sending = Pick<StageProps, "busy" | "refused" | "run">;

function SettlementForm({ busy, refused, run, draft, unsaved }: Sending & { draft: Draft<typeof AMOUNTS>; unsaved: boolean }) {
  const { value, set } = draft;
  const cents = { indemnity: parseDollars(value.indemnity), defense: parseDollars(value.defense), firstParty: parseDollars(value.firstParty) };
  const sum = cents.indemnity !== null && cents.defense !== null && cents.firstParty !== null
    ? cents.indemnity + cents.defense + cents.firstParty : null;
  return (
    <StageForm
      label="Settlement"
      type="agree_settlement"
      submit="Agree settlement"
      look="primary"
      busy={busy}
      refused={refused}
      blocked={unsaved ? "Save or discard the changes in the response first: it closes once the settlement is agreed." : null}
      valid={BREAKDOWN.every(({ key }) => !amountProblem(value[key]))}
      send={async () => {
        const saved = await run({
          type: "agree_settlement",
          breakdown: { indemnityCents: cents.indemnity!, defenseCents: cents.defense!, firstPartyCents: cents.firstParty! },
        });
        if (saved) draft.clear();
        return saved;
      }}
    >
      {tried => (
        <>
          <p className="text-sm text-marino/75">Enter 0 where there is nothing. A claim that ends with nothing to pay is settled at 0.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {BREAKDOWN.map(({ key, label }) => (
              <Box
                key={key}
                label={`${label} in dollars`}
                money
                value={value[key]}
                onChange={text => set(key, text)}
                problem={tried && amountProblem(value[key])}
              />
            ))}
          </div>
          <p className="text-sm">
            Settlement: <strong>{sum === null ? "the three amounts are needed" : formatCents(sum)}</strong>
          </p>
        </>
      )}
    </StageForm>
  );
}

function PayableForm({ busy, refused, run, draft, settlement, limitCents }: Sending & {
  draft: Draft<typeof PAYABLE>;
  settlement: NonNullable<OpsClaimDetail["settlement"]>;
  limitCents: number;
}) {
  const { value, set } = draft;
  const { indemnityCents, defenseCents } = settlement.breakdown;
  const retention = parseDollars(value.retention);
  const tooMuch = retention !== null && retention > indemnityCents + defenseCents;
  // A preview of what the API computes: it is the API's figure that is saved.
  const estimate = retention === null || tooMuch ? null : settlement.amountCents - retention;
  const over = estimate !== null && estimate > limitCents;
  const wrong = {
    payee: textProblem(value.payee, 200, "Write who would be paid."),
    retention: tooMuch
      ? `The retention cannot be more than indemnity and defense together: ${formatCents(indemnityCents + defenseCents)}.`
      : amountProblem(value.retention),
    retentionNote: textProblem(value.retentionNote, 4000, "Write where the retention comes from."),
    overLimitNote: over ? textProblem(value.overLimitNote, 4000, "Write why it goes over the policy's limit.") : null,
  };
  return (
    <StageForm
      label="Payable"
      type="compute_payable"
      submit="Compute payable"
      look="primary"
      busy={busy}
      refused={refused}
      valid={Object.values(wrong).every(problem => !problem)}
      send={async () => {
        const saved = await run({
          type: "compute_payable", payee: value.payee.trim(), retentionCents: retention!, retentionNote: value.retentionNote.trim(),
          overLimitNote: over ? value.overLimitNote.trim() : null,
        });
        if (saved) draft.clear();
        return saved;
      }}
    >
      {tried => (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Box label="Payee" value={value.payee} onChange={text => set("payee", text)} problem={tried && wrong.payee} />
            <Box
              label="Retention in dollars"
              money
              value={value.retention}
              onChange={text => set("retention", text)}
              problem={(tried || tooMuch) && wrong.retention}
            />
          </div>
          <Box
            label="Note on the retention"
            rows={2}
            value={value.retentionNote}
            onChange={text => set("retentionNote", text)}
            problem={tried && wrong.retentionNote}
          />
          <p className="text-sm">
            Estimate: <strong>{estimate === null ? "it needs the retention" : formatCents(estimate)}</strong>
            <span className="block text-marino/75">Indemnity, defense and first-party costs, less the retention.</span>
          </p>
          {over && (
            <Box
              label="Why it goes over the policy's limit"
              hint={`The policy's limit is ${formatCents(limitCents)}. The amount is not reduced to it.`}
              rows={2}
              value={value.overLimitNote}
              onChange={text => set("overLimitNote", text)}
              problem={tried && wrong.overLimitNote}
            />
          )}
        </>
      )}
    </StageForm>
  );
}
