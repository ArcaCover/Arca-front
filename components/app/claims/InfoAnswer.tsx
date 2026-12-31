"use client";

import { useState, type FormEvent } from "react";
import { CLAIM_FILES_MAX, type AnswerInfoRequest, type ClaimDocumentLink, type ClaimInfoKind } from "@arca/contracts";

import { ClaimFileButton, ClaimFileList, type FileRow } from "@/components/app/claims/ClaimFiles";
import { LongText, fits } from "@/components/app/claims/LongText";
import { useUnsaved } from "@/components/app/claims/useUnsaved";
import { Badge, Card, buttonClass } from "@/components/app/ui";
import { formatDay } from "@/lib/app/claims";

const ANSWER_MAX = 5000;

/** The open request, as an owner or a member reads it. A member's `files` are only their own; `hasDocument` counts everybody's. */
export type OpenRequest = {
  id: string;
  dueDate: string;
  items: { id: string; kind: ClaimInfoKind; prompt: string; hasDocument: boolean; files: FileRow[] }[];
};

/**
 * What ARCA asks for: one answer or one document per item. It stays mounted while the claim is on screen, with or without a request:
 * what somebody wrote for one that ARCA closed, or that a colleague answered first, is still theirs to copy.
 */
export default function InfoAnswer({
  request, canAnswer, link, sending, locked, problem, onUpload, onSend,
}: {
  request: OpenRequest | null;
  canAnswer: boolean;
  /** Opens a document; a member has none. */
  link?: (id: string) => Promise<ClaimDocumentLink>;
  sending: boolean;
  /** While anything of this claim is being written, an upload included. */
  locked: boolean;
  problem: string | null;
  onUpload: (file: File, itemId: string) => Promise<void>;
  /** True once ARCA has the answers. */
  onSend: (requestId: string, answers: AnswerInfoRequest["answers"]) => Promise<boolean>;
}) {
  // By item, whose ids are never used again, so the text outlives any new read of the claim.
  const [written, setWritten] = useState<Record<string, { prompt: string; text: string }>>({});
  const textOf = (itemId: string) => written[itemId]?.text ?? "";
  useUnsaved(Object.values(written).some(({ text }) => text.trim()), true);

  const items = request?.items ?? [];
  const unsent = Object.entries(written)
    .filter(([id, { text }]) => text.trim() && !(canAnswer && items.some(item => item.id === id)));
  const missing = items.flatMap((item, index) => {
    if (item.kind === "document") return item.hasDocument ? [] : [`a document for item ${index + 1}`];
    if (fits(textOf(item.id), ANSWER_MAX)) return [];
    return [textOf(item.id).trim() ? `a shorter answer to item ${index + 1}` : `an answer to item ${index + 1}`];
  });
  // A place is kept for each document still missing, or the files of one item could leave no room for another's. A member sees only
  // their own files, so a colleague's counts as one here; the API counts them all.
  const used = items.reduce((count, item) => count + Math.max(item.files.length, item.hasDocument ? 1 : 0), 0);
  const kept = items.filter(item => item.kind === "document" && !item.hasDocument).length;
  const noRoom = (item: OpenRequest["items"][number]) => {
    if (used >= CLAIM_FILES_MAX) return `This request already has ${CLAIM_FILES_MAX} files, the most it can have.`;
    if (!item.hasDocument || used + kept < CLAIM_FILES_MAX) return undefined;
    return `This request can have up to ${CLAIM_FILES_MAX} files, and the places left are for the items that have no document yet.`;
  };

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!request) return;
    const answers = items.filter(item => item.kind === "answer").map(item => ({ itemId: item.id, answer: textOf(item.id).trim() }));
    if (await onSend(request.id, answers)) setWritten({});
  }

  const refused = problem && (
    <p role="alert" className="text-sm text-rojo">
      {problem}
    </p>
  );

  return (
    <>
      {request && (
        <Card
          title="ARCA needs information from you"
          actions={<Badge tone="gold">Due {formatDay(request.dueDate)}</Badge>}
        >
          <form onSubmit={send} className="space-y-6">
            {canAnswer && items.some(item => item.kind === "document") && (
              <p className="rounded-2xl bg-bruma p-4 text-sm">
                Upload only documents that somebody outside your firm produced. Do not upload your firm&apos;s own work product,
                notes or privileged communications. You can send up to {CLAIM_FILES_MAX} files in all, and a file cannot be removed
                once it is uploaded.
              </p>
            )}
            <ol className="space-y-6">
              {items.map((item, index) => (
                <li key={item.id} className="flex gap-3">
                  <span className="text-sm font-semibold text-marino/70">{index + 1}.</span>
                  <div className="min-w-0 flex-1">
                    {item.kind === "answer" && canAnswer ? (
                      <LongText
                        label={item.prompt}
                        value={textOf(item.id)}
                        max={ANSWER_MAX}
                        readOnly={sending}
                        onChange={text => setWritten(current => ({ ...current, [item.id]: { prompt: item.prompt, text } }))}
                      />
                    ) : (
                      <p className="whitespace-pre-line break-words text-sm font-semibold">{item.prompt}</p>
                    )}
                    {item.kind === "document" && (
                      <div className="mt-3 space-y-3">
                        <ClaimFileList files={item.files} link={link} label={`Documents for item ${index + 1}`} />
                        {item.hasDocument && item.files.length === 0 && (
                          <p className="text-sm text-marino/70">There is already a document for this item. You can add another.</p>
                        )}
                        {canAnswer && (
                          <ClaimFileButton
                            disabled={locked || noRoom(item) !== undefined}
                            hint={noRoom(item)}
                            send={file => onUpload(file, item.id)}
                          >
                            {item.hasDocument ? "Add another document" : "Upload a document"}
                            <span className="sr-only"> for item {index + 1}</span>
                          </ClaimFileButton>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {refused}
            {canAnswer && (
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={locked || missing.length > 0} className={buttonClass.primary}>
                  {sending ? "Sending…" : "Send to ARCA"}
                </button>
                <p aria-live="polite" className="text-sm text-marino/70">
                  {missing.length > 0 && `Before you send: ${missing.join(", ")}.`}
                </p>
              </div>
            )}
          </form>
        </Card>
      )}
      {!request && refused}
      {unsent.length > 0 && (
        <Card
          title="What you wrote was not sent"
          description="ARCA no longer has this request open. Your text is here in case you want to copy it."
          actions={
            <button type="button" onClick={() => setWritten({})} className={buttonClass.secondary}>
              Discard it
            </button>
          }
        >
          <dl className="space-y-4 text-sm">
            {unsent.map(([id, { prompt, text }]) => (
              <div key={id}>
                <dt className="whitespace-pre-line break-words font-semibold">{prompt}</dt>
                <dd className="mt-1 whitespace-pre-line break-words">{text}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
    </>
  );
}
