"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useApp, useFailure } from "@/components/app/AppContext";
import { Card, LoadFailed, Skeleton, SkeletonRegion } from "@/components/app/ui";
import { Checkbox } from "@/components/ui/Checkbox";
import { getClaimSettings, saveClaimSettings } from "@/lib/app/claims-client";

/**
 * Who in the firm is told about its claims (DN-15 §8): the owners always, the admins while this is on. Settings mounts it only with
 * claims on and for those with `org.update`, whom the API answers.
 */
export default function ClaimNoticeSettings() {
  const { org } = useApp();
  const fail = useFailure();
  const base = useId();
  /** What the API holds; null until it is read. */
  const [saved, setSaved] = useState<boolean | null>(null);
  /** The value on its way. The box shows it meanwhile, and goes back to `saved` when it is refused. */
  const [sending, setSending] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // A ref, since a second click can come before the first one's render.
  const writing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => getClaimSettings(org.id))
      .then(settings => {
        if (!cancelled) setSaved(settings.notifyAdmins);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setFailure(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [org.id, fail, attempt]);

  async function save(notifyAdmins: boolean) {
    if (writing.current) return;
    writing.current = true;
    setSending(notifyAdmins);
    setDone(false);
    setProblem(null);
    try {
      setSaved((await saveClaimSettings(org.id, { notifyAdmins })).notifyAdmins);
      setDone(true);
    } catch (cause) {
      setProblem(fail(cause));
    }
    writing.current = false;
    setSending(null);
  }

  return (
    <Card title="Claim notices" description="Who is told, here and by email, when something happens with a claim. Owners always are.">
      {saved !== null ? (
        <>
          <label className="flex items-start gap-3 text-sm">
            {/* Not disabled while it is sent, so the focus stays on it. */}
            <Checkbox
              checked={sending ?? saved}
              aria-disabled={sending !== null || undefined}
              aria-describedby={`${base}-hint`}
              onChange={event => void save(event.target.checked)}
              className="mt-0.5"
            />
            <span className="font-semibold">Send them to admins too</span>
          </label>
          <p id={`${base}-hint`} className="ml-7 mt-1 text-xs text-marino/65">
            A notice has the case number, what happened and any date to answer by. It never has the report or the decision.
          </p>
          {problem && (
            <p role="alert" className="mt-3 text-sm text-rojo">
              {problem}
            </p>
          )}
          {done && (
            <p role="status" className="mt-3 text-sm text-marino/70">
              Saved.
            </p>
          )}
        </>
      ) : failure ? (
        <LoadFailed
          message={failure}
          onRetry={() => {
            setFailure(null);
            setAttempt(current => current + 1);
          }}
        />
      ) : (
        <SkeletonRegion label="Loading claim notices…">
          <Skeleton className="h-5 w-48" />
        </SkeletonRegion>
      )}
    </Card>
  );
}
