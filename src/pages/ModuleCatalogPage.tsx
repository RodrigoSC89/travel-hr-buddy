/**
 * "Todos os módulos" — every feature of the platform in one searchable page,
 * grouped by work area. Data comes from MODULE_CATALOG (src/config/module-catalog.ts).
 * Admin-only features are hidden from non-admin users.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, LayoutGrid, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { CATALOG_AREAS, MODULE_CATALOG, type CatalogArea } from "@/config/module-catalog";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";

function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export default function ModuleCatalogPage() {
  const navigate = useNavigate();
  const { userRole } = usePermissions();
  const isAdmin = userRole === "admin";
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<CatalogArea | "all">("all");

  const visible = useMemo(() => {
    const terms = normalizeSearch(query.trim()).split(/\s+/).filter(Boolean);
    return MODULE_CATALOG.filter((entry) => {
      if (entry.adminOnly && !isAdmin) return false;
      if (area !== "all" && entry.area !== area) return false;
      if (terms.length === 0) return true;
      const haystack = normalizeSearch(
        [entry.title, entry.description, ...entry.keywords, entry.path, ...(entry.aliases ?? [])].join(" "),
      );
      return terms.every((t) => haystack.includes(t));
    });
  }, [query, area, isAdmin]);

  const groups = CATALOG_AREAS
    .map((a) => ({ ...a, entries: visible.filter((e) => e.area === a.id) }))
    .filter((g) => g.entries.length > 0);

  return (
    <div className="container py-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <LayoutGrid className="h-6 w-6 text-primary" /> Todos os módulos
        </h1>
        <p className="text-sm text-muted-foreground">
          Todas as funcionalidades da plataforma em um só lugar. Busque pelo nome ou pelo que você precisa fazer.
        </p>
      </header>

      <div className="space-y-3">
        <div className="relative max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ex.: docagem, certificados STCW, combustível, auditoria ISM"
            className="pl-9"
            aria-label="Buscar módulo"
            autoFocus
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrar por área">
          {[{ id: "all" as const, title: "Todas" }, ...CATALOG_AREAS]
            .filter((a) => a.id !== "administracao" || isAdmin || MODULE_CATALOG.some((e) => e.area === "administracao" && !e.adminOnly))
            .map((a) => (
              <Button
                key={a.id}
                size="sm"
                variant={area === a.id ? "default" : "outline"}
                className="shrink-0 rounded-full"
                aria-pressed={area === a.id}
                onClick={() => setArea(a.id)}
              >
                {a.title}
              </Button>
            ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {visible.length} {visible.length === 1 ? "funcionalidade encontrada" : "funcionalidades encontradas"}
      </p>

      {groups.length === 0 && (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground space-y-3">
          <p>Nada encontrado para “{query}”.</p>
          <Button variant="outline" size="sm" onClick={() => { setQuery(""); setArea("all"); }}>
            Limpar busca
          </Button>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.id} className="space-y-3" aria-labelledby={`area-${group.id}`}>
          <div>
            <h2 id={`area-${group.id}`} className="text-base font-semibold">
              {group.title} <span className="text-xs font-normal text-muted-foreground">({group.entries.length})</span>
            </h2>
            <p className="text-xs text-muted-foreground">{group.description}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {group.entries.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => navigate(entry.path)}
                className={cn(
                  "group flex flex-col gap-1 rounded-xl border border-border/50 bg-card/40 p-3 text-left",
                  "hover:border-primary/40 hover:bg-primary/5 transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                )}
              >
                <span className="flex items-center justify-between gap-2 text-sm font-medium">
                  {entry.title}
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </span>
                <span className="text-xs text-muted-foreground line-clamp-2">{entry.description}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
