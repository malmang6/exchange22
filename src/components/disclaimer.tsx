import { ShieldAlert } from "lucide-react";

import { DISCLAIMER } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** 고정 안내 문구 상자 (문구는 constants의 DISCLAIMER 하나만 씀) */
export function Disclaimer({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div
      role="note"
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-warn/40 bg-warn-soft text-sm text-foreground",
        compact ? "px-3 py-2" : "px-4 py-3",
        className,
      )}
    >
      <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warn" />
      <p className="font-medium">{DISCLAIMER}</p>
    </div>
  );
}
