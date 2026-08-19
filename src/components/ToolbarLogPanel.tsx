import { useState } from "react";
import { ClipboardList, X, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearToolbarLog, useToolbarLog, type ToolbarLogEntry } from "@/lib/toolbar-log";
import { cn } from "@/lib/utils";

function fmtTime(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString(undefined, { hour12: false });
}

function Row({ e }: { e: ToolbarLogEntry }) {
  const isClick = e.kind === "click";
  return (
    <div className="grid grid-cols-[60px_60px_1fr] gap-1.5 items-baseline px-2 py-1 text-[11px] border-b border-border/60 last:border-b-0">
      <span className="font-mono text-muted-foreground">{fmtTime(e.ts)}</span>
      <span
        className={cn(
          "font-semibold uppercase tracking-wide text-[10px]",
          isClick ? "text-primary" : "text-[color:var(--gold)]",
        )}
      >
        {isClick ? e.action : "-> state"}
      </span>
      <span className="truncate">
        <span className="font-medium">{e.module}</span>
        {e.date ? <span className="text-muted-foreground"> | {e.date}</span> : null}
        {e.ref ? <span className="text-muted-foreground"> | {e.ref}</span> : null}
        {e.created ? <span className="ml-1 text-[color:var(--gold)] font-semibold">NEW</span> : null}
        {e.note ? <span className="text-muted-foreground"> | {e.note}</span> : null}
      </span>
    </div>
  );
}

export function ToolbarLogPanel() {
  const entries = useToolbarLog();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        id="tps-toolbar-action-log-trigger"
        onClick={() => setOpen(true)}
        className="hidden"
        title="Show toolbar action log"
      >
        <ClipboardList className="h-3.5 w-3.5" />
        Action Log
        {entries.length > 0 && (
          <span className="ml-1 rounded-full bg-[color:var(--gold)] text-black px-1.5 py-px text-[10px] font-bold">
            {entries.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-3 right-3 z-[60] w-[min(380px,calc(100vw-1.5rem))] rounded-lg border border-border bg-card shadow-2xl print:hidden">
      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-border bg-primary/8">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold">
          <ClipboardList className="h-3.5 w-3.5 text-primary" />
          Toolbar Action Log
          <span className="text-muted-foreground font-normal">({entries.length})</span>
        </div>
        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="icon" className="h-6 w-6" title="Clear" onClick={clearToolbarLog}>
            <Trash2 className="h-3 w-3" />
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6" title={collapsed ? "Expand" : "Collapse"} onClick={() => setCollapsed(v => !v)}>
            {collapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6" title="Close" onClick={() => setOpen(false)}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      </div>
      {!collapsed && (
        <div className="max-h-[50vh] overflow-y-auto">
          {entries.length === 0 ? (
            <div className="px-3 py-4 text-[11px] text-muted-foreground text-center">
              No actions yet. Click Add / Next / Previous / First / Last on any transaction module.
            </div>
          ) : (
            entries.map((e) => <Row key={e.id} e={e} />)
          )}
        </div>
      )}
    </div>
  );
}




