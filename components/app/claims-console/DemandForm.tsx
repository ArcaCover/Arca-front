"use client";

import { useState } from "react";
import {
  CLAIM_DEADLINES_MAX, CLAIM_DEADLINE_KINDS, DEMAND_KINDS, type ClaimDeadlineKind, type DemandKind,
} from "@arca/contracts";

import { inputClass } from "@/components/app/ui";
import { DEADLINE_LABEL, DEMAND_LABEL } from "@/lib/app/claims";
import { CommandForm, LAST_DAY, Label, Rows, type CaseWork } from "./CommandForm";

type DeadlineRow = { kind: ClaimDeadlineKind | ""; date: string };

/**
 * A demand that arrived after the report. On a circumstance it converts it into an active claim, and then the demand is required; on a
 * claim being handled it is recorded, or only a deadline is. One form for both, so what was typed stays if the firm converts it first.
 */
export default function DemandForm(work: CaseWork) {
  const [kind, setKind] = useState<DemandKind | "">("");
  const [receivedDate, setReceivedDate] = useState("");
  const [rows, setRows] = useState<DeadlineRow[]>([]);
  const converting = work.claim.commands.includes("convert_circumstance");

  const demand = kind && receivedDate ? { kind, receivedDate } : null;
  const deadlines = rows.flatMap(({ kind: of, date }) => (of && date ? [{ kind: of, date }] : []));
  const whole = deadlines.length === rows.length && (demand !== null || (!kind && !receivedDate));
  return (
    <CommandForm
      {...work}
      command={converting ? "convert_circumstance" : "record_demand"}
      title={converting ? "Convert to an active claim" : "Record a demand or a deadline"}
      intro={
        converting
          ? "Somebody now demands something from the firm. The claim goes to triage. Upload a document of the demand first."
          : "A demand recorded here takes the place of the one above. Deadlines are added to the ones there are."
      }
      submit={converting ? "Convert" : "Record"}
      saved={converting ? "It is an active claim now." : "It was recorded."}
      ready={whole && (demand !== null || (!converting && deadlines.length > 0))}
      dirty={kind !== "" || receivedDate !== "" || rows.length > 0}
      build={() =>
        converting && demand ? { type: "convert_circumstance", demand, deadlines } : { type: "record_demand", demand, deadlines }
      }
      clear={() => {
        setKind("");
        setReceivedDate("");
        setRows([]);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="Kind of demand">
          <select
            required={converting}
            value={kind}
            onChange={event => setKind(event.target.value as DemandKind | "")}
            className={inputClass}
          >
            <option value="">{converting ? "Choose one" : "No demand, only a deadline"}</option>
            {DEMAND_KINDS.map(value => (
              <option key={value} value={value}>
                {DEMAND_LABEL[value]}
              </option>
            ))}
          </select>
        </Label>
        <Label text="Day the firm received it">
          <input
            type="date"
            max={LAST_DAY}
            required={converting || kind !== ""}
            value={receivedDate}
            onChange={event => setReceivedDate(event.target.value)}
            className={inputClass}
          />
        </Label>
      </div>
      <Rows items={rows} onChange={setRows} blank={{ kind: "", date: "" }} max={CLAIM_DEADLINES_MAX} add="Add a deadline" name="Deadline">
        {(row, change, name) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Label text={`${name}: who set it`}>
              <select
                required
                value={row.kind}
                onChange={event => change({ kind: event.target.value as ClaimDeadlineKind | "" })}
                className={inputClass}
              >
                <option value="">Choose one</option>
                {CLAIM_DEADLINE_KINDS.map(value => (
                  <option key={value} value={value}>
                    {DEADLINE_LABEL[value]}
                  </option>
                ))}
              </select>
            </Label>
            <Label text={`${name}: day`}>
              <input
                type="date"
                max={LAST_DAY}
                required
                value={row.date}
                onChange={event => change({ date: event.target.value })}
                className={inputClass}
              />
            </Label>
          </div>
        )}
      </Rows>
    </CommandForm>
  );
}
