import Link from "next/link";
import { isUnderwritingResult, type AnalysisView } from "@arca/contracts";

import { ANSWERS_ONLY_LINE, answersOnly } from "@/components/assessment/result-notes";
import { DomainBar, ScoreGauge, TierBadge } from "@/components/score";
import { adaptScore, notRatedText } from "@arca/contracts";
import type { TierName } from "@/lib/score-tiers";

type Bar = { key: string; name: string; score: number | null; max?: number; caption?: string };

type Summary = { score: number | null; tier: TierName; bars: Bar[]; decisionWithheld: boolean; notRated: string | null };

// With an assessment, the combined score and its areas as /assessment/results shows them: bank 4.0's three categories,
// or an older assessment's six domains. A scan claimed without
// one keeps its Layer 1 score and four categories, as /score shows them.
export function summary({ assessment, layer1, scanStatus }: AnalysisView): Summary {
  if (assessment) {
    return {
      score: assessment.compositeScore,
      tier: assessment.tier,
      bars: isUnderwritingResult(assessment)
        ? assessment.categories.map(category => ({ key: category.key, name: category.label, score: category.score, max: category.max }))
        : assessment.domains.map(domain => ({
        key: domain.key,
        name: domain.label,
        score: domain.score,
        caption: `${domain.weight}% weight${domain.status === "PARTIAL" ? " · partial evidence" : ""}`,
      })),
      decisionWithheld: false,
      // The website could not be read, so the combined score is the answers alone: the card says so, as the results do.
      notRated: answersOnly(assessment) ? ANSWERS_ONLY_LINE : null,
    };
  }
  const scan = adaptScore(layer1, scanStatus);
  return {
    // No score shown on /score (an unreadable website, or too little evidence to rate): no number and no risk tier here
    // either, only the unscored state and why.
    score: scan.notRated ? null : scan.score,
    tier: scan.notRated ? "UNKNOWN" : scan.tier,
    bars: scan.categories.map(category => ({ key: category.key, name: category.label, score: category.score, max: category.max })),
    decisionWithheld: scan.decisionWithheld,
    notRated: scan.notRated && notRatedText(scan.notRated),
  };
}

/**
 * One claimed analysis, drawn with the funnel's own score components. Its action plan stays the static list the
 * assessment recommended; only the analysis the organization's plan comes from (`current`) links to where it is tracked.
 */
export default function AnalysisCard({
  analysis, current = false, className = "",
}: { analysis: AnalysisView; current?: boolean; className?: string }) {
  const { score, tier, bars, decisionWithheld, notRated } = summary(analysis);
  const plan = analysis.assessment?.actionPlan ?? [];

  return (
    <article className={`flex flex-col rounded-3xl border border-marino/[0.08] bg-white p-6 ${className}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-heading text-xl font-medium">{analysis.domain}</h2>
        <p className="text-xs text-marino/70">
          {analysis.assessment ? "Scan and assessment" : "Scan only"}
          {analysis.scanStatus === "PARTIAL" && " · partial evidence"} · saved{" "}
          {new Date(analysis.claimedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
        </p>
      </header>
      <div className="mt-6 flex flex-col items-center gap-8 sm:flex-row sm:items-center">
        <div className="w-full max-w-[200px] shrink-0">
          <ScoreGauge score={score} tier={tier} />
          <div className="mt-3 text-center">
            <TierBadge tier={tier} />
          </div>
        </div>
        <div className="w-full flex-1 space-y-5">
          {bars.map(({ key, ...bar }) => (
            <DomainBar key={key} {...bar} />
          ))}
        </div>
      </div>
      {notRated ? (
        <p className="mt-6 text-xs text-marino/75">{notRated}</p>
      ) : (
        decisionWithheld && (
          <p className="mt-6 text-xs text-marino/75">There is not enough evidence in this scan for a coverage decision on its own.</p>
        )
      )}
      {plan.length > 0 && (
        <ol aria-label="Action plan" className="mt-6 space-y-2.5 border-t border-marino/[0.08] pt-5 text-sm">
          {plan.map((item, index) => (
            <li key={item.id} className="flex gap-3">
              <span aria-hidden className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-bruma text-[11px] font-semibold tabular-nums">
                {index + 1}
              </span>
              <span className="leading-snug">
                {item.title} <span className="text-xs text-marino/70">· up to +{item.pointsGain} demo points</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {current && plan.length > 0 && (
        <Link href="/app/action-plan" className="mt-4 inline-block self-start text-sm font-semibold underline decoration-marino/30 underline-offset-4 transition-colors hover:decoration-marino">
          Track these in the Action plan
        </Link>
      )}
      {/* The same boundaries /assessment/results states: a saved analysis is no more of an offer than the funnel's. */}
      <p className="mt-auto pt-6 text-xs leading-relaxed text-marino/70">
        Scored with the demo scoring model. Commercial decisions are blocked for this demo, and this score does not establish
        eligibility for insurance.
      </p>
    </article>
  );
}
