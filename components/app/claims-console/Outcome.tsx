"use client";

import { formatDay, formatMoment } from "@/lib/app/claims";

import { Fact, Facts } from "./CommandForm";
import { Box, Stage, StageForm, StageNote, SubHeading, textProblem, type StageProps } from "./stage-parts";
import { useDraft } from "./useDraft";

/** How the claim ended, when it closes, and opening it again. */
export default function Outcome({ claim, busy, refused, run, now }: StageProps) {
  const { commands, outcome, lossLessons, resolvedAt, closedAt, closesOn } = claim;
  const ending = useDraft({ outcome: "", lossLessons: "" });
  const reopening = useDraft({ note: "" });
  const canResolve = commands.includes("resolve");
  const canReopen = commands.includes("reopen");
  if (!canResolve && !canReopen && !outcome && !lossLessons && !closedAt && !closesOn) return null;

  const { value, set } = ending;
  const wrong = { outcome: textProblem(value.outcome, 4000, "Write how the claim ended."), lossLessons: textProblem(value.lossLessons, 10000) };

  return (
    <Stage title="Outcome" now={now}>
      {canResolve && (
        <StageForm
          label="Resolve the claim"
          type="resolve"
          submit="Mark as resolved"
          look="primary"
          busy={busy}
          refused={refused}
          valid={!wrong.outcome && !wrong.lossLessons}
          send={async () => {
            const saved = await run({ type: "resolve", outcome: value.outcome.trim(), lossLessons: value.lossLessons.trim() || null });
            if (saved) ending.clear();
            return saved;
          }}
        >
          {tried => (
            <>
              <Box
                label="Outcome"
                hint="How the claim ended. The firm is told that it is resolved, not what you write here."
                rows={3}
                value={value.outcome}
                onChange={text => set("outcome", text)}
                problem={tried && wrong.outcome}
              />
              <Box
                label="Lessons learned (optional)"
                rows={3}
                value={value.lossLessons}
                onChange={text => set("lossLessons", text)}
                problem={tried && wrong.lossLessons}
              />
            </>
          )}
        </StageForm>
      )}
      {(outcome || lossLessons || resolvedAt || closedAt) && (
        <Facts>
          {outcome && <Fact label="Outcome" wide>{outcome}</Fact>}
          {lossLessons && <Fact label="Lessons learned" wide>{lossLessons}</Fact>}
          {resolvedAt && <Fact label="Resolved">{formatMoment(resolvedAt)}</Fact>}
          {closedAt && <Fact label="Closed">{formatMoment(closedAt)}</Fact>}
        </Facts>
      )}
      {closesOn && <p className="text-sm">This claim closes by itself on {formatDay(closesOn)}.</p>}
      {canReopen && (
        <div className="space-y-4 border-t border-marino/10 pt-5">
          <SubHeading>Reopen</SubHeading>
          <StageNote
            label="Reopen the claim"
            type="reopen"
            submit="Reopen the claim"
            hint="It goes back to triage and is decided again. The settlement and the outcome of this time stay in the record."
            look="danger"
            note={reopening}
            run={note => run({ type: "reopen", note })}
            busy={busy}
            refused={refused}
          />
        </div>
      )}
    </Stage>
  );
}
