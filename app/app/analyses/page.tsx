"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileText, Plus, RotateCw } from "lucide-react";
import type { AnalysisView } from "@arca/contracts";

import { summary } from "@/components/app/AnalysisCard";
import { headline, useAnalyses } from "@/components/app/useAnalyses";
import {
  Badge, Card, EmptyState, FilterPills, PageHeader, ReadOnlyNotice, RowsSkeleton, ScoreArc, Skeleton, SkeletonRegion, buttonClass,
  formatDate, inputClass,
} from "@/components/app/ui";
import { DomainBar, TierBadge } from "@/components/score";
import { useCan } from "@/lib/app/access";

type Filter = "all" | "assessed" | "scan";
type Sort = "date" | "score";

// The bars AnalysisCard draws, without its captions: the compare panel is too narrow for them.
const bars = (analysis: AnalysisView) => summary(analysis).bars.map(({ caption: _caption, ...bar }) => bar);

export default function AnalysesPage() {
  const { analyses, error } = useAnalyses();
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("date");
  const [picked, setPicked] = useState<string[]>([]);
  // Every way to /quote follows analysis.create (DN-11 §6.2): a member or a viewer reads the analyses and runs none.
  const canRun = useCan("analysis.create");

  const rows = useMemo(() => {
    const list = (analyses ?? []).filter(item =>
      filter === "all" ? true : filter === "assessed" ? item.assessment !== null : item.assessment === null,
    );
    // useAnalyses already returns newest first; by score, an unscored analysis goes last.
    if (sort === "score") list.sort((a, b) => (headline(b).score ?? -1) - (headline(a).score ?? -1));
    return list;
  }, [analyses, filter, sort]);

  const assessed = analyses?.filter(item => item.assessment !== null).length ?? 0;
  const total = analyses?.length ?? 0;
  const compared = picked.map(id => analyses?.find(item => item.scanId === id)).filter((item): item is AnalysisView => !!item);

  function toggle(scanId: string) {
    setPicked(list => (list.includes(scanId) ? list.filter(id => id !== scanId) : [...list, scanId].slice(-2)));
  }

  return (
    <>
      <PageHeader
        eyebrow="Analyses"
        title="Analyses"
        description="Every scan and assessment saved to your organization, newest first."
        actions={
          canRun && (
            <Link href="/quote" className={buttonClass.secondary}>
              <Plus aria-hidden className="h-4 w-4" />
              Run a new analysis
            </Link>
          )
        }
      />
      {!canRun && <ReadOnlyNotice>Ask an owner or admin to run a new analysis.</ReadOnlyNotice>}
      {error && (
        <p role="alert" className="mb-6 text-sm text-rojo">
          {error}
        </p>
      )}

      {analyses === null ? (
        !error && (
          <SkeletonRegion label="Loading analyses…">
            <span aria-hidden className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <span className="flex flex-wrap gap-2">
                <Skeleton className="h-7 w-14 rounded-full" />
                <Skeleton className="h-7 w-32 rounded-full" />
                <Skeleton className="h-7 w-24 rounded-full" />
              </span>
              <span className="block w-44">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="mt-1.5 h-9 w-full rounded-xl" />
              </span>
            </span>
            <span className="block rounded-3xl border border-marino/[0.08] bg-white px-4">
              <RowsSkeleton rows={3} action />
            </span>
          </SkeletonRegion>
        )
      ) : analyses.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No analyses saved yet."
          description={
            canRun
              ? "Run a scan of your firm and save the results to your organization."
              : "Scans and assessments saved to your organization show here."
          }
          action={
            canRun && (
              <Link href="/quote" className={buttonClass.primary}>
                Run your first analysis
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <FilterPills
              label="Filter analyses"
              active={filter}
              onChange={setFilter}
              items={[
                { key: "all", label: "All", count: total },
                { key: "assessed", label: "With assessment", count: assessed },
                { key: "scan", label: "Scan only", count: total - assessed },
              ]}
            />
            <label className="text-xs font-medium text-marino/70">
              Sort by
              <select value={sort} onChange={event => setSort(event.target.value as Sort)} className={`${inputClass} w-44`}>
                <option value="date">Newest first</option>
                <option value="score">Highest score</option>
              </select>
            </label>
          </div>

          {rows.length === 0 ? (
            <p className="rounded-3xl border border-marino/[0.08] bg-white p-6 text-sm text-marino/70">
              No analyses match this filter.
            </p>
          ) : (
            // One table for every width: below md each row is laid out as a card. The explicit roles keep the table
            // semantics that a changed CSS display can strip.
            <div className="md:overflow-hidden md:rounded-3xl md:border md:border-marino/[0.08] md:bg-white">
            <table role="table" aria-label="Saved analyses" className="block w-full text-sm md:table">
              <thead role="rowgroup" className="sr-only md:not-sr-only md:table-header-group">
                <tr role="row" className="text-left text-xs text-marino/65">
                  <th role="columnheader" scope="col" className="py-3.5 pl-6 pr-2 font-medium">
                    <span className="sr-only">Compare</span>
                  </th>
                  <th role="columnheader" scope="col" className="px-4 py-3.5 font-medium">Domain</th>
                  <th role="columnheader" scope="col" className="px-4 py-3.5 font-medium">Type</th>
                  <th role="columnheader" scope="col" className="px-4 py-3.5 font-medium">Score</th>
                  <th role="columnheader" scope="col" className="px-4 py-3.5 font-medium">Tier</th>
                  <th role="columnheader" scope="col" className="px-4 py-3.5 font-medium">Saved</th>
                  <th role="columnheader" scope="col" className="py-3.5 pl-4 pr-6 font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="block space-y-3 md:table-row-group md:space-y-0">
                {rows.map(item => {
                  const { score, tier, kind } = headline(item);
                  const checked = picked.includes(item.scanId);
                  const date = formatDate(item.claimedAt);
                  return (
                    <tr
                      key={item.scanId}
                      role="row"
                      className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 rounded-3xl border border-marino/[0.08] bg-white p-5 transition-colors md:table-row md:rounded-none md:border-0 md:border-t md:p-0 md:hover:bg-canvas"
                    >
                      <td role="cell" className="row-span-2 md:table-cell md:py-4 md:pl-6 md:pr-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggle(item.scanId)}
                          aria-label={`Compare ${item.domain} (saved ${date})`}
                          className="h-4 w-4 accent-marino"
                        />
                      </td>
                      <td role="cell" className="font-heading font-medium md:table-cell md:px-4 md:py-4">
                        {item.domain}
                        {item.scanStatus === "PARTIAL" && <span className="ml-2 font-body text-xs font-normal text-marino/65">partial evidence</span>}
                      </td>
                      <td role="cell" className="col-start-2 text-marino/75 md:table-cell md:px-4 md:py-4">
                        {kind}
                      </td>
                      <td role="cell" className="col-start-2 md:table-cell md:px-4 md:py-4">
                        <span aria-hidden className="mr-2 text-xs text-marino/65 md:hidden">Score</span>
                        <span className="inline-flex items-center gap-2 align-middle">
                          <ScoreArc score={score} />
                          <span className="font-heading font-medium tabular-nums">{score === null ? "—" : Math.round(score)}</span>
                        </span>
                      </td>
                      <td role="cell" className="col-start-2 md:table-cell md:px-4 md:py-4">
                        <TierBadge tier={tier} />
                      </td>
                      <td role="cell" className="col-start-2 whitespace-nowrap tabular-nums text-marino/75 md:table-cell md:px-4 md:py-4">
                        <span aria-hidden className="mr-2 text-xs text-marino/65 md:hidden">Saved</span>
                        {date}
                      </td>
                      <td role="cell" className="col-span-2 pt-2 md:table-cell md:py-4 md:pl-4 md:pr-6">
                        <div className="flex flex-wrap items-center gap-1 md:justify-end xl:flex-nowrap">
                          <Link href={`/app/analyses/${item.scanId}`} aria-label={`View ${item.domain}`} className={buttonClass.secondary}>
                            View
                          </Link>
                          {canRun && (
                            <Link href="/quote" aria-label={`Re-run ${item.domain}`} className={buttonClass.ghost}>
                              <RotateCw aria-hidden className="h-4 w-4" />
                              Re-run
                            </Link>
                          )}
                          <button
                            type="button"
                            disabled
                            aria-label={`Download report for ${item.domain} (coming soon)`}
                            className={buttonClass.ghost}
                          >
                            <Download aria-hidden className="h-4 w-4" />
                            Download
                            <Badge>Coming soon</Badge>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}

          <Card
            className="mt-6"
            title="Compare"
            description="Tick two analyses to see their scores side by side."
            actions={
              picked.length > 0 && (
                <button type="button" onClick={() => setPicked([])} className={buttonClass.ghost}>
                  Clear
                </button>
              )
            }
          >
            <div aria-live="polite">
              {compared.length < 2 ? (
                <p className="text-sm text-marino/70">
                  {compared.length === 0 ? "No analyses ticked yet." : "Tick one more analysis to compare."}
                </p>
              ) : (
                <>
                  {/* An assessment scores six domains out of 100; a scan alone, four categories with their own ceilings. */}
                  {(compared[0].assessment === null) !== (compared[1].assessment === null) && (
                    <p className="mb-4 text-xs text-marino/70">
                      One of these has an assessment and the other is a scan only, so their bars measure different things.
                    </p>
                  )}
                  <div className="grid gap-6 md:grid-cols-2">
                    {compared.map(item => {
                      const { score, tier, kind } = headline(item);
                      return (
                        <section key={item.scanId} aria-label={`${item.domain}, saved ${formatDate(item.claimedAt)}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="font-heading font-medium">{item.domain}</h3>
                              <p className="text-xs text-marino/65">
                                {kind} · saved {formatDate(item.claimedAt)}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="inline-flex items-center gap-2">
                                <ScoreArc score={score} />
                                <span className="font-heading text-2xl font-medium tabular-nums">{score === null ? "—" : Math.round(score)}</span>
                              </span>
                              <TierBadge tier={tier} />
                            </div>
                          </div>
                          <div className="mt-4 space-y-4">
                            {bars(item).map(({ key, ...bar }) => (
                              <DomainBar key={key} {...bar} />
                            ))}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </Card>
        </>
      )}
    </>
  );
}
