"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { InsuredClaimView, OpsClaimCommand, OpsClaimCommandType, OpsClaimDetail } from "@arca/contracts";

import { useAccount, useApp, useFailure } from "@/components/app/AppContext";
import { ApiError, type ApiErrorCode } from "@/lib/api/client";
import { commandClaim, getClaim, getOpsClaim } from "@/lib/app/claims-client";

// One claim on screen, read and written, on either side. Every write carries the revision last read. When somebody changed the claim
// meanwhile, nothing was saved: the page shows the claim as it is now and says so, and what was being typed stays in its boxes.

export const CLAIM_CHANGED = "Somebody changed this claim while you were working. This is how it stands now: check it and try again.";

export type ReadFailure = { code: ApiErrorCode | null; message: string };

function readFailure(cause: unknown, message: string): ReadFailure {
  return { code: cause instanceof ApiError ? cause.code : null, message };
}

export type FirmClaim = {
  /** null while it loads, or when it could not be read. */
  claim: InsuredClaimView | null;
  /** Why the first read failed. */
  failure: ReadFailure | null;
  /** The name of the write under way, as `act` was given it. */
  busy: string | null;
  /** Why the last write was refused; cleared by the next one. */
  problem: string | null;
  /** Reads the claim again, after an upload for one. A read that fails leaves the claim shown, says why, and answers false. */
  reload: () => Promise<boolean>;
  /** Runs one write that answers the claim as it stands. True when it was saved. One at a time: while there is one, it answers false. */
  act: (name: string, write: (revision: number) => Promise<InsuredClaimView>) => Promise<boolean>;
};

/** A claim as the firm sees it. */
export function useFirmClaim(claimId: string): FirmClaim {
  const { org } = useApp();
  const fail = useFailure();
  const read = useCallback(() => getClaim(org.id, claimId), [org.id, claimId]);
  const { claim, setClaim, failure, busy, problem, reload, write } = useRecord<InsuredClaimView>(read, fail);

  const act = useCallback(
    async (name: string, call: (revision: number) => Promise<InsuredClaimView>) => {
      if (!claim || claim.access === "status") return false;
      return write(name, async () => setClaim(await call(claim.revision)));
    },
    [claim, setClaim, write],
  );
  return { claim, failure, busy, problem, reload, act };
}

export type OpsClaim = {
  claim: OpsClaimDetail | null;
  failure: ReadFailure | null;
  busy: OpsClaimCommandType | null;
  problem: string | null;
  /** True once the person assigned the case away and can no longer read it. */
  lost: boolean;
  reload: () => Promise<boolean>;
  /** Sends one command. True when it was applied. One at a time: while there is one, it answers false. */
  run: (command: OpsClaimCommand) => Promise<boolean>;
};

/** A claim as ARCA works it. */
export function useOpsClaim(claimId: string): OpsClaim {
  const { leave } = useAccount();
  const fail = useCallback(
    (cause: unknown) => {
      if (cause instanceof ApiError && cause.code === "unauthorized") {
        leave();
        return null;
      }
      return cause instanceof ApiError ? cause.message : "Something went wrong. Please try again.";
    },
    [leave],
  );
  const read = useCallback(() => getOpsClaim(claimId), [claimId]);
  const { claim, setClaim, failure, busy, problem, reload, write } = useRecord<OpsClaimDetail>(read, fail);
  const [lost, setLost] = useState(false);

  const run = useCallback(
    async (command: OpsClaimCommand) => {
      if (!claim) return false;
      return write(command.type, async () => {
        const answer = await commandClaim(claim.id, claim.revision, command);
        if (answer.claim) setClaim(answer.claim);
        else setLost(true);
      });
    },
    [claim, setClaim, write],
  );
  return { claim, failure, busy: busy as OpsClaimCommandType | null, problem, lost, reload, run };
}

/** What both share: the first read, reading again, and one write at a time. */
function useRecord<T>(read: () => Promise<T>, fail: (cause: unknown) => string | null) {
  const [claim, setClaim] = useState<T | null>(null);
  const [failure, setFailure] = useState<ReadFailure | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const writing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(read)
      .then(answer => {
        if (cancelled) return;
        setClaim(answer);
        setFailure(null);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        const message = fail(cause);
        if (message) setFailure(readFailure(cause, message));
      });
    return () => {
      cancelled = true;
    };
  }, [read, fail]);

  const reload = useCallback(async () => {
    try {
      setClaim(await read());
      setFailure(null);
      setProblem(null);
      return true;
    } catch (cause) {
      const message = fail(cause);
      if (message) setProblem(message);
      return false;
    }
  }, [read, fail]);

  const write = useCallback(
    async (name: string, call: () => Promise<void>) => {
      // A ref, since a second click can come before the first one's render.
      if (writing.current) return false;
      writing.current = true;
      setBusy(name);
      setProblem(null);
      try {
        await call();
        return true;
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === "claim_changed") {
          // Only when the claim on screen really is the one that stands now.
          if (await reload()) setProblem(CLAIM_CHANGED);
        } else {
          setProblem(fail(cause));
        }
        return false;
      } finally {
        writing.current = false;
        setBusy(null);
      }
    },
    [reload, fail],
  );

  return { claim, setClaim, failure, busy, problem, reload, write };
}
