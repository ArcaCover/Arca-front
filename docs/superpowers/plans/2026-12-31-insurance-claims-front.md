# Insurance claims: the front

> **For agentic workers:** use superpowers:subagent-driven-development or superpowers:executing-plans, task by task.

**Goal:** a firm reports a claim, follows it, answers what is asked and reads the decision; ARCA works it from its console; the bell
shows real notices. Basic layout, in the current brand.

**Spec:** `docs/design-notes/DN-15-siniestros.md` in Arca-back (§3, §4, §5, §7, §8, §9, §11). Contract: `@arca/contracts`
0.8.0-dev.1, `insurance-claims.ts`, whose comments are the rules of each field.

**Shape:** pages under `app/app/claims` and `app/app/admin/claims`, components under `components/app/claims` (firm) and
`components/app/claims-console` (ARCA). The API decides everything: a page shows the buttons in `actions` / `commands`, never a rule
of its own.

## Global constraints

- English text and code. No provisional wording on the firm's pages, nothing false.
- The firm never reads ARCA's state, a reserve, a note, a name of ARCA's staff, or anything the contract does not send it.
- The palette's tokens only, never a hex. `lucide-react` icons. The pieces of `components/app/ui` before new ones.
- Dates with `formatDay` (calendar days) and `formatMoment` / `formatMomentDay` (moments, New York) of `lib/app/claims.ts`.
- Outside `SampleGate`: claims never need a paid plan.
- Loading shows a skeleton (`components/app/ui`); a dynamic route has its `loading.tsx`; a failed read shows `LoadFailed`.
- Every control has a label, errors are `role="alert"`, dialogs are `Dialog`. No text under AA contrast (marino/65 or darker on white).
- Unsaved text survives a refused write, `claim_changed` included.

## Front before back (its own requirement)

Production's back will not have claims for a while after this ships. Until `/me` says `claimsEnabled`:

- no entry in the sidebar, the search, the Overview, Coverage, Members, Help or Settings;
- no request to `/notifications`, `/orgs/:id/claims*`, `/orgs/:id/claim-settings` or `/admin/claims*`;
- the bell stays as it is; `/app/claims*` and `/app/admin/claims*` say the page isn't available;
- `/app/coverage` no longer has the sample "Report an incident" drawer, and offers nothing in its place.

Each of these has a test.

## Review focus

1. Two clicks on Submit, or a first upload and a save at once, on `/app/claims/new`: one draft, one claim.
2. Somebody else changed the claim: nothing typed is lost, and the person is told.
3. A viewer or a member opens a claim's address: only what their `access` carries, with no broken section.
4. A person of ARCA without an organization uses the whole console.
5. A file that is refused (type, size, count), or an upload that dies half way: the reason beside the button, and it can be retried.

## Task 0: common base (done here, before the rest)

`lib/app/claims-client.ts` (one function per route), `lib/app/claims.ts` (words, dates, amounts, file checks),
`components/app/claims/useClaim.ts` (`useFirmClaim`, `useOpsClaim`), `components/app/claims/ClaimFiles.tsx` (`ClaimFileList`,
`ClaimFileButton`), `components/app/claims/fixtures.ts`, `components/app/shell/ClaimsGate.tsx`, `ClaimNotices.tsx`, `usePopover.ts`,
`useAccount` and `switchOrg` in `AppContext.tsx`, `opensClaimsConsole` and the entries in `access.ts` / `nav.ts`, the layout's frame for
ARCA's people, `listedPermissions` in `labels.ts`. Tests: `claims-shell.test.tsx`, `claims.test.ts`.

## Task 1: list and report form

**Files:** `app/app/claims/page.tsx`, `app/app/claims/new/page.tsx`, `components/app/claims/ReportForm.tsx`,
`components/app/claims/report-form.test.tsx`, `components/app/claims/claims-list.test.tsx`.

**Produces:** `ReportForm({ draft, onSubmitted }: { draft: FullClaim | null; onSubmitted: (claim: InsuredClaimView) => void })`, default
export, where `FullClaim = Extract<InsuredClaimView, { access: "full" }>`. With `draft: null` it starts one on the first save, upload or
submit, once, and puts `/app/claims/:id` in the address without leaving the form.

- List: case number or "Draft", label badge, reported or started date, and "Answer by …" with `infoDueDate`. "Report an incident" with
  `canOpen`. Empty: with `canOpen`, how to report; without a policy, that claims are reported against an issued policy; for a role that
  cannot open them, who can.
- Form (spec §3): the transparency text of the spec §3.2 above it, whole and visible; when the firm knew; whether somebody demands, its
  kind, date and document; the category, as the contract words it; up to 600 characters of what happened, with a count; one or more AI
  systems; the contact, filled with the person's email; court, regulator or other deadlines. "Save draft", "Submit report", "Discard" (withdraw).
- Submit saves first, then submits. What is missing is told beside its field, from `FnolSubmission`, and the focus goes to the first.
- Third-party without a demand: before sending, the form says it will be logged as a potential claim (`isCircumstance`).

## Task 2: a claim, for the firm

**Files:** `app/app/claims/[claimId]/page.tsx`, `loading.tsx`, `components/app/claims/ClaimPage.tsx`, `InfoAnswer.tsx`, `ConvertDialog.tsx`,
`ReviewDialog.tsx`, `WithdrawDialog.tsx`, `components/app/claims/claim-page.test.tsx`.

**Consumes:** `ReportForm` of Task 1, for a claim whose `actions` has `edit`.

- `full`: what is needed now first, then the decision's message with its last day for a review, the documents, the report, the contact,
  the timeline. `contributor`: the open request and its own files. `status`: number, label and dates.
- Answering: each item its answer or its file; the request asks for no work product of the firm (DN-15 §7). Withdrawing says it is final.
- `not_found` for somebody with several organizations says the claim may be of another one.

## Task 3: the queue

**Files:** `app/app/admin/claims/page.tsx`, `components/app/claims-console/Queue.tsx`, `Exposure.tsx`,
`components/app/claims-console/queue.test.tsx`.

- Handler, lead and platform admin: the queue by `OPS_CLAIM_QUEUES`, "Load more", flags, next deadline, assignee, "Take", and the case's
  link only with `canOpen`. Underwriter and platform admin: the exposure table. Both: two tabs.

## Task 4: the case, first half

**Files:** `app/app/admin/claims/[claimId]/page.tsx`, `loading.tsx`, `components/app/claims-console/CasePage.tsx`, `CaseHeader.tsx`,
`CaseReport.tsx`, `CaseInformation.tsx`, `CaseRecord.tsx`, `components/app/claims-console/case-page.test.tsx`.

**Consumes:** `CaseStages` of Task 5. **Produces:** the page, its tabs and `run` for it.

- Header: number, insured, state, firm's label, flags, clocks, assignee; take, assign, change policy. Report and category; narrative;
  documents; requests for information; demand; circumstance moves; notes and communications; the record: events and every move.

## Task 5: the case, second half

**Files:** `components/app/claims-console/CaseStages.tsx` and one file per stage beside it,
`components/app/claims-console/case-stages.test.tsx`.

**Produces:** `CaseStages({ claim, busy, run }: { claim: OpsClaimDetail; busy: OpsClaimCommandType | null; run: (command: OpsClaimCommand) => Promise<boolean> })`.

- Coverage checklist and reserve; investigation; decision in two steps, with the self-approval told; response; settlement; payable, with
  "Disbursement disabled — no carrier"; resolve; reopen.

## Task 6: the other pages

**Files:** `app/app/coverage/page.tsx`, `app/app/page.tsx` and the Overview's pieces, `app/app/settings/page.tsx`, `app/app/help/page.tsx`,
`components/debug/ClaimsControls.tsx`, their tests, `scripts/role-views-smoke.mjs`, `docs/copy-deck.md`.

- Coverage loses the sample drawer; with claims on, "Report an incident" beside the policy and on the Overview, for `claims.open` with a
  policy. Settings: the admins' notices switch, `org.update`. Debug panel: advance the claims clock, `DebugAdvanceClaims`.

## Task 7: check it whole

Typecheck, lint, every test, build; the mock stack in a browser at 1440 and 390 px, by role; an independent review; fixes.
`docs/ESTADO.md` and CLAUDE.md in their turn (DN-15 §11).
