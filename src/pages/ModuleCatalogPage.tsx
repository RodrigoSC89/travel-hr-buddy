/**
 * "Todos os módulos" — one searchable page listing every area and screen of the
 * platform, grouped the same way as the side menu. Respects role restrictions.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, LayoutGrid } from "lucide-react";
import { Input } from "@/components/ui/input";
import { SIDEBAR_ROUTES, type UserRole } from "@/config/sidebar-routes";
import { usePermissions } from "@/hooks/use-permissions";

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export default function ModuleCatalogPage() {
  const navigate = useNavigate();
  const { userRole } = usePermissions();
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const allowed = (roles?: UserRole[]) =>
      !roles || roles.length === 0 || (!!userRole && roles.includes(userRole as UserRole));
    const q = normalize(query.trim());
    return SIDEBAR_ROUTES
      .filter((g) => allowed(g.requiredRoles))
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (i) =>
            allowed(i.requiredRoles) &&
            i.path !== "/modulos" &&
            (!q || normalize(`${i.label} ${g.title}`).includes(q)),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [query, userRole]);

  const total = groups.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="container py-6 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <LayoutGrid className="h-6 w-6 text-primary" /> Todos os módulos
        </h1>
        <p className="text-sm text-muted-foreground">
          Encontre qualquer tela da plataforma. Organizado pelas mesmas áreas do menu.
        </p>
      </header>

      <div className="relative max-w-xl">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar módulo (ex.: docagem, certificados, combustível)"
          className="pl-9"
          aria-label="Buscar módulo"
        />
      </div>

      <p className="text-xs text-muted-foreground" aria-live="polite">
        {total} {total === 1 ? "módulo encontrado" : "módulos encontrados"}
      </p>

      {groups.length === 0 && (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          Nenhum módulo corresponde a “{query}”. Tente outra palavra.
        </div>
      )}

      {groups.map((group) => (
        <section key={group.title} className="space-y-3" aria-label={group.title}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{group.title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="flex items-center gap-3 rounded-xl border border-border/50 bg-card/40 p-3 text-left hover:border-primary/40 hover:bg-primary/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {Icon ? <Icon className="h-4 w-4 text-primary shrink-0" /> : <span>{item.emoji}</span>}
                  <span className="text-sm font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
