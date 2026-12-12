/**
 * DashboardSection — collapsible group of widgets for long dashboards.
 * Content is only mounted while the section is open, so closed sections cost
 * no network requests. The open/closed choice is remembered per user/browser.
 */
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardSectionProps {
  id: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

const STORAGE_PREFIX = "nauti-dashboard-section:";

function readStored(id: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(STORAGE_PREFIX + id);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

export function DashboardSection({
  id, title, description, icon, defaultOpen = false, children, className,
}: DashboardSectionProps) {
  const [open, setOpen] = useState(() => readStored(id, defaultOpen));
  const contentId = `dashboard-section-${id}`;

  const toggle = () => {
    setOpen((prev) => {
      const next = !prev;
      try { localStorage.setItem(STORAGE_PREFIX + id, next ? "1" : "0"); } catch { /* ignore */ }
      return next;
    });
  };

  return (
    <section className={cn("rounded-xl border border-border/50 bg-card/40", className)} aria-labelledby={`${contentId}-title`}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={contentId}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/40 rounded-xl transition-colors"
      >
        {icon && <span className="text-primary shrink-0">{icon}</span>}
        <span className="flex-1 min-w-0">
          <span id={`${contentId}-title`} className="block text-sm font-semibold text-foreground">{title}</span>
          {description && <span className="block text-xs text-muted-foreground truncate">{description}</span>}
        </span>
        <span className="text-xs text-muted-foreground hidden sm:inline">{open ? "Recolher" : "Mostrar"}</span>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div id={contentId} className="space-y-6 px-4 pb-4 pt-1">
          {children}
        </div>
      )}
    </section>
  );
}

export default DashboardSection;
