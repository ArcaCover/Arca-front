"use client";

import { useState } from "react";
import {
  CLAIM_COVERAGES, INCIDENT_CATEGORIES, INCIDENT_CATEGORY_CODES, type IncidentCategoryCode, type OpsClaimDetail,
} from "@arca/contracts";

import { ClaimFileButton, ClaimFileList } from "@/components/app/claims/ClaimFiles";
import { Card, inputClass } from "@/components/app/ui";
import { DEADLINE_LABEL, DEMAND_LABEL, formatDay } from "@/lib/app/claims";
import { opsDocumentLink } from "@/lib/app/claims-client";
import { fileRow, type SendFile } from "./CaseInformation";
import { CommandForm, Fact, Facts, Label, NoteForm, TextBox, type CaseWork } from "./CommandForm";
import DemandForm from "./DemandForm";
import { textProblem } from "./stage-parts";

/** What the firm reported, and what ARCA added to it: the category, the demand and the account in detail. */
export default function CaseReport({ send, ...work }: CaseWork & { send: SendFile }) {
  const { claim } = work;
  const { report } = claim;
  return (
    <div className="space-y-6">
      <Card title="What the firm reported">
        <Facts>
          <Fact label="What happened" wide>{report.shortDescription}</Fact>
          <Fact label="The firm knew on">{formatDay(report.awarenessDate)}</Fact>
          <Fact label="Days between knowing and reporting">{claim.daysSinceAwareness}</Fact>
          <Fact label="AI systems">
            {report.aiSystems.map(system => [system.vendor, system.tool, system.version].filter(Boolean).join(" · ")).join("\n")}
          </Fact>
          <Fact label="Contact">{`${report.contact.name}\n${report.contact.email}\n${report.contact.phone}`}</Fact>
        </Facts>
      </Card>

      <Card title="Category">
        <Facts>
          <Fact label="The firm chose"><Category code={report.incidentCategory} /></Fact>
          <Fact label="Confirmed by ARCA">
            {claim.confirmedCategory ? <Category code={claim.confirmedCategory} /> : "Not confirmed yet"}
          </Fact>
        </Facts>
        <div className="mt-5 empty:hidden">
          <CategoryForm {...work} />
        </div>
      </Card>

      <DemandCard {...work} send={send} />

      <Card title="Account in detail" description="What ARCA collects after the report.">
        <Narrative {...work} />
      </Card>
    </div>
  );
}

function Category({ code }: { code: IncidentCategoryCode }) {
  const { label, coverage } = INCIDENT_CATEGORIES[code];
  return (
    <>
      {label}
      {coverage && <span className="block text-marino/70">{CLAIM_COVERAGES[coverage].label}</span>}
    </>
  );
}

function CategoryForm(work: CaseWork) {
  const { claim } = work;
  const [picked, setPicked] = useState<IncidentCategoryCode | null>(null);
  const category = picked ?? claim.confirmedCategory ?? claim.report.incidentCategory;
  return (
    <CommandForm
      {...work}
      command="confirm_category"
      title="Confirm the category"
      submit="Confirm category"
      saved="The category is confirmed."
      dirty={false}
      build={() => ({ type: "confirm_category", category })}
      clear={() => setPicked(null)}
      folded={false}
    >
      <Label text="Category">
        <select value={category} onChange={event => setPicked(event.target.value as IncidentCategoryCode)} className={inputClass}>
          {INCIDENT_CATEGORY_CODES.map(code => (
            <option key={code} value={code}>
              {INCIDENT_CATEGORIES[code].label}
            </option>
          ))}
        </select>
      </Label>
    </CommandForm>
  );
}

/** The demand and the deadlines as they stand: the firm's, and any that ARCA recorded since. */
function DemandCard({ send, ...work }: CaseWork & { send: SendFile }) {
  const { claim } = work;
  const { demand, deadlines } = claim.report;
  const takesDemand = claim.commands.includes("record_demand") || claim.commands.includes("convert_circumstance");
  return (
    <Card title="Circumstances and demand">
      <Facts>
        <Fact label="Demand">
          {demand.exists ? `${DEMAND_LABEL[demand.kind]}, received ${formatDay(demand.receivedDate)}` : "Nobody demands anything yet"}
        </Fact>
        <Fact label="Deadlines">
          {deadlines.length
            ? deadlines.map(deadline => `${DEADLINE_LABEL[deadline.kind]}: ${formatDay(deadline.date)}`).join("\n")
            : "None"}
        </Fact>
      </Facts>
      <div className="mt-5 space-y-4">
        <ClaimFileList
          label="Documents of the demand"
          files={claim.documents.filter(document => document.purpose === "demand").map(fileRow)}
          link={id => opsDocumentLink(claim.id, id)}
        />
        {takesDemand && (
          <ClaimFileButton send={file => send(file, { purpose: "demand" })}>Upload a document of the demand</ClaimFileButton>
        )}
        <DemandForm {...work} />
        <NoteForm
          {...work}
          command="log_circumstance"
          title="Log as a potential claim"
          intro="For a report on which nobody demands anything yet. The claim leaves triage and the firm sees “Logged”."
          submit="Log it"
          saved="It is logged as a potential claim."
          label="Note on why it is only logged"
          optional
          build={note => ({ type: "log_circumstance", note: note || null })}
        />
        <NoteForm
          {...work}
          command="handle_circumstance"
          title="Handle it now"
          intro="For a report that was logged by mistake, or that already needs work. The claim goes to triage."
          submit="Move to triage"
          saved="The claim is in triage."
          label="Why it needs handling now"
          build={note => ({ type: "handle_circumstance", note })}
        />
      </div>
    </Card>
  );
}

type NarrativeText = OpsClaimDetail["narrative"];
const NARRATIVE: { key: keyof NarrativeText; label: string; max: number }[] = [
  { key: "incidentDescription", label: "The incident, in detail", max: 20000 },
  { key: "aiOutputDescription", label: "What the AI tool produced", max: 20000 },
  { key: "aiHowUsed", label: "How the firm used it", max: 20000 },
  { key: "harmDescription", label: "The harm", max: 20000 },
  { key: "affectedMatterRef", label: "The matter affected", max: 2000 },
];

function Narrative(work: CaseWork) {
  const { narrative } = work.claim;
  // Only the boxes somebody touched, each with the text it had then: the rest follow the claim, so saving one never undoes what
  // somebody else saved in another.
  const [drafts, setDrafts] = useState<Partial<Record<keyof NarrativeText, { text: string; before: string }>>>({});
  const valueOf = (key: keyof NarrativeText) => drafts[key]?.text ?? narrative[key];
  const dirty = NARRATIVE.some(({ key }) => valueOf(key) !== narrative[key]);

  if (!work.claim.commands.includes("save_narrative") && !dirty) {
    const written = NARRATIVE.filter(({ key }) => narrative[key]);
    if (written.length === 0) return <p className="text-sm">Nothing was written.</p>;
    return (
      <Facts>
        {written.map(({ key, label }) => (
          <Fact key={key} label={label} wide>{narrative[key]}</Fact>
        ))}
      </Facts>
    );
  }
  return (
    <CommandForm
      {...work}
      command="save_narrative"
      title="Edit the account"
      submit="Save"
      saved="The account was saved."
      ready={dirty && NARRATIVE.every(({ key, max }) => !textProblem(valueOf(key), max))}
      dirty={dirty}
      build={() => ({
        type: "save_narrative",
        narrative: Object.fromEntries(NARRATIVE.map(({ key }) => [key, valueOf(key).trim()])) as NarrativeText,
      })}
      clear={() => setDrafts({})}
      folded={false}
    >
      {NARRATIVE.map(({ key, label, max }) => {
        const draft = drafts[key];
        return (
          <div key={key}>
            <TextBox
              label={label}
              max={max}
              rows={key === "affectedMatterRef" ? 2 : 4}
              optional
              value={valueOf(key)}
              onChange={text => setDrafts({ ...drafts, [key]: { text, before: draft?.before ?? narrative[key] } })}
            />
            {draft && draft.before !== narrative[key] && (
              <p className="mt-2 whitespace-pre-line break-words rounded-xl bg-oro/25 p-3 text-sm">
                <span className="font-semibold">Somebody saved another text here. Saving yours replaces it: </span>
                {narrative[key] || "(blank)"}
              </p>
            )}
          </div>
        );
      })}
    </CommandForm>
  );
}
