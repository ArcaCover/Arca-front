"use client";

import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import type {
  ClaimDocumentFields, ClaimDocumentReceipt, ClaimDocumentView, InsuredClaimView, OpsClaimCommand, OpsClaimCommandType, OpsClaimDetail,
  OpsClaimDocumentView,
} from "@arca/contracts";

import { useAccount, useApp, useFailure } from "@/components/app/AppContext";
import { ApiError, type ApiErrorCode } from "@/lib/api/client";
import { CLAIM_NOTICE_FOLLOWED } from "@/lib/app/claims";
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
  /** Why the claim on screen may not be the latest, when the read that a notice or an upload asked for failed. */
  outdated: string | null;
  /** Reads the claim again. A read that fails leaves the claim shown, says why in `problem`, and answers false. */
  reload: () => Promise<boolean>;
  /** The same for a notice or an upload: it leaves `problem` alone, and one that fails is told in `outdated`. */
  refresh: () => Promise<void>;
  /** Puts a file that went up on the claim shown, before any read: that one may fail, and nobody should send the file twice. */
  received: (receipt: ClaimDocumentReceipt, fields: ClaimDocumentFields) => void;
  /** Runs one write that answers the claim as it stands. True when it was saved. One at a time: while there is one, it answers false. */
  act: (name: string, write: (revision: number) => Promise<InsuredClaimView>) => Promise<boolean>;
};

/** A claim as the firm sees it. */
export function useFirmClaim(claimId: string): FirmClaim {
  const { org, me } = useApp();
  const { email } = me.user;
  const fail = useFailure();
  const read = useCallback(() => getClaim(org.id, claimId), [org.id, claimId]);
  const { claim, show, failure, busy, problem, setProblem, outdated, reload, refresh, write } = useRecord<InsuredClaimView>(read, fail);

  const act = useCallback(
    async (name: string, call: (revision: number) => Promise<InsuredClaimView>) => {
      if (!claim || claim.access === "status") return false;
      return write(name, async () => show(await call(claim.revision)));
    },
    [claim, show, write],
  );
  const received = useCallback(
    (receipt: ClaimDocumentReceipt, fields: ClaimDocumentFields) => {
      show(current => current && withFile(current, receipt, fields, email));
      setProblem(null);
    },
    [show, setProblem, email],
  );
  return { claim, failure, busy, problem, outdated, reload, refresh, received, act };
}

/** The claim with a file that has just gone up, as each role reads it. */
function withFile(
  claim: InsuredClaimView, receipt: ClaimDocumentReceipt, fields: ClaimDocumentFields, uploadedBy: string,
): InsuredClaimView {
  const itemId = fields.purpose === "info" ? fields.itemId : null;
  if (claim.access === "full") {
    const document: ClaimDocumentView = { ...receipt, purpose: fields.purpose, uploadedBy, available: true };
    return {
      ...claim,
      documents: withOne(claim.documents, document),
      infoRequests: claim.infoRequests.map(request => ({
        ...request,
        items: request.items.map(item => (item.id === itemId ? { ...item, documents: withOne(item.documents, document) } : item)),
      })),
    };
  }
  if (claim.access === "contributor" && claim.infoRequest) {
    const items = claim.infoRequest.items.map(item => (
      item.id === itemId ? { ...item, hasDocument: true, ownDocuments: withOne(item.ownDocuments, receipt) } : item
    ));
    return { ...claim, infoRequest: { ...claim.infoRequest, items } };
  }
  return claim;
}

/** A read that began during the upload may have brought it already. */
const withOne = <F extends { id: string }>(files: F[], file: F) => (files.some(({ id }) => id === file.id) ? files : [...files, file]);

export type OpsClaim = {
  claim: OpsClaimDetail | null;
  failure: ReadFailure | null;
  busy: OpsClaimCommandType | null;
  problem: string | null;
  /** True once the person assigned the case away and can no longer read it. */
  lost: boolean;
  reload: () => Promise<boolean>;
  /** As the firm's `refresh` and `received`. */
  refresh: () => Promise<void>;
  received: (receipt: ClaimDocumentReceipt, fields: ClaimDocumentFields) => void;
  /** Sends one command. True when it was applied. One at a time: while there is one, it answers false. */
  run: (command: OpsClaimCommand) => Promise<boolean>;
};

/** A claim as ARCA works it. */
export function useOpsClaim(claimId: string): OpsClaim {
  const { leave, me } = useAccount();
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
  const { claim, show, failure, busy, problem, setProblem, outdated, reload, refresh, write } = useRecord<OpsClaimDetail>(read, fail);
  const [lost, setLost] = useState(false);

  const run = useCallback(
    async (command: OpsClaimCommand) => {
      if (!claim) return false;
      return write(command.type, async () => {
        const answer = await commandClaim(claim.id, claim.revision, command);
        show(answer.claim);
        if (!answer.claim) setLost(true);
      });
    },
    [claim, show, write],
  );
  const { user } = me;
  const received = useCallback(
    (receipt: ClaimDocumentReceipt, fields: ClaimDocumentFields) => {
      const document: OpsClaimDocumentView = {
        ...receipt, purpose: fields.purpose, uploadedBy: { userId: user.id, email: user.email }, uploadedByArca: true, available: true,
      };
      const itemId = fields.purpose === "info" ? fields.itemId : null;
      show(current => current && {
        ...current,
        documents: withOne(current.documents, document),
        infoRequests: current.infoRequests.map(request => ({
          ...request,
          items: request.items.map(item => (item.id === itemId ? { ...item, documents: withOne(item.documents, document) } : item)),
        })),
      });
      setProblem(null);
    },
    [show, setProblem, user],
  );
  return {
    claim, failure, busy: busy as OpsClaimCommandType | null, problem: [problem, outdated].filter(Boolean).join(" ") || null,
    // It can come back to them, and a notice says so.
    lost: lost && !claim, reload, refresh, received, run,
  };
}

/** What both share: the first read, reading again, also when a notice about this claim is followed, and one write at a time. */
function useRecord<T>(read: () => Promise<T>, fail: (cause: unknown) => string | null) {
  const [claim, setClaim] = useState<T | null>(null);
  const [failure, setFailure] = useState<ReadFailure | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [outdated, setOutdated] = useState<string | null>(null);
  const writing = useRef(false);
  const again = useRef(false);
  // Each read takes its turn as it starts, and a write's answer or a file that arrived takes one as it lands. What comes in after
  // something with a later turn is old, and does not replace it.
  const turns = useRef(0);
  const shown = useRef(0);

  const show = useCallback((next: SetStateAction<T | null>, turn = ++turns.current) => {
    if (turn < shown.current) return;
    shown.current = turn;
    setClaim(next);
    setFailure(null);
    setOutdated(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const turn = ++turns.current;
    Promise.resolve()
      .then(read)
      .then(answer => {
        if (!cancelled) show(answer, turn);
      })
      .catch((cause: unknown) => {
        if (cancelled || turn < shown.current) return;
        const message = fail(cause);
        if (message) setFailure(readFailure(cause, message));
      });
    return () => {
      cancelled = true;
    };
  }, [read, fail, show]);

  const readAgain = useCallback(
    async (told: (message: string) => void) => {
      const turn = ++turns.current;
      try {
        show(await read(), turn);
        return true;
      } catch (cause) {
        const message = fail(cause);
        if (message && turn > shown.current) told(message);
        return false;
      }
    },
    [read, fail, show],
  );

  const reload = useCallback(async () => {
    const done = await readAgain(setProblem);
    if (done) setProblem(null);
    return done;
  }, [readAgain]);

  const refresh = useCallback(async () => {
    // Asked for during a write, whose answer may be older than the notice: it is read once that one is over.
    if (writing.current) again.current = true;
    else await readAgain(message => setOutdated(`The latest version of this claim could not be loaded. ${message}`));
  }, [readAgain]);

  useEffect(() => {
    const follow = (event: Event) => {
      event.preventDefault();
      void refresh();
    };
    window.addEventListener(CLAIM_NOTICE_FOLLOWED, follow);
    return () => window.removeEventListener(CLAIM_NOTICE_FOLLOWED, follow);
  }, [refresh]);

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
        if (again.current) {
          again.current = false;
          void refresh();
        }
      }
    },
    [reload, refresh, fail],
  );

  return { claim, show, failure, busy, problem, setProblem, outdated, reload, refresh, write };
}
