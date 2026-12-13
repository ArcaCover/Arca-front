import { CheckCircle2, MinusCircle } from "lucide-react";

import type { SignalView } from "@arca/contracts";

// A finding the scan did not see is not an error, so it is neutral, not rojo (CLAUDE.md §5: rojo is for errors and
// alerts). Verde is the brand's functional success colour.
export default function SignalCard({ signal }: { signal: SignalView }) {
  const Icon = signal.positive ? CheckCircle2 : MinusCircle;
  const accent = signal.positive ? "text-verde" : "text-marino/70";

  return (
    <div className="flex items-center gap-3 rounded-xl border border-bruma bg-white p-4 shadow-sm">
      <Icon className={`h-5 w-5 shrink-0 ${accent}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-marino">{signal.label}</p>
        <p className="mt-0.5 text-xs text-marino/50">{signal.source}</p>
      </div>
      {/* The words stay marino: verde as small text reads at 3.4:1 on white. The icon carries the colour. */}
      <span className="shrink-0 text-xs font-semibold text-marino/70">
        {signal.positive ? "Positive" : "Negative"}
      </span>
    </div>
  );
}
