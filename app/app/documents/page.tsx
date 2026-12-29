"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Download, FileText, Loader2, ShieldCheck, Upload, X } from "lucide-react";
import type { PolicyView } from "@arca/contracts";

import { SampleGate } from "@/components/app/shell/OrgNotices";
import { useAnalyses } from "@/components/app/useAnalyses";
import {
  Badge, Card, EmptyState, PageHeader, ReadOnlyNotice, RowsSkeleton, SkeletonRegion, buttonClass, formatDate, usePreview,
} from "@/components/app/ui";
import { useCan } from "@/lib/app/access";
import { downloadPolicyDeclaration } from "@/lib/app/policy-declaration";
import { policyState } from "@/lib/app/policies";
import { useOrgPolicies } from "@/lib/app/use-org-policies";
import { SAMPLE_TEMPLATES } from "@/lib/app/mock/records";

type Picked = { key: number; name: string; size: number };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Documents() {
  // Real analyses: an unpaid organization never gets here (SampleGate), so the 402 path stays the API's.
  const { analyses, error } = useAnalyses();
  const preview = usePreview();
  // Evidence speaks for the organization, so adding it follows org.update (DN-11 §6.2); every role downloads. Only the
  // debug switch brings the upload back to a role without it.
  const canUpload = useCan("org.update");

  return (
    <>
      {!canUpload && <ReadOnlyNotice>Ask an owner or admin to add evidence files.</ReadOnlyNotice>}
      <Card
        title="Reports"
        description="The PDF report of each saved analysis. The report is generated with the scan's own access token, which this workspace does not hold yet."
      >
        {error && (
          <p role="alert" className="text-sm text-rojo">
            {error}
          </p>
        )}
        {analyses === null ? (
          !error && (
            <SkeletonRegion label="Loading analyses…">
              <RowsSkeleton rows={1} action />
            </SkeletonRegion>
          )
        ) : analyses.length === 0 ? (
          <EmptyState icon={FileText} title="No analyses saved yet." description="Reports appear here once an analysis is saved." />
        ) : (
          <ul aria-label="Reports" className="divide-y divide-marino/10">
            {analyses.map(analysis => (
              <li key={analysis.scanId} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{analysis.domain}</p>
                  <p className="text-xs text-marino/60">Saved {formatDate(analysis.claimedAt)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" disabled className={buttonClass.secondary}>
                    <Download aria-hidden className="h-4 w-4" />
                    Quick Scan Report
                  </button>
                  <button type="button" disabled className={buttonClass.secondary}>
                    <Download aria-hidden className="h-4 w-4" />
                    Full Assessment Report
                  </button>
                  <Badge>Coming soon</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="mt-6" title="Firm documents" description="Templates to adapt to your firm's practice." sample>
        <ul aria-label="Firm documents" className="divide-y divide-marino/10">
          {SAMPLE_TEMPLATES.map(doc => (
            <li key={doc.id} className="flex flex-wrap items-center gap-3 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-bruma">
                <FileText aria-hidden className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{doc.name}</p>
                <p className="text-xs text-marino/60">
                  {doc.description} Updated {formatDate(doc.updated)}.
                </p>
              </div>
              <button
                type="button"
                aria-label={`Download ${doc.name}`}
                onClick={() => preview("Templates download once the document library is connected.")}
                className={buttonClass.secondary}
              >
                <Download aria-hidden className="h-4 w-4" />
                Download
              </button>
            </li>
          ))}
        </ul>
      </Card>

      {canUpload && <EvidenceZone />}
    </>
  );
}

// Files stay in the browser: only their name and size are kept, the contents are never read.
function EvidenceZone() {
  const [files, setFiles] = useState<Picked[]>([]);
  const next = useRef(0);

  function add(list: FileList | null) {
    if (!list) return;
    const picked = [...list].map(file => {
      next.current += 1;
      return { key: next.current, name: file.name, size: file.size };
    });
    setFiles(current => [...current, ...picked]);
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    add(event.target.files);
    // Cleared so picking the same file again still fires a change.
    event.target.value = "";
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    add(event.dataTransfer.files);
  }

  return (
    <Card
      className="mt-6"
      title="Evidence"
      description="Policies, training records or review checklists that support your answers."
      actions={<Badge>Not uploaded: preview only</Badge>}
    >
      <label
        onDragOver={event => event.preventDefault()}
        onDrop={onDrop}
        className="flex cursor-pointer flex-col items-center rounded-3xl border border-dashed border-marino/25 px-6 py-8 text-center focus-within:outline-2 focus-within:outline-cielo hover:bg-bruma/50"
      >
        <Upload aria-hidden className="h-5 w-5" />
        <span className="mt-2 text-sm font-semibold">Add evidence files</span>
        <span className="mt-1 text-xs text-marino/60">Drop files here or choose them. Nothing leaves your browser.</span>
        <input type="file" multiple onChange={onChange} className="sr-only" />
      </label>
      {files.length > 0 && (
        <ul aria-label="Picked files" className="mt-4 divide-y divide-marino/10">
          {files.map(file => (
            <li key={file.key} className="flex items-center gap-3 py-2">
              <FileText aria-hidden className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
              <span className="text-xs text-marino/60">{formatSize(file.size)}</span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setFiles(current => current.filter(item => item.key !== file.key))}
                className={buttonClass.ghost}
              >
                <X aria-hidden className="h-4 w-4" />
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const STATE_LABEL = { active: "Active", upcoming: "Issued", expired: "Ended" } as const;

// The declaration of each policy the organization bought. Outside the sample gate, like /app/coverage: the policies need no paid
// access, so an ended policy's declaration can still be downloaded.
function PolicyDocuments() {
  const { policies, error } = useOrgPolicies();
  if (!error && (!policies || policies.length === 0)) return null;
  return (
    <Card className="mb-6" title="Policy" description="The declaration of your policy: the insured firm, the limit, the premium and the period.">
      {error ? (
        <p role="alert" className="text-sm text-rojo">
          {error}
        </p>
      ) : (
        <ul aria-label="Policy documents" className="divide-y divide-marino/10">
          {policies?.map(policy => <DeclarationRow key={policy.policyId} policy={policy} />)}
        </ul>
      )}
    </Card>
  );
}

function DeclarationRow({ policy }: { policy: PolicyView }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      await downloadPolicyDeclaration(policy);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-bruma">
        <ShieldCheck aria-hidden className="h-4 w-4" />
      </span>
      {/* At least 12rem wide, so on a phone the button drops to its own line instead of splitting the policy number. */}
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-sm font-semibold">Policy declaration</p>
        <p className="text-xs text-marino/60">
          {policy.policyNumber} · {STATE_LABEL[policyState(policy)]}
        </p>
        {failed && (
          <p role="alert" className="mt-1 text-xs text-rojo">
            We could not create the PDF. Please try again.
          </p>
        )}
      </div>
      <button type="button" onClick={download} disabled={busy} aria-busy={busy} className={buttonClass.secondary}>
        {busy ? <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> : <Download aria-hidden className="h-4 w-4" />}
        Download PDF
      </button>
    </li>
  );
}

export default function DocumentsPage() {
  return (
    <>
      <PageHeader eyebrow="Documents" title="Reports and documents" description="Your policy, analysis reports, firm templates and evidence." />
      <PolicyDocuments />
      <SampleGate feature="documents">
        <Documents />
      </SampleGate>
    </>
  );
}
