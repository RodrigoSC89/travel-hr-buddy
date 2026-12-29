/**
 * TabTriggerWithModules - Tab trigger com botão para abrir Module Launcher
 * v3.0 - Launcher button moved outside the tablist (ModuleLauncherButton)
 */
import React from 'react';
import { TabsTrigger } from '@/components/ui/tabs';
import { Grid3X3 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AbsorbedModule } from '@/components/ui/HubModulesBrowser';
import { cn } from '@/lib/utils';

interface TabTriggerWithModulesProps {
  tabId: string;
  label: string;
  icon: LucideIcon;
  modules?: AbsorbedModule[];
  activeColor?: string;
  onModuleSelect?: (moduleId: string) => void;
  onOpenLauncher?: () => void;
}

export function TabTriggerWithModules({
  tabId,
  label,
  icon: Icon,
  activeColor = 'bg-primary text-primary-foreground',
}: TabTriggerWithModulesProps) {
  // Only the tab itself lives inside the tablist: a role="tablist" may contain only tabs.
  // The module launcher is a separate button rendered next to the list
  // (ModuleLauncherButton).
  return (
    <TabsTrigger
      value={tabId}
      className={cn("gap-2", `data-[state=active]:${activeColor}`)}
    >
      <Icon className="h-4 w-4" />
      {label}
    </TabsTrigger>
  );
}

/** Opens the hub's module launcher; rendered outside the tablist. */
export function ModuleLauncherButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "my-2 h-8 shrink-0 px-2.5 rounded-md border border-border/40 flex items-center gap-1.5 text-xs",
        "bg-muted/50 hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors",
        className,
      )}
      data-testid="module-launcher-button"
    >
      <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
      Módulos especializados
    </button>
  );
}

export default TabTriggerWithModules;
