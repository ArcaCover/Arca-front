"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import {
  CLAIM_AI_SYSTEMS_MAX, CLAIM_DEADLINES_MAX, CLAIM_DEADLINE_KINDS, CLAIM_FILES_MAX, DEMAND_KINDS, EMPTY_FNOL, FnolDraft, FnolSubmission,
  INCIDENT_CATEGORIES, INCIDENT_CATEGORY_CODES, isCircumstance,
  type ClaimDeadlineKind, type ClaimDocumentView, type DemandKind, type InsuredClaimView,
} from "@arca/contracts";

import { useApp, useFailure } from "@/components/app/AppContext";
import { ClaimFileButton, ClaimFileList } from "@/components/app/claims/ClaimFiles";
import { CLAIM_CHANGED } from "@/components/app/claims/useClaim";
import { Card, Dialog, PageHeader, buttonClass, inputClass } from "@/components/app/ui";
import { ApiError } from "@/lib/api/client";
import { DEADLINE_LABEL, DEMAND_LABEL } from "@/lib/app/claims";
import {
  claimDocumentLink, getClaim, removeClaimDocument, saveReport, startClaim, submitClaim, uploadClaimDocument, withdrawClaim,
} from "@/lib/app/claims-client";
import { policyToday } from "@/lib/app/policies";

export type FullClaim = Extract<InsuredClaimView, { access: "full" }>;

/** Word for word from the process spec (§3.2): what the firm is told before it writes anything. */
const TRANSPARENCY =
  "What you report here is stored securely and used only to handle your claim. We keep claim records for the life of your policy plus " +
  "applicable legal retention periods. If we receive a valid court order or subpoena, we may be legally required to disclose records — " +
  "we'll notify you first where the law allows.";

const DESCRIPTION_MAX = 600;

/** What to say about a field the contract refuses, by its path in the report without the row's number. */
const PROBLEM: Record<string, string> = {
  awarenessDate: "Enter the day your firm first knew.",
  "demand.exists": "Choose yes or no.",
  "demand.kind": "Choose what you received.",
  "demand.receivedDate": "Enter the day you received it.",
  incidentCategory: "Choose the one that fits best.",
  shortDescription: "Write what happened, in a few sentences.",
  "aiSystems.vendor": "Enter the company that makes it.",
  "aiSystems.tool": "Enter the name of the system.",
  "contact.name": "Enter the person's name.",
  "contact.email": "Enter an email address, such as name@firm.com.",
  "contact.phone": "Enter a phone number with its area code, using digits only or with + ( ) - and spaces.",
  "deadlines.kind": "Choose who set it.",
  "deadlines.date": "Enter the date.",
};

/** What keeps the report from being saved or, when `sending`, from being submitted: a sentence by the path of each field. */
function problemsOf(
  report: FnolDraft, documents: ClaimDocumentView[], { sending, today }: { sending: boolean; today: string },
): Record<string, string> {
  const found: Record<string, string> = {};
  for (const { path } of (sending ? FnolSubmission : FnolDraft).safeParse(report).error?.issues ?? []) {
    found[path.join(".")] = PROBLEM[path.filter(part => typeof part === "string").join(".")] ?? "Check this answer.";
  }
  if (report.shortDescription.trim().length > DESCRIPTION_MAX) found.shortDescription = `Shorten it to ${DESCRIPTION_MAX} characters.`;
  if (!sending) return found;
  const future = "This day is in the future. Enter today or an earlier day.";
  if (report.awarenessDate && report.awarenessDate > today) found.awarenessDate = future;
  if (report.demand.receivedDate && report.demand.receivedDate > today) found["demand.receivedDate"] = future;
  if (report.demand.exists && !documents.some(document => document.purpose === "demand")) {
    found["demand.documents"] = "Upload at least one document of the demand.";
  }
  return found;
}

/** The report as it goes out. The kind and the day of a demand stay in their boxes when the answer turns to no, but are not sent. */
const outgoing = (report: FnolDraft): FnolDraft =>
  report.demand.exists ? report : { ...report, demand: { exists: report.demand.exists, kind: null, receivedDate: null } };

/** A stored report as the form shows it: a row to write the first AI system in, and the person's own email until they put another. */
const shown = (report: FnolDraft, email: string): FnolDraft => ({
  ...report,
  aiSystems: report.aiSystems.length > 0 ? report.aiSystems : [{ vendor: "", tool: "", version: null }],
  contact: { ...report.contact, email: report.contact.email || email },
});

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Somebody else saved the draft: their report, except for the answers that were being changed here. */
function merge(before: FnolDraft, typed: FnolDraft, theirs: FnolDraft): FnolDraft {
  const changed = Object.entries(typed).filter(([key, value]) => !same(value, before[key as keyof FnolDraft]));
  return { ...theirs, ...Object.fromEntries(changed) };
}

/** Only somebody who lost their role while the form was open gets another kind of answer. */
function full(claim: InsuredClaimView): FullClaim {
  if (claim.access !== "full") throw new ApiError("forbidden", "Your role no longer lets you edit this report.");
  return claim;
}

type Write = "save" | "submit" | "discard";

/**
 * The first report of an incident, new or a draft (DN-15 §4, spec §3). A new one becomes a draft on the first save, upload or submit,
 * and its address goes in the bar without leaving the form. `draft` is only read when the form appears: from then on the form holds the
 * claim itself, so nothing that arrives later touches what is being typed.
 */
export default function ReportForm({
  draft, onSubmitted,
}: { draft: FullClaim | null; onSubmitted: (claim: InsuredClaimView) => void }) {
  const { me, org } = useApp();
  const router = useRouter();
  const fail = useFailure();
  const base = useId();
  const email = me.user.email;

  // The claim as last read or written, with the report the API holds. The ref is what the writes read: two of them can start before a
  // render, and each has to go out with the revision the one before it answered.
  const [stored, setStored] = useState(() => ({ claim: draft, report: shown(draft?.report ?? EMPTY_FNOL, email) }));
  const latest = useRef(stored);
  const [report, setReport] = useState(stored.report);
  const [documents, setDocuments] = useState<ClaimDocumentView[]>(draft?.documents ?? []);

  const [busy, setBusy] = useState<Write | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // From the first try to submit on, what is missing is marked, and each mark goes away as its field is filled.
  const [checked, setChecked] = useState(false);
  const [today, setToday] = useState(() => policyToday());
  const [discarding, setDiscarding] = useState(false);
  const closeDialog = useCallback(() => setDiscarding(false), []);

  const writing = useRef(false);
  const creating = useRef<Promise<FullClaim> | null>(null);
  const moving = useRef(0);
  const reads = useRef(0);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Where the focus goes after the next render, as a selector inside the form: a mark or a row that is not drawn yet.
  const root = useRef<HTMLFormElement>(null);
  const [focus, setFocus] = useState<{ on: string } | null>(null);
  useEffect(() => {
    if (focus) root.current?.querySelector(focus.on)?.querySelector<HTMLElement>("input, select, textarea, button")?.focus();
  }, [focus]);

  const { claim } = stored;
  const can = (action: FullClaim["actions"][number]) => claim === null || claim.actions.includes(action);
  // Nothing to mark, or to lose, once somebody else submitted it.
  const problems = can("edit") ? problemsOf(outgoing(report), documents, { sending: checked, today }) : {};
  const dirty = can("edit") && !same(outgoing(report), stored.report);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function store(next: FullClaim, held: FnolDraft) {
    latest.current = { claim: next, report: held };
    setStored(latest.current);
  }

  function change(patch: Partial<FnolDraft>) {
    setSaved(false);
    setReport(current => ({ ...current, ...patch }));
  }

  /** The draft, started once however many things need it at the same time. One that could not be started can be tried again. */
  function ensureDraft(): Promise<FullClaim> {
    if (latest.current.claim) return Promise.resolve(latest.current.claim);
    creating.current ??= startClaim(org.id).then(
      answer => {
        const started = full(answer);
        store(started, latest.current.report);
        // A reload opens the draft. This page stays: the router only learns the new address.
        if (mounted.current) window.history.replaceState(null, "", `/app/claims/${started.id}`);
        return started;
      },
      (cause: unknown) => {
        creating.current = null;
        throw cause;
      },
    );
    return creating.current;
  }

  /** Reads the claim for its documents alone: its revision may be somebody else's change, which the next write has to run into. */
  async function readDocuments(claimId: string) {
    const turn = ++reads.current;
    const answer = await getClaim(org.id, claimId).catch(() => null);
    if (answer?.access === "full" && turn === reads.current) setDocuments(answer.documents);
  }

  /** A file going up or coming off. What it throws is told beside the file. */
  async function moveFile(work: () => Promise<void>) {
    moving.current += 1;
    try {
      await work();
    } catch (cause) {
      fail(cause);
      throw cause;
    } finally {
      moving.current -= 1;
    }
  }

  const upload = (file: File) =>
    moveFile(async () => {
      const { id } = await ensureDraft();
      const receipt = await uploadClaimDocument(org.id, id, file, { purpose: "demand" });
      // Shown from the receipt first: the file is up even if the read after it fails, and nobody should send it twice.
      setDocuments(current => [...current, { ...receipt, purpose: "demand", uploadedBy: email, available: true }]);
      await readDocuments(id);
    });

  const remove = (documentId: string) =>
    moveFile(async () => {
      const { id } = await ensureDraft();
      await removeClaimDocument(org.id, id, documentId);
      setDocuments(current => current.filter(document => document.id !== documentId));
      await readDocuments(id);
    });

  /** One write at a time. `work` answers whether the form is done with, and then its buttons stay busy until the page changes. */
  async function write(name: Write, work: () => Promise<boolean>) {
    // A ref, since a second click can come before the first one's render.
    if (writing.current) return;
    writing.current = true;
    setBusy(name);
    setRefusal(null);
    setSaved(false);
    try {
      if (await work()) return;
    } catch (cause) {
      setRefusal(await explain(cause));
      setDiscarding(false);
    }
    writing.current = false;
    setBusy(null);
  }

  async function explain(cause: unknown): Promise<string | null> {
    const code = cause instanceof ApiError ? cause.code : null;
    const held = latest.current;
    if (code === "claim_changed" && held.claim) {
      try {
        const now = full(await getClaim(org.id, held.claim.id));
        const theirs = shown(now.report, email);
        store(now, theirs);
        setReport(typed => merge(held.report, typed, theirs));
        reads.current += 1;
        setDocuments(now.documents);
        if (now.actions.includes("edit")) return `${CLAIM_CHANGED} What you typed is still here.`;
        return `This report was already ${now.reportedAt ? "submitted" : "discarded"}, so it can't be changed here.`;
      } catch (failure) {
        return fail(failure);
      }
    }
    if (code === "claim_incomplete" && held.claim) {
      // The API names the fields by their paths. The one thing it can know better is the documents.
      await readDocuments(held.claim.id);
      return "ARCA could not take the report as it is. Check your answers and the documents, and submit it again.";
    }
    return fail(cause);
  }

  async function put(): Promise<FullClaim> {
    const mine = outgoing(report);
    const { id } = await ensureDraft();
    const answer = full(await saveReport(org.id, id, latest.current.claim!.revision, mine));
    store(answer, mine);
    return answer;
  }

  function save() {
    if (Object.keys(problemsOf(outgoing(report), documents, { sending: false, today })).length > 0) {
      setFocus({ on: "[data-problem]" });
      return;
    }
    void write("save", async () => {
      await put();
      setSaved(true);
      return false;
    });
  }

  function submit() {
    if (moving.current > 0) {
      setRefusal("A document is still on its way. Submit the report once it is done.");
      return;
    }
    // Again, since the form may have been open past midnight.
    const now = policyToday();
    setToday(now);
    setChecked(true);
    if (Object.keys(problemsOf(outgoing(report), documents, { sending: true, today: now })).length > 0) {
      setRefusal(null);
      setFocus({ on: "[data-problem]" });
      return;
    }
    void write("submit", async () => {
      const { id, revision } = await put();
      const sent = await submitClaim(org.id, id, revision);
      if (mounted.current) onSubmitted(sent);
      return true;
    });
  }

  const discard = () =>
    void write("discard", async () => {
      const { id, revision } = latest.current.claim!;
      await withdrawClaim(org.id, id, revision);
      if (mounted.current) router.push("/app/claims");
      return true;
    });

  /** What a control needs to be named, described and marked. `hint` says it has a line under its label. */
  const wire = (path: string, hint = false) => ({
    id: `${base}-${path}`,
    "aria-invalid": problems[path] !== undefined,
    "aria-describedby":
      [hint && `${base}-${path}-hint`, problems[path] && `${base}-${path}-problem`].filter(Boolean).join(" ") || undefined,
  });
  const answer = (path: string) => ({ id: `${base}-${path}`, problem: problems[path] });

  const { demand, contact, aiSystems, deadlines } = report;
  const changeSystem = (index: number, patch: Partial<FnolDraft["aiSystems"][number]>) =>
    change({ aiSystems: aiSystems.map((system, at) => (at === index ? { ...system, ...patch } : system)) });
  const changeDeadline = (index: number, patch: Partial<FnolDraft["deadlines"][number]>) =>
    change({ deadlines: deadlines.map((deadline, at) => (at === index ? { ...deadline, ...patch } : deadline)) });

  const length = report.shortDescription.trim().length;
  const left = DESCRIPTION_MAX - length;
  const potential = report.incidentCategory !== null && demand.exists !== null
    && isCircumstance({ incidentCategory: report.incidentCategory, demand: { exists: demand.exists } });
  const fullOfFiles = documents.length >= CLAIM_FILES_MAX;

  return (
    <>
      <PageHeader title="Report an incident" />
      <p className="mb-6 max-w-3xl rounded-2xl bg-bruma p-4 text-sm">{TRANSPARENCY}</p>
      {/* No submit button inside, so Enter in a box never sends a report that is still being written. */}
      <form ref={root} noValidate onSubmit={event => event.preventDefault()} className="max-w-3xl text-sm">
        <fieldset disabled={busy === "submit" || busy === "discard"} className="min-w-0 space-y-6">
          <Card title="What happened" description="Everything is needed to submit the report, except what says it is optional.">
            <div className="space-y-6">
              <Answer {...answer("awarenessDate")} label="When did your firm first know about it?">
                <input
                  {...wire("awarenessDate")}
                  type="date"
                  max={today}
                  value={report.awarenessDate ?? ""}
                  onChange={event => change({ awarenessDate: event.target.value || null })}
                  className={`${inputClass} sm:w-56`}
                />
              </Answer>
              <Choices {...answer("incidentCategory")} legend="Which of these describes it best?">
                {INCIDENT_CATEGORY_CODES.map(code => (
                  <Choice
                    key={code}
                    name={`${base}-incidentCategory`}
                    checked={report.incidentCategory === code}
                    onChange={() => change({ incidentCategory: code })}
                  >
                    {INCIDENT_CATEGORIES[code].label}
                  </Choice>
                ))}
              </Choices>
              <Answer
                {...answer("shortDescription")}
                label="What happened?"
                hint={`A few sentences, up to ${DESCRIPTION_MAX} characters. If ARCA needs the details, it asks for them later.`}
              >
                <textarea
                  {...wire("shortDescription", true)}
                  rows={5}
                  value={report.shortDescription}
                  onChange={event => change({ shortDescription: event.target.value })}
                  className={inputClass}
                />
                <p aria-hidden className={`mt-1 text-xs ${left < 0 ? "text-rojo" : "text-marino/65"}`}>
                  {length} of {DESCRIPTION_MAX} characters
                </p>
                {/* Read out only when it crosses one of these, not on every key. */}
                <p role="status" className="sr-only">
                  {left < 0 ? `Over the limit of ${DESCRIPTION_MAX} characters`
                    : left <= 20 ? "20 characters left or fewer"
                    : left <= 100 ? "100 characters left or fewer" : ""}
                </p>
              </Answer>
            </div>
          </Card>

          <Card title="The demand">
            <div className="space-y-6">
              <Choices
                {...answer("demand.exists")}
                legend="Has somebody made a demand against your firm?"
                hint="A demand letter, a lawsuit, a regulator's notice or a bar complaint."
              >
                {[true, false].map(exists => (
                  <Choice
                    key={String(exists)}
                    name={`${base}-demand.exists`}
                    checked={demand.exists === exists}
                    onChange={() => change({ demand: { ...demand, exists } })}
                  >
                    {exists ? "Yes" : "No"}
                  </Choice>
                ))}
              </Choices>
              {demand.exists && (
                <div className="grid gap-6 sm:grid-cols-2">
                  <Answer {...answer("demand.kind")} label="What did you receive?">
                    <select
                      {...wire("demand.kind")}
                      value={demand.kind ?? ""}
                      onChange={event => change({ demand: { ...demand, kind: (event.target.value || null) as DemandKind | null } })}
                      className={inputClass}
                    >
                      <option value="">Choose one</option>
                      {DEMAND_KINDS.map(kind => (
                        <option key={kind} value={kind}>
                          {DEMAND_LABEL[kind]}
                        </option>
                      ))}
                    </select>
                  </Answer>
                  <Answer {...answer("demand.receivedDate")} label="When did you receive it?">
                    <input
                      {...wire("demand.receivedDate")}
                      type="date"
                      max={today}
                      value={demand.receivedDate ?? ""}
                      onChange={event => change({ demand: { ...demand, receivedDate: event.target.value || null } })}
                      className={inputClass}
                    />
                  </Answer>
                </div>
              )}
              {/* Files uploaded before the answer turned to no are still the draft's, so they stay in sight. */}
              {(demand.exists || documents.length > 0) && (
                <div data-problem={problems["demand.documents"] && ""} className="space-y-3">
                  <h3 className="font-semibold">Documents of the demand</h3>
                  {demand.exists ? (
                    <p className="text-marino/70">
                      Upload what the other side sent you. Do not upload your firm&apos;s own work product, notes or privileged
                      communications.
                    </p>
                  ) : (
                    <p className="text-marino/70">These files stay with your report unless you remove them.</p>
                  )}
                  <ClaimFileList
                    files={documents.map(document => ({ ...document, by: document.uploadedBy }))}
                    link={id => claimDocumentLink(org.id, stored.claim!.id, id)}
                    onRemove={can("edit") ? remove : undefined}
                    label="Documents of the demand"
                  />
                  {demand.exists && can("edit") && (
                    <ClaimFileButton
                      send={upload}
                      disabled={fullOfFiles}
                      hint={fullOfFiles ? `This report has ${CLAIM_FILES_MAX} files, the most it can have.` : undefined}
                    >
                      {documents.length > 0 ? "Add another document" : "Upload a document"}
                    </ClaimFileButton>
                  )}
                  <Problem id={`${base}-demand.documents`}>{problems["demand.documents"]}</Problem>
                </div>
              )}
            </div>
          </Card>

          <Card title="AI systems" description="The ones that had a part in it.">
            <div className="space-y-6">
              {aiSystems.map((system, index) => (
                <div key={index} role="group" aria-label={`AI system ${index + 1}`} data-row={`system-${index}`}>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Answer {...answer(`aiSystems.${index}.vendor`)} label="Company">
                      <input
                        {...wire(`aiSystems.${index}.vendor`)}
                        maxLength={120}
                        value={system.vendor}
                        onChange={event => changeSystem(index, { vendor: event.target.value })}
                        className={inputClass}
                      />
                    </Answer>
                    <Answer {...answer(`aiSystems.${index}.tool`)} label="System">
                      <input
                        {...wire(`aiSystems.${index}.tool`)}
                        maxLength={120}
                        value={system.tool}
                        onChange={event => changeSystem(index, { tool: event.target.value })}
                        className={inputClass}
                      />
                    </Answer>
                    <Answer {...answer(`aiSystems.${index}.version`)} label="Version (optional)">
                      <input
                        {...wire(`aiSystems.${index}.version`)}
                        maxLength={60}
                        value={system.version ?? ""}
                        onChange={event => changeSystem(index, { version: event.target.value || null })}
                        className={inputClass}
                      />
                    </Answer>
                  </div>
                  {aiSystems.length > 1 && (
                    <RemoveRow
                      name={`AI system ${index + 1}`}
                      onClick={() => {
                        change({ aiSystems: aiSystems.filter((_, at) => at !== index) });
                        setFocus({ on: '[data-add="system"]' });
                      }}
                    />
                  )}
                </div>
              ))}
              {aiSystems.length < CLAIM_AI_SYSTEMS_MAX && (
                <AddRow
                  name="system"
                  onClick={() => {
                    change({ aiSystems: [...aiSystems, { vendor: "", tool: "", version: null }] });
                    setFocus({ on: `[data-row="system-${aiSystems.length}"]` });
                  }}
                >
                  Add another AI system
                </AddRow>
              )}
            </div>
          </Card>

          <Card
            title="Deadlines (optional)"
            description="Add every date a court, a regulator or somebody else has given you to answer or act."
          >
            <div className="space-y-6">
              {deadlines.map((deadline, index) => (
                <div key={index} role="group" aria-label={`Deadline ${index + 1}`} data-row={`deadline-${index}`}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Answer {...answer(`deadlines.${index}.kind`)} label="Set by">
                      <select
                        {...wire(`deadlines.${index}.kind`)}
                        value={deadline.kind ?? ""}
                        onChange={event => changeDeadline(index, { kind: (event.target.value || null) as ClaimDeadlineKind | null })}
                        className={inputClass}
                      >
                        <option value="">Choose one</option>
                        {CLAIM_DEADLINE_KINDS.map(kind => (
                          <option key={kind} value={kind}>
                            {DEADLINE_LABEL[kind]}
                          </option>
                        ))}
                      </select>
                    </Answer>
                    <Answer {...answer(`deadlines.${index}.date`)} label="Date">
                      <input
                        {...wire(`deadlines.${index}.date`)}
                        type="date"
                        // Without it the browser takes a year of six digits.
                        max="9999-12-31"
                        value={deadline.date ?? ""}
                        onChange={event => changeDeadline(index, { date: event.target.value || null })}
                        className={inputClass}
                      />
                    </Answer>
                  </div>
                  <RemoveRow
                    name={`deadline ${index + 1}`}
                    onClick={() => {
                      change({ deadlines: deadlines.filter((_, at) => at !== index) });
                      setFocus({ on: '[data-add="deadline"]' });
                    }}
                  />
                </div>
              ))}
              {deadlines.length < CLAIM_DEADLINES_MAX && (
                <AddRow
                  name="deadline"
                  onClick={() => {
                    change({ deadlines: [...deadlines, { kind: null, date: null }] });
                    setFocus({ on: `[data-row="deadline-${deadlines.length}"]` });
                  }}
                >
                  Add a deadline
                </AddRow>
              )}
            </div>
          </Card>

          <Card
            title="Contact"
            description="ARCA writes to this person about the claim. Being the contact does not let them open it here."
          >
            <div className="grid gap-6 sm:grid-cols-2">
              <Answer {...answer("contact.name")} label="Name">
                <input
                  {...wire("contact.name")}
                  autoComplete="name"
                  maxLength={120}
                  value={contact.name}
                  onChange={event => change({ contact: { ...contact, name: event.target.value } })}
                  className={inputClass}
                />
              </Answer>
              <Answer {...answer("contact.email")} label="Email">
                <input
                  {...wire("contact.email")}
                  type="email"
                  autoComplete="email"
                  maxLength={320}
                  value={contact.email}
                  onChange={event => change({ contact: { ...contact, email: event.target.value } })}
                  className={inputClass}
                />
              </Answer>
              <Answer {...answer("contact.phone")} label="Phone">
                <input
                  {...wire("contact.phone")}
                  type="tel"
                  autoComplete="tel"
                  maxLength={20}
                  value={contact.phone}
                  onChange={event => change({ contact: { ...contact, phone: event.target.value } })}
                  className={inputClass}
                />
              </Answer>
            </div>
          </Card>
        </fieldset>

        <div className="mt-6 space-y-4">
          <div role="status">
            {potential && (
              <p className="rounded-2xl bg-bruma p-4">
                Nobody has made a demand yet, so this will be logged as a potential claim. Nothing else is needed from you now. If somebody
                makes a demand later, you can convert it into an active claim from its page.
              </p>
            )}
            {saved && !dirty && <p>Your draft is saved. You can finish it later from the list of claims.</p>}
          </div>
          {refusal && (
            <p role="alert" className="text-rojo">
              {refusal}
            </p>
          )}
          {checked && Object.keys(problems).length > 0 && (
            <p role="alert" className="text-rojo">
              The report can&apos;t be submitted yet. What is missing or has to change is marked above.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {can("submit") && (
              <WriteButton look="primary" busy={busy} onClick={submit}>
                {busy === "submit" ? "Submitting…" : "Submit report"}
              </WriteButton>
            )}
            {can("edit") && (
              <WriteButton look="secondary" busy={busy} onClick={save}>
                {busy === "save" ? "Saving…" : "Save draft"}
              </WriteButton>
            )}
            {/* A report already submitted is withdrawn from its own page, which says what that means. */}
            {claim && can("edit") && can("withdraw") && (
              <WriteButton look="danger" busy={busy} onClick={() => setDiscarding(true)}>
                Discard draft
              </WriteButton>
            )}
            {/* Loaded whole: on the claim's own page, this is already its address. */}
            {claim && !can("edit") && (
              <a href={`/app/claims/${claim.id}`} className={buttonClass.secondary}>
                Open the claim
              </a>
            )}
          </div>
        </div>
      </form>

      <Dialog
        open={discarding}
        onClose={closeDialog}
        title="Discard this draft?"
        footer={
          <>
            <button type="button" onClick={closeDialog} className={buttonClass.secondary}>
              Keep the draft
            </button>
            <WriteButton look="danger" busy={busy} onClick={discard}>
              {busy === "discard" ? "Discarding…" : "Discard draft"}
            </WriteButton>
          </>
        }
      >
        <p>
          This report will not be submitted, and the draft can&apos;t be opened to edit again. You can start another one at any time.
        </p>
      </Dialog>
    </>
  );
}

/** Kept focusable while a write is under way, so the keyboard does not lose its place; the form itself takes one write at a time. */
function WriteButton({
  look, busy, onClick, children,
}: { look: keyof typeof buttonClass; busy: Write | null; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-disabled={busy !== null}
      onClick={busy ? undefined : onClick}
      className={`${buttonClass[look]} aria-disabled:cursor-not-allowed aria-disabled:opacity-55`}
    >
      {children}
    </button>
  );
}

function Problem({ id, children }: { id: string; children: string | undefined }) {
  return children ? (
    <p id={`${id}-problem`} className="mt-1 text-xs font-semibold text-rojo">
      {children}
    </p>
  ) : null;
}

/** One labelled control. Its problem describes it, and is read when the focus reaches it. */
function Answer({
  id, label, hint, problem, children,
}: { id: string; label: string; hint?: string; problem: string | undefined; children: ReactNode }) {
  return (
    <div data-problem={problem && ""} className="min-w-0">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-marino/70">
          {hint}
        </p>
      )}
      {children}
      <Problem id={id}>{problem}</Problem>
    </div>
  );
}

/** A question answered with one of several options. */
function Choices({
  id, legend, hint, problem, children,
}: { id: string; legend: string; hint?: string; problem: string | undefined; children: ReactNode }) {
  return (
    <fieldset
      role="radiogroup"
      data-problem={problem && ""}
      aria-invalid={problem !== undefined}
      aria-describedby={[hint && `${id}-hint`, problem && `${id}-problem`].filter(Boolean).join(" ") || undefined}
      className="min-w-0"
    >
      <legend className="font-semibold">{legend}</legend>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-marino/70">
          {hint}
        </p>
      )}
      <div className="mt-2 space-y-2">{children}</div>
      <Problem id={id}>{problem}</Problem>
    </fieldset>
  );
}

function Choice({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex items-start gap-2">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-0.5 h-4 w-4 shrink-0 accent-marino" />
      {children}
    </label>
  );
}

function AddRow({ name, onClick, children }: { name: string; onClick: () => void; children: ReactNode }) {
  return (
    <div data-add={name}>
      <button type="button" onClick={onClick} className={buttonClass.secondary}>
        <Plus aria-hidden className="h-4 w-4" />
        {children}
      </button>
    </div>
  );
}

function RemoveRow({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={`Remove ${name}`} onClick={onClick} className={`${buttonClass.ghost} mt-2`}>
      <X aria-hidden className="h-4 w-4" />
      Remove
    </button>
  );
}
