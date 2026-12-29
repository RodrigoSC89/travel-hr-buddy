/**
 * Round 9 a11y: a role="tablist" may contain only tabs (the module launcher button sat
 * inside it), and sidebar navigation must be real links, not buttons calling navigate().
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { Ship } from "lucide-react";
import { Tabs, TabsList } from "@/components/ui/tabs";
import { TabTriggerWithModules, ModuleLauncherButton } from "@/components/ui/TabTriggerWithModules";

describe("hub tabs", () => {
  it("tablist contains only tabs even when the tab has modules", () => {
    const open = vi.fn();
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabTriggerWithModules tabId="a" label="A" icon={Ship} modules={[{ id: "m", name: "M" } as never]} />
          <TabTriggerWithModules tabId="b" label="B" icon={Ship} />
        </TabsList>
        <ModuleLauncherButton onClick={open} />
      </Tabs>,
    );
    const list = screen.getByRole("tablist");
    const interactive = list.querySelectorAll("button, a, [tabindex]");
    interactive.forEach((el) => expect(el.getAttribute("role")).toBe("tab"));
    expect(interactive.length).toBe(2);
    const launcher = screen.getByRole("button", { name: /Módulos especializados/ });
    expect(list.contains(launcher)).toBe(false);
    launcher.click();
    expect(open).toHaveBeenCalledOnce();
  });

  it("every mega hub renders the launcher outside its TabsList", () => {
    for (const hub of ["Ops", "Command", "Tracking", "Compliance", "AI", "Workbench", "Maintenance"]) {
      const s = readFileSync(`src/pages/mega-hubs/${hub}MegaHub.tsx`, "utf8");
      const list = s.slice(s.indexOf("<TabsList"), s.indexOf("</TabsList>"));
      expect(list, hub).not.toMatch(/onOpenLauncher|ModuleLauncherButton/);
      expect(s, hub).toMatch(/<\/TabsList>\s*<ModuleLauncherButton/);
    }
  });
});

describe("sidebar", () => {
  it("navigation items are links inside a <nav>", () => {
    const s = readFileSync("src/components/layout/app-sidebar.tsx", "utf8");
    expect(s).toMatch(/<nav aria-label=/);
    expect(s).toMatch(/<Link\s+to=\{item\.path/);
    expect(s).not.toMatch(/onClick=\{\(\) => handleItemClick\(item\.path\)\}/);
  });
});
