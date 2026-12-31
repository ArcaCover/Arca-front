"use client";

import { useId, useState, type ReactNode } from "react";
import { FileText, Paperclip, X } from "lucide-react";
import { CLAIM_FILE_TYPES, type ClaimDocumentLink, type ClaimFileType } from "@arca/contracts";

import { buttonClass } from "@/components/app/ui";
import { ApiError } from "@/lib/api/client";
import { CLAIM_FILE_ACCEPT, CLAIM_FILE_HINT, claimFileProblem, formatBytes, formatMomentDay } from "@/lib/app/claims";

// The files of a claim, on either side. A document opens through an address asked for at that moment, which works for minutes and
// is recorded (DN-15 §7): no page holds one, and no list asks for one in advance.

const messageOf = (cause: unknown) => (cause instanceof ApiError ? cause.message : "Something went wrong. Please try again.");

export type FileRow = {
  id: string;
  name: string;
  contentType: ClaimFileType;
  sizeBytes: number;
  uploadedAt: string;
  /** Who sent it, when the reader may know. */
  by?: string | null;
  /** False once the retention period took the file; the record stays. */
  available?: boolean;
};

/**
 * A list of documents. `link` asks for the address of one and makes its name a button; without it the names are only read, as for a
 * member, who may not open them. `onRemove` is for a draft's.
 */
export function ClaimFileList({
  files, link, onRemove, label,
}: { files: FileRow[]; link?: (id: string) => Promise<ClaimDocumentLink>; onRemove?: (id: string) => Promise<void>; label: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function run(id: string, work: () => Promise<void>) {
    setBusy(id);
    setProblem(null);
    try {
      await work();
    } catch (cause) {
      setProblem(messageOf(cause));
    } finally {
      setBusy(null);
    }
  }

  function openFile(id: string) {
    // The tab opens with the click, before the address arrives: a browser blocks one opened later.
    const tab = window.open("", "_blank");
    void run(id, async () => {
      try {
        const { url } = await link!(id);
        if (tab) {
          tab.opener = null;
          tab.location.href = url;
        } else {
          window.location.assign(url);
        }
      } catch (cause) {
        tab?.close();
        throw cause;
      }
    });
  }

  if (files.length === 0) return null;
  return (
    <div>
      <ul aria-label={label} className="space-y-2">
        {files.map(file => {
          const gone = file.available === false;
          return (
            <li key={file.id} className="flex items-center gap-3 rounded-2xl border border-marino/10 px-3 py-2">
              <FileText aria-hidden className="h-4 w-4 shrink-0 text-marino/60" />
              <div className="min-w-0 flex-1">
                {link && !gone ? (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => openFile(file.id)}
                    className="block max-w-full truncate text-left text-sm font-semibold underline-offset-4 hover:underline disabled:opacity-55"
                  >
                    {file.name}
                  </button>
                ) : (
                  <p className="truncate text-sm font-semibold">{file.name}</p>
                )}
                <p className="text-xs text-marino/65">
                  {CLAIM_FILE_TYPES[file.contentType]} · {formatBytes(file.sizeBytes)} · {formatMomentDay(file.uploadedAt)}
                  {file.by && ` · ${file.by}`}
                  {gone && " · Removed at the end of its retention period"}
                </p>
              </div>
              {onRemove && (
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  disabled={busy !== null}
                  onClick={() => void run(file.id, () => onRemove(file.id))}
                  className="rounded-full p-1.5 hover:bg-marino/5 disabled:opacity-55"
                >
                  <X aria-hidden className="h-4 w-4" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-rojo">
          {problem}
        </p>
      )}
    </div>
  );
}

/**
 * The button that sends one file as soon as it is chosen. `send` uploads it and shows the claim with it; what it throws is told here.
 */
export function ClaimFileButton({
  children, send, disabled = false, hint = CLAIM_FILE_HINT,
}: { children: ReactNode; send: (file: File) => Promise<void>; disabled?: boolean; hint?: ReactNode }) {
  const id = useId();
  const [sending, setSending] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    const refused = claimFileProblem(file);
    setProblem(refused);
    if (refused) return;
    setSending(file.name);
    try {
      await send(file);
    } catch (cause) {
      setProblem(messageOf(cause));
    } finally {
      setSending(null);
    }
  }

  return (
    <div>
      <input
        id={id}
        type="file"
        accept={CLAIM_FILE_ACCEPT}
        disabled={disabled || sending !== null}
        aria-describedby={`${id}-hint`}
        className="peer sr-only"
        onChange={event => {
          const file = event.target.files?.[0];
          // Emptied, so choosing the same file again after a refusal is a change too.
          event.target.value = "";
          void choose(file);
        }}
      />
      <label
        htmlFor={id}
        className={`${buttonClass.secondary} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-cielo peer-disabled:cursor-not-allowed peer-disabled:opacity-55`}
      >
        <Paperclip aria-hidden className="h-4 w-4" />
        {children}
      </label>
      <p id={`${id}-hint`} className="mt-2 text-xs text-marino/65">
        {hint}
      </p>
      {sending && (
        <p role="status" className="mt-2 text-sm">
          Uploading {sending}…
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-2 text-sm text-rojo">
          {problem}
        </p>
      )}
    </div>
  );
}
