import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { ConfirmDialog, useConfirm } from "@/components/ui/confirm-dialog";

function Harness({ onResult }: { onResult: (v: boolean) => void }) {
  const { confirm, ConfirmDialogElement } = useConfirm();
  return (
    <>
      <button
        onClick={async () => {
          onResult(await confirm({ title: "Excluir o documento X?" }));
        }}
      >
        abrir
      </button>
      {ConfirmDialogElement}
    </>
  );
}

describe("ConfirmDialog", () => {
  it("renders PT-BR defaults when open", () => {
    render(<ConfirmDialog open onOpenChange={() => {}} onConfirm={() => {}} />);
    expect(screen.getByText("Confirmar exclusão")).toBeInTheDocument();
    expect(screen.getByText("Esta ação não pode ser desfeita.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Excluir" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
  });

  it("useConfirm resolves true when Excluir is clicked", async () => {
    const results: boolean[] = [];
    render(<Harness onResult={(v) => results.push(v)} />);
    fireEvent.click(screen.getByText("abrir"));
    expect(await screen.findByText("Excluir o documento X?")).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    });
    await waitFor(() => expect(results).toEqual([true]));
  });

  it("useConfirm resolves false when Cancelar is clicked", async () => {
    const results: boolean[] = [];
    render(<Harness onResult={(v) => results.push(v)} />);
    fireEvent.click(screen.getByText("abrir"));
    await screen.findByText("Excluir o documento X?");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    });
    await waitFor(() => expect(results).toEqual([false]));
  });
});
