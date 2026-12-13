"use client";

import { Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, ChevronDown, Download, Info, Loader2, MinusCircle } from "lucide-react";

import RefineCta, { useRefine } from "@/components/assessment/RefineCta";
import { completedOn } from "@/components/assessment/result-meta";
import { ArcaWordmark } from "@/components/brand/ArcaWordmark";
import { ScoreDial } from "@/components/score";
import {
  WEBSITE_UNREAD_NOTICE,
  adaptScore,
  notRatedSentence,
  type CategoryView,
  type ScoreView,
  type SignalView,
} from "@arca/contracts";
import { tierStyle } from "@/lib/score-tiers";
import { ApiError, downloadReport, pollScan } from "@/lib/api/client";
import { saveFile } from "@/lib/api/download";
import { forgetSession, recallSession } from "@/lib/api/session";
import { publishDebugState } from "@/lib/debug/bridge";

// One notice, three cases. The sentences never name a decision: Layer 1 makes none here (CLAUDE.md §7).
function evidenceNotice({ evidence, decisionWithheld, notRated }: ScoreView): string {
  // The website could not be read at all: no public evidence, so no score from it. One notice says so and points to the
  // assessment, which scores the answers alone. Low confidence, not high risk: no risk group, no manual review (DN-12 §14).
  if (evidence.kind === "website_unavailable") return `${WEBSITE_UNREAD_NOTICE} This is not a coverage decision.`;
  // With no score on the page, the notice only says which sources fell short; why there is no score is said once, in
  // the place of the score.
  if (notRated) {
    const sources = evidence.kind === "complete"
      ? "All three public sources answered: your website, the Florida Bar register and Avvo."
      : evidence.gaps.length ? evidence.gaps.join(" ") : "Part of the public evidence could not be read.";
    return `${sources} This is not a coverage decision.`;
  }
  if (evidence.kind === "complete") {
    return `All three public sources answered: your website, the Florida Bar register and Avvo.${
      decisionWithheld ? " What they show is not enough for a coverage decision on its own." : ""
    }`;
  }
  const gaps = evidence.gaps.length
    ? `${evidence.gaps.join(" ")} This score rests on less evidence than usual.`
    : "Part of the public evidence could not be read, so this score rests on less evidence than usual.";
  return `${gaps}${decisionWithheld ? " It is not enough for a coverage decision on its own." : ""}`;
}

type State =
  | { kind: "loading" }
  // `rules` and `completedAt` come from the same poll as the view: the rule ids of each category, to group the signals
  // under it, and when the scan finished. Neither is part of ScoreView, and neither adds to the contract.
  | { kind: "ready"; view: ScoreView; rules: Record<string, string[]>; completedAt: string }
  | { kind: "failed"; message: string };

function ScoreScreen({ scanId }: { scanId: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  // What the poll published last. The panel keeps one state per page, so the download's outcome is published beside it.
  const published = useRef<Record<string, unknown>>({ scanId });

  // The API renders the report from the stored result, so the PDF says exactly what this
  // screen says.
  async function saveReport(id: string) {
    const token = recallSession(id);
    if (!token) {
      router.replace("/quote");
      return;
    }
    setDownloading(true);
    setDownloadError(null);
    try {
      const file = await downloadReport(id, token);
      saveFile(file);
      publishDebugState("score", { ...published.current, download: { status: "saved", filename: file.filename } });
    } catch (error) {
      publishDebugState("score", {
        ...published.current,
        download: { status: `error: ${error instanceof ApiError ? error.code : "unexpected"}` },
      });
      if (error instanceof ApiError && error.code === "unauthorized") {
        forgetSession(id);
        router.replace("/quote");
        return;
      }
      setDownloadError("We could not prepare your report. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  useEffect(() => {
    if (!scanId) {
      router.replace("/quote");
      return;
    }
    const token = recallSession(scanId);
    if (!token) {
      router.replace("/quote");
      return;
    }

    let cancelled = false;
    // Re-read the result rather than carrying it through navigation state, so that
    // /score?scan=... is reproducible from the URL alone.
    void pollScan(scanId, token)
      .then((poll) => {
        if (cancelled) return;
        if (poll.status === "COMPLETED" || poll.status === "PARTIAL") {
          // Picked field by field from the raw poll: the result also carries the email, which never leaves this page.
          published.current = {
            scanId,
            status: poll.status,
            cached: poll.cached,
            meta: poll.result.meta,
            sources: poll.result.sources,
            preScore: {
              total: poll.result.preScore.total,
              tier: poll.result.preScore.tier,
              decision: poll.result.preScore.decision,
              confidence: poll.result.preScore.confidence,
              assessmentStatus: poll.result.preScore.assessmentStatus,
              flags: poll.result.preScore.flags,
            },
            identity: { status: poll.result.identity?.status ?? null },
          };
          publishDebugState("score", published.current);
          setState({
            kind: "ready",
            view: adaptScore(poll.result, poll.status),
            rules: Object.fromEntries(
              Object.entries(poll.result.preScore.categories).map(([key, category]) => [
                key,
                category.rules.map((rule) => rule.id),
              ]),
            ),
            completedAt: poll.result.meta.completedAt,
          });
          return;
        }
        if (poll.status === "FAILED") {
          publishDebugState("score", { scanId, status: poll.status, cached: poll.cached });
          forgetSession(scanId);
          setState({ kind: "failed", message: "This scan did not produce a score." });
          return;
        }
        // Still running: the user reached this URL before the scan landed.
        router.replace(`/quote/scanning?scan=${encodeURIComponent(scanId)}`);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        publishDebugState("score", {
          scanId,
          status: `error: ${error instanceof ApiError ? error.code : "unexpected"}`,
          cached: null,
        });
        if (error instanceof ApiError && (error.code === "unauthorized" || error.code === "not_found")) {
          forgetSession(scanId);
          router.replace("/quote");
          return;
        }
        setState({
          kind: "failed",
          message: error instanceof ApiError ? error.message : "We could not load your results.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [scanId, router]);

  if (!scanId || state.kind === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <Loader2 aria-label="Loading your results" className="h-8 w-8 animate-spin text-cielo" />
      </main>
    );
  }

  if (state.kind === "failed") {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 py-16">
        <div className="flex w-full max-w-[480px] flex-col items-center text-center">
          <ArcaWordmark className="h-7 w-auto text-marino" />
          <AlertTriangle aria-hidden className="mt-16 h-10 w-10 text-oro-oscuro" />
          <h1 className="mt-6 font-heading text-xl font-semibold tracking-tight text-marino">
            We couldn&apos;t show your results
          </h1>
          <p role="alert" className="mt-3 text-[15px] leading-relaxed text-marino/60">
            {state.message}
          </p>
          <button
            type="button"
            onClick={() => router.push("/quote")}
            className="mt-8 cursor-pointer text-sm text-marino/60 underline-offset-4 transition-colors hover:text-marino hover:underline"
          >
            Start a new scan
          </button>
        </div>
      </main>
    );
  }

  return (
    <ScoreResult
      key={scanId}
      scanId={scanId}
      view={state.view}
      rules={state.rules}
      completedAt={state.completedAt}
      download={
        // The parent's own div lets the error read as part of the button's control (CLAUDE.md §9.2).
        <div className="flex flex-col items-start sm:items-end">
          <button
            type="button"
            onClick={() => void saveReport(scanId)}
            disabled={downloading}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-marino/20 bg-white px-4 py-2 font-heading text-sm font-semibold text-marino transition-colors hover:border-marino sm:py-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marino disabled:cursor-wait disabled:opacity-60"
          >
            {downloading ? (
              <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />
            ) : (
              <Download aria-hidden className="h-4 w-4" />
            )}
            {downloading ? "Preparing your report…" : "Download report (PDF)"}
          </button>
          {downloadError && (
            <p role="alert" className="mt-2 text-sm text-rojo">
              {downloadError}
            </p>
          )}
        </div>
      }
    />
  );
}

// The contract's source names, in the short form the pills use. The contract's value is never changed.
const SOURCE_SHORT: Record<string, string> = {
  "Website scan": "Your website",
  "Florida Bar": "Florida Bar",
  Avvo: "Avvo",
};
const shortSource = (source: string) => SOURCE_SHORT[source] ?? source;

// The engine names its rules by source: W for the website, B for the Florida Bar, A for Avvo (W9_A2 reads the website
// and checks it against Avvo, so it counts as a website rule).
const isWebsiteRule = (id: string) => id.startsWith("W");

const COUNT_WORDS = ["no", "one", "two", "three", "four", "five", "six"];

// Small caps label: Space Grotesk with tracking stands in for a monospace face (no third web font on the funnel).
const CAPS = "font-heading font-medium uppercase tracking-[0.12em]";

function Pill({ children }: { children: string }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border border-marino/20 bg-white px-3 py-[5px] text-[10px] leading-none text-marino/80 ${CAPS}`}>
      {children}
    </span>
  );
}

function SignalItem({ signal }: { signal: SignalView }) {
  const Icon = signal.positive ? CheckCircle2 : MinusCircle;
  return (
    <li className="flex items-start gap-[11px] py-[7px]">
      {/* A gap is a finding, not an error: neutral, never rojo (CLAUDE.md §5). */}
      <Icon
        role="img"
        aria-label={signal.positive ? "Positive" : "Negative"}
        className={`mt-[2.5px] h-[17px] w-[17px] shrink-0 ${signal.positive ? "text-verde" : "text-marino/70"}`}
        strokeWidth={2.2}
      />
      <span className="min-w-0 flex-1 text-[15px] leading-[22px] text-marino">{signal.label}</span>
      <span className={`mt-1 shrink-0 text-[10px] text-marino/80 ${CAPS}`}>{shortSource(signal.source)}</span>
    </li>
  );
}

function CategoryRow({
  category,
  signals,
  websiteUnread,
  fromWebsite,
}: {
  category: CategoryView;
  signals: SignalView[];
  websiteUnread: boolean;
  /** Every rule of the category reads the firm's website. */
  fromWebsite: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const max = category.max;
  const value = category.score === null ? null : Math.min(max, Math.max(0, Math.round(category.score)));
  const caption = category.status === "KNOWN" ? null : category.status === "UNKNOWN" ? "no evidence" : "partial evidence";
  // Said only when every signal of the category comes from one place; a category fed by two shows none.
  const sources = new Set(signals.map((signal) => signal.source));
  // Only where the website is the source: with the site unread, the Florida Bar and Avvo are never searched (there are
  // no attorney names to look up), so their categories are empty for another reason and name no source. The evidence
  // notice above already says why.
  const unreachable = websiteUnread && fromWebsite && signals.length === 0;
  const pill = unreachable ? "Site not reachable" : sources.size === 1 ? shortSource([...sources][0]) : null;

  return (
    <li className="border-b border-marino/10">
      {/* A real button: the evidence is content, and the keyboard has to reach it. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((was) => !was)}
        className="grid w-full cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 px-0.5 py-[15px] text-left transition-colors hover:bg-cielo/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marino sm:flex sm:gap-5 sm:py-[17px]"
      >
        <span className="col-start-1 row-start-1 font-heading text-[17px] font-bold tracking-[-0.015em] text-marino sm:w-[206px] sm:shrink-0 sm:text-[19px]">
          <span>{category.label}</span>
          {caption && <span className="mt-0.5 block font-body text-xs font-normal tracking-normal text-marino/70">{caption}</span>}
        </span>
        <span className="col-start-1 row-start-2 justify-self-start sm:w-[150px] sm:shrink-0">
          {pill && <Pill>{pill}</Pill>}
        </span>
        <span className="col-span-2 row-start-3 h-[7px] min-w-0 overflow-hidden rounded-full bg-cielo/10 sm:flex-1">
          <span
            className="block h-full rounded-full bg-cielo"
            style={{ width: `${value === null ? 0 : (value / max) * 100}%` }}
          />
        </span>
        <span className="col-start-2 row-start-2 justify-self-end whitespace-nowrap font-heading text-[18px] font-bold tabular-nums tracking-[-0.02em] text-marino sm:text-[19px]">
          {value ?? "—"}
          <span className="font-normal text-marino/80">/{max}</span>
        </span>
        <ChevronDown
          aria-hidden
          className={`col-start-2 row-start-1 h-5 w-5 shrink-0 justify-self-end transition-transform duration-300 motion-reduce:transition-none ${
            open ? "rotate-180 text-marino" : "text-marino/80"
          }`}
        />
      </button>
      <div id={panelId} hidden={!open} className="px-0.5 pb-4 sm:pl-[226px]">
        {signals.length ? (
          <ul>
            {signals.map((signal) => (
              <SignalItem key={signal.id} signal={signal} />
            ))}
          </ul>
        ) : unreachable ? (
          <div className="mb-0.5 mt-1.5 flex items-start gap-[11px] rounded-xl bg-bruma px-4 py-3.5 text-marino">
            <Info aria-hidden className="mt-0.5 h-[17px] w-[17px] shrink-0 text-cielo" strokeWidth={2.2} />
            <div className="text-sm leading-[21px]">
              <p className="font-heading font-bold">We couldn&apos;t read your website</p>
              <p className="mt-0.5">
                The scan carried on with the sources it could reach, so this category holds only what those
                confirmed. The questionnaire is where the rest gets answered.
              </p>
            </div>
          </div>
        ) : (
          <p className="py-[7px] text-sm text-marino/80">
            The scan could not confirm any individual signal in this category.
          </p>
        )}
      </div>
    </li>
  );
}

function ScoreResult({
  scanId,
  view,
  rules,
  completedAt,
  download,
}: {
  scanId: string;
  view: ScoreView;
  rules: Record<string, string[]>;
  completedAt: string;
  download: ReactNode;
}) {
  // One opener for both "Refine your score" buttons, so they share one preload and never start two assessments.
  const refine = useRefine(scanId);
  const { firm, score, tier, confidence, categories, signals, evidence, notRated, floridaOnly } = view;
  // With no score to show there is little below to look at, so the assessment comes first.
  const assessmentFirst = notRated !== null;
  const details = [
    firm.state,
    firm.practice,
    firm.attorneys !== null ? `${firm.attorneys} ${firm.attorneys === 1 ? "lawyer" : "lawyers"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Each signal's id is the id of the rule behind it, so it goes under the category that lists that rule. A signal no
  // category lists is still shown, after the categories, rather than dropped or forced into a group.
  const owner = new Map<string, string>();
  for (const category of categories) for (const id of rules[category.key] ?? []) owner.set(id, category.key);
  const grouped = new Map<string, SignalView[]>();
  const orphans: SignalView[] = [];
  for (const signal of signals) {
    const key = owner.get(signal.id);
    if (key) grouped.set(key, [...(grouped.get(key) ?? []), signal]);
    else orphans.push(signal);
  }
  const scored = categories.filter((category) => category.scored);
  const context = categories.filter((category) => !category.scored);

  const notice = (
    <p
      role="note"
      aria-label="About this score"
      className="order-last mx-5 my-4 flex items-start gap-2 text-left text-sm leading-[22px] text-marino/80 sm:order-none sm:mx-0 sm:mb-0 sm:mt-4 sm:border-t sm:border-marino/10 sm:pt-[15px]"
    >
      {evidence.kind === "complete" ? (
        <Info aria-hidden className="mt-[3px] h-4 w-4 shrink-0 text-marino/60" />
      ) : (
        <AlertTriangle aria-hidden className="mt-[3px] h-4 w-4 shrink-0 text-oro-oscuro" />
      )}
      <span>{evidenceNotice(view)}</span>
    </p>
  );

  // Where a score would be, an empty ring: no number and no tier, which would read as a verdict on the firm.
  const emptyDial = (
    <div
      aria-hidden
      className="grid h-[96px] w-[96px] shrink-0 place-items-center rounded-full border-[10px] border-cielo/10 font-heading text-[34px] font-bold text-marino/40 sm:h-[176px] sm:w-[176px] sm:text-[52px]"
    >
      —
    </div>
  );
  const stateTitle = "font-heading text-[28px] font-bold leading-[32px] tracking-[-0.03em] text-marino sm:text-[30px] sm:leading-[34px]";

  return (
    <div className="min-h-screen bg-canvas">
      <header className="flex items-center justify-between gap-6 px-5 py-3 sm:px-14 sm:py-[17px]">
        <ArcaWordmark className="block h-auto w-[76px] text-marino" />
        {/* The funnel mounts no navbar: this is the way out (approved in Prompt 27). */}
        <Link
          href="/quote"
          className="font-heading text-[13px] font-semibold text-marino/80 transition-colors hover:text-marino"
        >
          Start over
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[1180px] px-5 pb-16 pt-1 sm:px-14 sm:pt-2.5">
        <section>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-3.5">
              <h1 className="font-heading text-[30px] font-bold leading-[34px] tracking-[-0.03em] text-marino sm:text-[36px] sm:leading-[40px]">
                {firm.name}
              </h1>
              {details && <p className="text-[15px] text-marino/80">{details}</p>}
            </div>
            <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:justify-end sm:gap-4">
              <span className={`text-[11px] text-marino/80 ${CAPS}`}>Scanned {completedOn(completedAt)}</span>
              {download}
            </div>
          </div>

          <section
            aria-label="Your result"
            className="mt-4 flex flex-col overflow-hidden rounded-[18px] border border-marino/10 bg-linear-[118deg] from-white from-52% to-cielo/10 shadow-[0_14px_34px_color-mix(in_srgb,var(--color-marino)_6%,transparent)] lg:flex-row lg:rounded-[20px]"
          >
            {/* On a phone the two wrappers below dissolve (display: contents), so the card reads dial, tier and
                confidence, the CTA panel, then the evidence notice: the notice's length, which comes from the contract,
                can never push the CTA out of the first screen. From sm up the layout is unchanged. */}
            <div className="contents sm:flex sm:min-w-0 sm:flex-1 sm:flex-row sm:items-center sm:gap-[34px] sm:px-9 sm:py-[30px]">
              <div className="mt-5 self-center sm:mt-0">
                {notRated || score === null ? emptyDial : <ScoreDial score={score} tier={tier} />}
              </div>
              <div className="contents sm:block sm:min-w-0 sm:flex-1">
                <div className="px-5 pb-5 pt-4 text-center sm:p-0 sm:text-left">
                  {notRated?.reason === "website_unavailable" ? (
                    <>
                      {/* No public evidence at all: low confidence, not high risk (DN-12 §14). */}
                      <h2 className={stateTitle}>No score from public evidence</h2>
                      <p className="mt-2 text-[15px] leading-[23px] text-marino sm:mt-3">Confidence: low</p>
                    </>
                  ) : notRated ? (
                    <>
                      <h2 className={stateTitle}>Not enough evidence to rate</h2>
                      <p className="mt-2 text-[15px] leading-[23px] text-marino/80 sm:mt-3">
                        {notRatedSentence(notRated.evaluated)} The assessment below fills in what public sources cannot show.
                      </p>
                    </>
                  ) : (
                    <>
                      {/* The API's tier, by name, read in sentence case: the text stays the contract's word. */}
                      <p className="font-heading text-[30px] font-bold lowercase leading-[34px] tracking-[-0.03em] text-marino first-letter:uppercase sm:text-[34px] sm:leading-[38px]">
                        {tierStyle(tier).name}
                      </p>
                      <p className="mt-2 text-[15px] leading-[23px] text-marino sm:mt-3">Confidence: {confidence.toLowerCase()}</p>
                    </>
                  )}
                </div>
                {notice}
              </div>
            </div>
            <div className="flex flex-col justify-center border-t border-marino/10 bg-bruma/40 p-5 lg:w-[374px] lg:shrink-0 lg:border-l lg:border-t-0 lg:px-[34px] lg:py-[30px]">
              <RefineCta refine={refine} variant="hero" />
            </div>
          </section>
        </section>

        <section className="mt-10 sm:mt-12">
          <h2 className={`text-[11px] text-marino/80 ${CAPS}`}>Score breakdown</h2>
          {!assessmentFirst && score !== null && (
            <p className="mt-2 text-[15px] leading-[22px] text-marino/80">
              Your <b className="font-bold text-marino">{score}</b> comes from {COUNT_WORDS[scored.length] ?? scored.length}{" "}
              categories, each scored against public evidence.
            </p>
          )}
          <ul className="mt-3 border-t border-marino/10">
            {scored.map((category) => (
              <CategoryRow
                key={category.key}
                category={category}
                signals={grouped.get(category.key) ?? []}
                websiteUnread={evidence.kind === "website_unavailable"}
                fromWebsite={(rules[category.key] ?? []).length > 0 && (rules[category.key] ?? []).every(isWebsiteRule)}
              />
            ))}
          </ul>
          {orphans.length > 0 && (
            <ul className="mt-3">
              {orphans.map((signal) => (
                <SignalItem key={signal.id} signal={signal} />
              ))}
            </ul>
          )}
          {signals.length === 0 && (
            <p className="mt-5 flex items-center gap-2 text-sm text-marino/80">
              <Info aria-hidden className="h-4 w-4 shrink-0" />
              The scan could not confirm any individual signal for this firm.
            </p>
          )}
          {/* Some attorneys are licensed outside Florida and were left out of the Florida Bar rules: said once, here. */}
          {floridaOnly && (
            <p className="mt-5 flex items-start gap-2 text-sm text-marino/80">
              <Info aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{floridaOnly}</span>
            </p>
          )}
          {/* Context only: it adds no points, so it is not a row beside the categories that do. */}
          {context.map((category) => {
            const labels = (grouped.get(category.key) ?? []).map((signal) => signal.label);
            return (
              <p key={category.key} className="mt-5 text-[13px] leading-5 text-marino/80">
                <b className="font-heading font-bold text-marino">{category.label}</b>
                {[...labels, "context only, not scored"].map((part) => ` · ${part}`).join("")}
              </p>
            );
          })}
        </section>

        {/* With a score, the evidence is long once opened: whoever reads to the end still has the next step. */}
        {!assessmentFirst && (
          <section className="mt-14 flex flex-col items-center">
            <RefineCta refine={refine} variant="closing" />
          </section>
        )}
      </main>
    </div>
  );
}

function ScoreRoute() {
  const scanId = useSearchParams().get("scan");
  return <ScoreScreen key={scanId} scanId={scanId} />;
}

export default function ScorePage() {
  // useSearchParams needs a boundary above it or the route cannot be
  // prerendered.
  return (
    <Suspense fallback={null}>
      <ScoreRoute />
    </Suspense>
  );
}
