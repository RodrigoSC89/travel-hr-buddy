import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export const SAMPLE_DATA_TOOLTIP =
  "Valores ilustrativos — conecte dados reais para ver números da sua frota.";

interface SampleDataBadgeProps {
  className?: string;
  label?: string;
}

/** Marca widgets que estão exibindo dados ilustrativos (fallback) em vez de dados reais. */
export function SampleDataBadge({ className, label = "Dados de exemplo" }: SampleDataBadgeProps) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            tabIndex={0}
            aria-label={`${label}: ${SAMPLE_DATA_TOOLTIP}`}
            className={cn(
              "shrink-0 cursor-help border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium",
              className,
            )}
          >
            {label}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>{SAMPLE_DATA_TOOLTIP}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default SampleDataBadge;
