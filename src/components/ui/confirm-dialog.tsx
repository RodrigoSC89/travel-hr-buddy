/**
 * confirm-dialog — confirmação padrão para ações destrutivas.
 *
 * - `ConfirmDialog`: componente controlado (open/onOpenChange) baseado no AlertDialog shadcn.
 * - `useConfirm()`: uso imperativo — `if (await confirm({ title: "Excluir X?" })) { ... }`.
 */
import * as React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ConfirmOptions {
  title?: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Estilo do botão de confirmação (padrão: destructive) */
  destructive?: boolean;
}

export interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  onCancel?: () => void;
}

export const CONFIRM_DEFAULTS = {
  title: "Confirmar exclusão",
  description: "Esta ação não pode ser desfeita.",
  confirmLabel: "Excluir",
  cancelLabel: "Cancelar",
} as const;

export function ConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  onCancel,
  title = CONFIRM_DEFAULTS.title,
  description = CONFIRM_DEFAULTS.description,
  confirmLabel = CONFIRM_DEFAULTS.confirmLabel,
  cancelLabel = CONFIRM_DEFAULTS.cancelLabel,
  destructive = true,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
        onOpenChange(next);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            className={cn(destructive && buttonVariants({ variant: "destructive" }))}
            onClick={() => {
              onConfirm();
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/**
 * Hook imperativo. Renderize `ConfirmDialogElement` no JSX do componente.
 * `confirm()` resolve `true` em "Excluir" e `false` em "Cancelar"/fechar.
 */
export function useConfirm() {
  const [state, setState] = React.useState<{ open: boolean; opts: ConfirmOptions }>({
    open: false,
    opts: {},
  });
  const resolverRef = React.useRef<((value: boolean) => void) | null>(null);

  const settle = React.useCallback((value: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    resolve?.(value);
  }, []);

  const confirm = React.useCallback(
    (opts: ConfirmOptions = {}) => {
      // Resolve qualquer confirmação pendente como cancelada
      settle(false);
      return new Promise<boolean>((resolve) => {
        resolverRef.current = resolve;
        setState({ open: true, opts });
      });
    },
    [settle],
  );

  React.useEffect(() => () => settle(false), [settle]);

  const ConfirmDialogElement = (
    <ConfirmDialog
      {...state.opts}
      open={state.open}
      onOpenChange={(open) => {
        setState((s) => ({ ...s, open }));
        if (!open) settle(false);
      }}
      onConfirm={() => settle(true)}
    />
  );

  return { confirm, ConfirmDialogElement };
}

export default ConfirmDialog;
