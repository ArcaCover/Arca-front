import { Dialog, buttonClass } from "@/components/app/ui";

/** Asks before withdrawing a claim, which nobody can undo. */
export default function WithdrawDialog({
  open, onClose, allowed, sending, locked, problem, onWithdraw,
}: {
  open: boolean;
  onClose: () => void;
  allowed: boolean;
  sending: boolean;
  locked: boolean;
  problem: string | null;
  onWithdraw: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Withdraw this claim?"
      footer={
        <>
          <button type="button" onClick={onClose} className={buttonClass.secondary}>
            {allowed ? "Keep the claim" : "Close"}
          </button>
          {allowed && (
            <button type="button" disabled={locked} onClick={onWithdraw} className={buttonClass.danger}>
              {sending ? "Withdrawing…" : "Withdraw the claim"}
            </button>
          )}
        </>
      }
    >
      <p>
        Withdrawing is final: ARCA stops working on this claim and it cannot be opened again. If something else happens, you can
        report a new incident.
      </p>
      {!allowed && <p className="mt-4 font-semibold">This claim can no longer be withdrawn.</p>}
      {problem && (
        <p role="alert" className="mt-4 text-rojo">
          {problem}
        </p>
      )}
    </Dialog>
  );
}
