"use client";

import { useState } from "react";
import {
  CLAIM_FILES_MAX, CLAIM_INFO_ITEMS_MAX, type ClaimDocumentFields, type ClaimInfoKind, type OpsClaimDocumentView,
  type OpsClaimInfoRequestView,
} from "@arca/contracts";

import { ClaimFileButton, ClaimFileList, type FileRow } from "@/components/app/claims/ClaimFiles";
import { fits } from "@/components/app/claims/LongText";
import { Badge, Card, inputClass } from "@/components/app/ui";
import { formatDay, formatMoment } from "@/lib/app/claims";
import { opsDocumentLink } from "@/lib/app/claims-client";
import { CommandForm, LAST_DAY, Label, NoteForm, Rows, TextBox, personName, type CaseWork } from "./CommandForm";

/** Uploads one file and reads the claim again. */
export type SendFile = (file: File, fields: ClaimDocumentFields) => Promise<void>;

/** A document with who sent it, and from which side. */
export const fileRow = (document: OpsClaimDocumentView): FileRow => ({
  ...document, by: `Sent by ${personName(document.uploadedBy)}, ${document.uploadedByArca ? "ARCA" : "the firm"}`,
});

const KIND_LABEL: Record<ClaimInfoKind, string> = { answer: "Written answer", document: "Third-party document" };
const STATUS: Record<OpsClaimInfoRequestView["status"], { label: string; ended: string; tone: "gold" | "success" | "neutral" }> = {
  open: { label: "Waiting for the firm", ended: "", tone: "gold" },
  answered: { label: "Answered", ended: "Answered", tone: "success" },
  closed: { label: "Closed by ARCA", ended: "Closed", tone: "neutral" },
};

/** The documents of the claim, and what ARCA asked the firm for. */
export default function CaseInformation({ send, ...work }: CaseWork & { send: SendFile }) {
  const { claim } = work;
  const link = (id: string) => opsDocumentLink(claim.id, id);
  const requests = [...claim.infoRequests].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  return (
    <div className="space-y-6">
      <Card title="Documents" description="A document opens in a new tab. Each time one is opened, it is recorded with your name.">
        {claim.documents.length ? (
          <ClaimFileList label="Documents" files={claim.documents.map(fileRow)} link={link} />
        ) : (
          <p className="text-sm">There are no documents yet.</p>
        )}
      </Card>

      <Card title="Requests for information">
        {requests.length === 0 && <p className="text-sm">Nothing was asked of the firm yet.</p>}
        <ul aria-label="Requests for information" className="divide-y divide-marino/10 empty:hidden">
          {requests.map(request => (
            <li key={request.id} className="py-5 first:pt-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={STATUS[request.status].tone}>{STATUS[request.status].label}</Badge>
                <span className="text-sm">Answer due {formatDay(request.dueDate)}</span>
              </div>
              <p className="mt-1 break-words text-xs text-marino/65">
                Asked {formatMoment(request.requestedAt)} by {personName(request.requestedBy)}
                {request.endedAt && ` · ${STATUS[request.status].ended} ${formatMoment(request.endedAt)}`}
              </p>
              <ol className="mt-4 space-y-4">
                {request.items.map(item => (
                  <li key={item.id} className="min-w-0">
                    <p className="text-xs font-semibold text-marino/70">{KIND_LABEL[item.kind]}</p>
                    <p className="mt-1 whitespace-pre-line break-words text-sm font-semibold">{item.prompt}</p>
                    {item.answer && <p className="mt-1 whitespace-pre-line break-words text-sm">{item.answer}</p>}
                    <div className="mt-2 space-y-3 empty:hidden">
                      {item.documents.length > 0 && (
                        <ClaimFileList label={`Documents for: ${item.prompt}`} files={item.documents.map(fileRow)} link={link} />
                      )}
                      {request.status === "open" && item.kind === "document" && (
                        <ClaimFileButton send={file => send(file, { purpose: "info", itemId: item.id })}>
                          Upload it for the firm
                        </ClaimFileButton>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
        <div className="mt-5 space-y-4 empty:hidden">
          <NoteForm
            {...work}
            command="close_info_request"
            title="Close the open request"
            intro="For when the claim goes on without the firm's answer, or the answer came another way."
            submit="Close the request"
            saved="The request is closed."
            label="Why it is closed, or how the answer came"
            build={note => ({ type: "close_info_request", note })}
          />
          <RequestForm {...work} />
        </div>
      </Card>
    </div>
  );
}

type Item = { kind: ClaimInfoKind; prompt: string };
const PROMPT_MAX = 1000;
const BLANK: Item = { kind: "answer", prompt: "" };

function RequestForm(work: CaseWork) {
  const [items, setItems] = useState([BLANK]);
  const [dueDate, setDueDate] = useState("");
  const full = items.filter(item => item.kind === "document").length >= CLAIM_FILES_MAX;
  return (
    <CommandForm
      {...work}
      command="request_info"
      title="Ask the firm for information"
      intro="Ask only for documents that somebody outside the firm produced, never for the firm's own work on the matter."
      submit="Send the request"
      saved="The request was sent to the firm."
      ready={items.every(item => fits(item.prompt, PROMPT_MAX))}
      dirty={items.some(item => item.prompt.trim() !== "")}
      build={() => ({
        type: "request_info", dueDate: dueDate || null, items: items.map(item => ({ ...item, prompt: item.prompt.trim() })),
      })}
      clear={() => {
        setItems([BLANK]);
        setDueDate("");
      }}
    >
      <Rows items={items} onChange={setItems} blank={BLANK} min={1} max={CLAIM_INFO_ITEMS_MAX} add="Ask for something else" name="Item">
        {(item, change, name) => (
          <>
            <Label text={`${name}: kind`}>
              <select
                value={item.kind}
                onChange={event => change({ kind: event.target.value as ClaimInfoKind })}
                className={inputClass}
              >
                <option value="answer">{KIND_LABEL.answer}</option>
                <option value="document" disabled={full && item.kind !== "document"}>
                  {KIND_LABEL.document}
                </option>
              </select>
            </Label>
            <TextBox
              label={`${name}: what you ask`}
              max={PROMPT_MAX}
              rows={2}
              value={item.prompt}
              onChange={prompt => change({ prompt })}
            />
          </>
        )}
      </Rows>
      <div>
        <Label text="Answer due by" optional>
          <input
            type="date"
            max={LAST_DAY}
            value={dueDate}
            onChange={event => setDueDate(event.target.value)}
            className={inputClass}
          />
        </Label>
        <p className="mt-1 text-xs text-marino/65">Left blank, the firm has ten business days.</p>
      </div>
    </CommandForm>
  );
}
