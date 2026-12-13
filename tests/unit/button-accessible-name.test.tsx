import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "@/components/ui/button";

describe("Button accessible name", () => {
  it("comes from the visible content, including mixed content", () => {
    render(
      <>
        <Button>Entrar</Button>
        <Button><span aria-hidden="true">G</span> Continuar com Google</Button>
      </>,
    );
    expect(screen.getByRole("button", { name: "Entrar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Continuar com Google/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Botão Nautilus" })).toBeNull();
  });
  it("uses an explicit label when given", () => {
    render(<Button ariaLabel="Fechar painel">×</Button>);
    expect(screen.getByRole("button", { name: "Fechar painel" })).toBeTruthy();
  });
});
