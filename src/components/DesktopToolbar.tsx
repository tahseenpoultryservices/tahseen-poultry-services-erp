import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  CheckCircle2,
  X,
  ChevronsLeft,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Eye,
  Printer,
  LogOut,
  Loader2,
  Mic,
} from "lucide-react";
import type { ComponentType } from "react";
import { logToolbar } from "@/lib/toolbar-log";

export interface ToolbarActions {
  onAdd?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onSave?: () => void;
  onUpdate?: () => void;
  onCancel?: () => void;
  onFirst?: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onLast?: () => void;
  onPrintPreview?: () => void;
  onPrint?: () => void;
  onClose?: () => void;

  mode?: "view" | "add" | "edit";
  saving?: boolean;
  disabledKeys?: string[];
  allowNavigationOutsideView?: boolean;

  /** Module name used in the toolbar action log. */
  moduleName?: string;

  /** Currently open voucher date. */
  currentDate?: string;
}

type ButtonTone =
  | "primary"
  | "edit"
  | "danger"
  | "navigation"
  | "preview"
  | "default";

interface ToolbarButton {
  key: string;
  label: string;
  title: string;
  icon: ComponentType<{ className?: string }>;
  handler?: () => void;
  tone?: ButtonTone;
  visible?: boolean;
}

export function DesktopToolbar(props: ToolbarActions) {
  const {
    mode = "view",
    saving = false,
    disabledKeys = [],
    allowNavigationOutsideView = false,
    moduleName,
    currentDate,
  } = props;

  const buttons: ToolbarButton[] = [
    {
      key: "add",
      label: "Add",
      title: "Create next voucher",
      icon: Plus,
      handler: props.onAdd,
      tone: "primary",
    },
    {
      key: "edit",
      label: "Edit",
      title: "Start edit mode",
      icon: Pencil,
      handler: props.onEdit,
      tone: "edit",
    },
    {
      key: "delete",
      label: "Delete",
      title: "Delete selected voucher or entry",
      icon: Trash2,
      handler: props.onDelete,
      tone: "danger",
    },
    {
      key: "save",
      label: saving ? "Saving" : "Save",
      title: "Save all pending voucher entries",
      icon: saving ? Loader2 : Save,
      handler: props.onSave,
      tone: "primary",
      visible: mode !== "edit",
    },
    {
      key: "update",
      label: saving ? "Updating" : "Update",
      title: "Update selected entry",
      icon: saving ? Loader2 : CheckCircle2,
      handler: props.onUpdate,
      tone: "primary",
      visible: mode === "edit",
    },
    {
      key: "cancel",
      label: "Cancel",
      title: "Cancel current operation",
      icon: X,
      handler: props.onCancel,
      tone: "default",
    },
    {
      key: "first",
      label: "First",
      title: "Open first voucher",
      icon: ChevronsLeft,
      handler: props.onFirst,
      tone: "navigation",
    },
    {
      key: "previous",
      label: "Prev",
      title: "Open previous voucher",
      icon: ChevronLeft,
      handler: props.onPrevious,
      tone: "navigation",
    },
    {
      key: "next",
      label: "Next",
      title: "Open next voucher",
      icon: ChevronRight,
      handler: props.onNext,
      tone: "navigation",
    },
    {
      key: "last",
      label: "Last",
      title: "Open last voucher",
      icon: ChevronsRight,
      handler: props.onLast,
      tone: "navigation",
    },
    {
      key: "preview",
      label: "Preview",
      title: "Preview selected or current voucher",
      icon: Eye,
      handler: props.onPrintPreview,
      tone: "preview",
    },
    {
      key: "print",
      label: "Print",
      title: "Print selected or current voucher",
      icon: Printer,
      handler: props.onPrint,
      tone: "preview",
    },
    {
      key: "close",
      label: "Close",
      title: "Close this screen",
      icon: LogOut,
      handler: props.onClose,
      tone: "danger",
    },
      {
        key: "action-log",
        label: "Action Log",
        title: "Show toolbar action log",
        icon: Eye,
        handler: () => {
          document
            .querySelector<HTMLButtonElement>(
              "#tps-toolbar-action-log-trigger",
            )
            ?.click();
        },
        tone: "default",
      },
      {
        key: "tps-ai-mic",
        label: "Mic",
        title: "TPS AI voice command",
        icon: Mic,
        handler: () => {
          document
            .querySelector<HTMLButtonElement>(
              "#tps-global-ai-mic-trigger",
            )
            ?.click();
        },
        tone: "default",
      },
  ];

  const runAction = (button: ToolbarButton) => {
    if (!button.handler || saving) return;

    if (moduleName) {
      logToolbar({
        kind: "click",
        module: moduleName,
        action: button.label,
        date: currentDate,
      });
    }

    button.handler();
  };

  const buttonClass = (tone: ButtonTone = "default") =>
    cn(
      "relative h-9 min-w-[82px] gap-1.5 overflow-hidden rounded-md border px-3",
      "text-[12px] font-bold leading-none tracking-normal",
      "shadow-[0_2px_0_rgba(15,23,42,0.18),0_4px_8px_rgba(15,23,42,0.10)]",
      "hover:brightness-105 active:brightness-95",
      "focus-visible:ring-2 focus-visible:ring-offset-1",
      "before:absolute before:inset-x-1.5 before:top-0.5 before:h-px",
      "before:rounded-full before:bg-white/55 before:content-['']",
      "disabled:pointer-events-none disabled:border-slate-200",
      "disabled:bg-slate-100 disabled:text-slate-400",
      "disabled:shadow-[0_1px_0_rgba(148,163,184,0.20)]",
      tone === "primary" &&
        "border-emerald-800 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white focus-visible:ring-emerald-400",
      tone === "edit" &&
        "border-blue-800 bg-gradient-to-b from-blue-500 to-blue-700 text-white focus-visible:ring-blue-400",
      tone === "danger" &&
        "border-red-800 bg-gradient-to-b from-red-500 to-red-700 text-white focus-visible:ring-red-400",
      tone === "navigation" &&
        "border-slate-400 bg-gradient-to-b from-white to-slate-200 text-slate-800 focus-visible:ring-slate-400",
      tone === "preview" &&
        "border-sky-600 bg-gradient-to-b from-sky-50 to-sky-200 text-sky-800 focus-visible:ring-sky-400",
      tone === "default" &&
        "border-slate-400 bg-gradient-to-b from-white to-slate-200 text-slate-800 focus-visible:ring-slate-400",
    );

  const isDisabled = (button: ToolbarButton) =>
    saving ||
    disabledKeys.includes(button.key) ||
    !button.handler ||
    (mode === "view" &&
      (button.key === "save" || button.key === "update")) ||
    (mode !== "view" &&
      (button.key === "edit" ||
        (!allowNavigationOutsideView &&
          (button.key === "first" ||
            button.key === "previous" ||
            button.key === "next" ||
            button.key === "last")) ||
        button.key === "preview" ||
        button.key === "print"));

  return (
    <div className="erp-desktop-toolbar sticky bottom-0 z-40 mt-2 rounded-2xl border border-white/60 bg-white/90 px-3 py-2 shadow-[0_-6px_18px_-8px_rgba(15,50,120,0.28),inset_0_1px_0_rgba(255,255,255,0.75)] print:hidden">
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        <div className="flex shrink-0 items-center gap-1.5">
          {buttons.slice(0, 6).map((button) => {
            if (button.visible === false) return null;

            const disabled = isDisabled(button);

            const Icon = button.icon;

            return (
              <Button
                key={button.key}
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                title={button.title}
                aria-label={button.title}
                onClick={() => runAction(button)}
                className={buttonClass(button.tone)}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    saving &&
                      (button.key === "save" ||
                        button.key === "update") &&
                      "animate-spin",
                  )}
                />
                <span>{button.label}</span>
              </Button>
            );
          })}
        </div>

        <div className="mx-1 h-7 w-px shrink-0 bg-slate-300" />

        <div className="flex shrink-0 items-center gap-1.5">
          {buttons.slice(6, 10).map((button) => {
            const disabled = isDisabled(button);

            const Icon = button.icon;

            return (
              <Button
                key={button.key}
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                title={button.title}
                aria-label={button.title}
                onClick={() => runAction(button)}
                className={buttonClass(button.tone)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{button.label}</span>
              </Button>
            );
          })}
        </div>

        <div className="mx-1 h-7 w-px shrink-0 bg-slate-300" />

        <div className="flex shrink-0 items-center gap-1.5">
          {buttons.slice(10).map((button) => {
            const disabled = isDisabled(button);

            const Icon = button.icon;

            return (
              <Button
                key={button.key}
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                title={button.title}
                aria-label={button.title}
                onClick={() => runAction(button)}
                className={buttonClass(button.tone)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{button.label}</span>
              </Button>
            );
          })}
        </div>

        <div className="ml-auto mr-36 flex shrink-0 items-center">
          <div
            className={cn(
              "rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide",
              mode === "edit" &&
                "border-blue-300 bg-blue-50 text-blue-700",
              mode === "add" &&
                "border-emerald-300 bg-emerald-50 text-emerald-700",
              mode === "view" &&
                "border-slate-300 bg-slate-100 text-slate-600",
            )}
          >
            {mode === "edit"
              ? "Edit Mode"
              : mode === "add"
                ? "Add Mode"
                : "View Mode"}
          </div>
        </div>
      </div>
    </div>
  );
}




