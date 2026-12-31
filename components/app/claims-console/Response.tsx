"use client";

import { useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { OpsClaimDetail } from "@arca/contracts";

import { buttonClass } from "@/components/app/ui";
import { dollarsText, parseDollars } from "@/lib/app/claims";

import { Fact, Facts } from "./CommandForm";
import {
  Amount, Box, Choice, DraftState, Stage, StageForm, SubHeading, amountProblem, textProblem, type StageProps,
} from "./stage-parts";
import type { Draft } from "./useDraft";

type Cost = { description: string; amount: string };
export type ResponseValues = { arcaControlsDefense: boolean; counsel: string; costs: Cost[] };

export const savedResponse = ({ response }: OpsClaimDetail): ResponseValues => ({
  arcaControlsDefense: response.arcaControlsDefense, counsel: response.counselAssigned ?? "",
  costs: response.approvedCosts.map(cost => ({ description: cost.description, amount: dollarsText(cost.amountCents) })),
});

const COSTS_MAX = 200;
const YES_NO = [{ value: true, label: "Yes" }, { value: false, label: "No" }] as const;

/** After acceptance: the defense and the costs approved. */
export default function Response({ claim, busy, refused, run, now, draft }: StageProps & { draft: Draft<ResponseValues> }) {
  const canSave = claim.commands.includes("save_response");
  const { response } = claim;
  const worked = response.arcaControlsDefense || response.counselAssigned !== null || response.approvedCosts.length > 0;
  if (!canSave && !worked && !claim.settlement) return null;

  const { value, set } = draft;
  const wrongCounsel = textProblem(value.counsel, 200);
  const wrongCosts = value.costs.map(cost => ({
    description: textProblem(cost.description, 300, "Say what the cost is for."), amount: amountProblem(cost.amount),
  }));
  const saved = <SavedResponse response={response} />;

  return (
    <Stage title="Response" description="The defense and the costs ARCA has approved." now={now}>
      {canSave ? (
        <StageForm
          label="Response"
          type="save_response"
          submit="Save response"
          busy={busy}
          refused={refused}
          valid={!wrongCounsel && wrongCosts.every(cost => !cost.description && !cost.amount)}
          send={async () => {
            const done = await run({
              type: "save_response", arcaControlsDefense: value.arcaControlsDefense, counselAssigned: value.counsel.trim() || null,
              approvedCosts: value.costs.map(cost => ({ description: cost.description.trim(), amountCents: parseDollars(cost.amount)! })),
            });
            if (done) draft.clear();
            return done;
          }}
        >
          {tried => (
            <>
              <Choice
                legend="Does ARCA control the defense?"
                options={YES_NO}
                value={value.arcaControlsDefense}
                onChange={answer => set("arcaControlsDefense", answer)}
              />
              <Box
                label="Counsel assigned"
                hint="Needed before a settlement when ARCA controls the defense of a claim by others."
                value={value.counsel}
                onChange={text => set("counsel", text)}
                problem={tried && wrongCounsel}
              />
              <CostBoxes costs={value.costs} onChange={costs => set("costs", costs)} wrong={tried ? wrongCosts : null} />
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

function CostBoxes({ costs, onChange, wrong }: {
  costs: Cost[];
  onChange: (costs: Cost[]) => void;
  wrong: { description: string | null; amount: string | null }[] | null;
}) {
  const add = useRef<HTMLButtonElement>(null);
  const change = (index: number, patch: Partial<Cost>) => onChange(costs.map((cost, at) => (at === index ? { ...cost, ...patch } : cost)));
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-semibold">Approved costs</legend>
      {costs.length === 0 && <p className="text-sm text-marino/75">None yet.</p>}
      {costs.map((cost, index) => (
        <div key={index} className="grid items-start gap-3 rounded-2xl border border-marino/10 p-3 sm:grid-cols-[1fr_10rem_auto]">
          <Box
            label={`Cost ${index + 1}`}
            value={cost.description}
            onChange={description => change(index, { description })}
            problem={wrong?.[index]?.description}
          />
          <Box
            label={`Amount of cost ${index + 1} in dollars`}
            money
            value={cost.amount}
            onChange={amount => change(index, { amount })}
            problem={wrong?.[index]?.amount}
          />
          <button
            type="button"
            aria-label={`Remove cost ${index + 1}`}
            onClick={() => {
              onChange(costs.filter((_, at) => at !== index));
              add.current?.focus();
            }}
            className="justify-self-start rounded-full p-2 hover:bg-marino/5 sm:mt-6"
          >
            <Trash2 aria-hidden className="h-4 w-4" />
          </button>
        </div>
      ))}
      {costs.length < COSTS_MAX && (
        <button ref={add} type="button" onClick={() => onChange([...costs, { description: "", amount: "" }])} className={buttonClass.ghost}>
          <Plus aria-hidden className="h-4 w-4" />
          Add a cost
        </button>
      )}
    </fieldset>
  );
}

function SavedResponse({ response }: { response: OpsClaimDetail["response"] }) {
  const { approvedCosts: costs } = response;
  return (
    <div className="space-y-4">
      <Facts>
        <Fact label="ARCA controls the defense">{response.arcaControlsDefense ? "Yes" : "No"}</Fact>
        <Fact label="Counsel assigned">{response.counselAssigned || "None"}</Fact>
      </Facts>
      <SubHeading>Approved costs</SubHeading>
      {costs.length === 0 ? (
        <p className="text-sm text-marino/75">None.</p>
      ) : (
        <dl className="space-y-1 text-sm">
          {costs.map((cost, index) => (
            <Amount key={index} label={cost.description} cents={cost.amountCents} />
          ))}
          <Amount label="Total" cents={costs.reduce((sum, cost) => sum + cost.amountCents, 0)} total />
        </dl>
      )}
    </div>
  );
}
