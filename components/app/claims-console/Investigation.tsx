"use client";

import type { OpsClaimDetail } from "@arca/contracts";

import { Fact, Facts } from "./CommandForm";
import { Box, DraftState, Stage, StageForm, textProblem, type StageProps } from "./stage-parts";
import type { Draft } from "./useDraft";

type Causation = OpsClaimDetail["investigation"]["causation"];
export type InvestigationValues = Causation & { forensicVendor: string };

export const savedInvestigation = ({ investigation }: OpsClaimDetail): InvestigationValues =>
  ({ ...investigation.causation, forensicVendor: investigation.forensicVendor ?? "" });

const CAUSATION: readonly { key: keyof Causation; label: string; hint: string; max: number }[] = [
  { key: "system", label: "AI system", hint: "The tool, its vendor and its version.", max: 2000 },
  { key: "input", label: "Input", hint: "What the firm gave it.", max: 20000 },
  { key: "output", label: "Output", hint: "What it answered.", max: 20000 },
  { key: "howUsed", label: "How it was used", hint: "What the firm did with the output.", max: 20000 },
  { key: "reviewProcess", label: "Review process", hint: "Who checked it before it went out, and how.", max: 20000 },
  { key: "linkToHarm", label: "Link to the harm", hint: "How the output led to the harm claimed.", max: 20000 },
];

/** What the AI did and how it led to the harm. */
export default function Investigation({ claim, busy, refused, run, now, draft }: StageProps & { draft: Draft<InvestigationValues> }) {
  const canSave = claim.commands.includes("save_investigation");
  const { causation, forensicVendor } = claim.investigation;
  if (!canSave && !forensicVendor && CAUSATION.every(({ key }) => !causation[key])) return null;

  const { value, set } = draft;
  const wrong = CAUSATION.map(({ key, max }) => textProblem(value[key], max));
  const wrongVendor = textProblem(value.forensicVendor, 200);
  const saved = (
    <Facts>
      {CAUSATION.map(({ key, label }) => (
        <Fact key={key} label={label} wide>{causation[key] || "Not written"}</Fact>
      ))}
      <Fact label="Forensic vendor" wide>{forensicVendor || "None"}</Fact>
    </Facts>
  );

  return (
    <Stage title="Investigation" description="What the AI did, and how it led to the harm claimed." now={now}>
      {canSave ? (
        <StageForm
          label="Investigation"
          type="save_investigation"
          submit="Save investigation"
          busy={busy}
          refused={refused}
          valid={!wrongVendor && wrong.every(problem => !problem)}
          send={async () => {
            const { forensicVendor: vendor, ...texts } = value;
            const done = await run({ type: "save_investigation", causation: texts, forensicVendor: vendor.trim() || null });
            if (done) draft.clear();
            return done;
          }}
        >
          {tried => (
            <>
              {CAUSATION.map(({ key, label, hint }, index) => (
                <Box
                  key={key}
                  label={label}
                  hint={hint}
                  rows={key === "system" ? 2 : 4}
                  value={value[key]}
                  onChange={text => set(key, text)}
                  problem={tried && wrong[index]}
                />
              ))}
              <Box
                label="Forensic vendor (optional)"
                value={value.forensicVendor}
                onChange={text => set("forensicVendor", text)}
                problem={tried && wrongVendor}
              />
            </>
          )}
        </StageForm>
      ) : (
        saved
      )}
      <DraftState draft={draft} editable={canSave}>{saved}</DraftState>
    </Stage>
  );
}
