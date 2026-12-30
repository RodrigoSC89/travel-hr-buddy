import { test, expect } from "@playwright/test";

test.describe("Maintenance Planner Module", () => {
  // The planner was consolidated into the maintenance hub (/maintenance/planner redirects
  // there); active jobs are the "Em Execução" figure.
  test("loads maintenance planner and shows active jobs", async ({ page }) => {
    await page.goto("/maintenance/planner");
    await expect(page).toHaveURL(/\/maintenance$/);
    await expect(page.getByText("Em Execução").first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole("button", { name: /Nova OS/i }).first()).toBeVisible();
  });

  test("create new maintenance job", async ({ page }) => {
    await page.goto("/maintenance/planner");
    await page.getByRole("button", { name: /Nova OS/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Título").fill("Substituição preventiva");
    await dialog.getByLabel("Componente").fill("Gerador Diesel");
    await dialog.getByRole("button", { name: "Criar Ordem de Serviço" }).click();
    await expect(page.getByText("Ordem de serviço criada")).toBeVisible({ timeout: 5000 });
  });

  test("displays maintenance history", async ({ page }) => {
    await page.goto("/maintenance/history");
    await expect(page.getByText("Histórico de Manutenção")).toBeVisible({ timeout: 10000 });
  });

  // Analytics now lives on the hub overview as the backlog analytics card.
  test("shows maintenance analytics", async ({ page }) => {
    await page.goto("/maintenance");
    await expect(page.getByText("Maintenance Backlog Analytics")).toBeVisible({ timeout: 10000 });
  });
});

// PEO-DP lives at /peo-dp. /safety/peo-dp* is not a route: these checks used to pass on the
// "Rota não encontrada" page, which prints the requested path (".../peo-dp/logs").
test.describe("PEO-DP Module", () => {
  test("loads PEO-DP dashboard", async ({ page }) => {
    await page.goto("/peo-dp");
    await expect(page.getByRole("heading", { name: /PEO-DP/i }).first()).toBeVisible({ timeout: 10000 });
  });

  test("create new emergency plan", async ({ page }) => {
    await page.goto("/peo-dp");
    await page.getByRole("button", { name: /Novo Plano|New Plan/i }).click();
    await expect(page.getByRole("dialog").getByText(/Criar (Novo )?Plano|Create Plan/i).first()).toBeVisible({ timeout: 5000 });
  });

  test("displays simulation page", async ({ page }) => {
    await page.goto("/peo-dp");
    await page.getByRole("tab", { name: /Simulador/i }).click();
    await expect(page.getByRole("tabpanel").getByText(/Simula(ção|dor)|Simulation/i).first()).toBeVisible({ timeout: 10000 });
  });

  test("shows logs page", async ({ page }) => {
    await page.goto("/peo-dp");
    await page.getByRole("tab", { name: /Logbook/i }).first().click();
    await expect(page.getByRole("tabpanel").getByText(/Logbook|Logs|Histórico|Registro/i).first()).toBeVisible({ timeout: 10000 });
  });
});

// SGSO lives at /sgso; /compliance/sgso* only renders the generic compliance hub.
test.describe("SGSO Module", () => {
  test("loads SGSO dashboard", async ({ page }) => {
    await page.goto("/sgso");
    await expect(page.getByRole("heading", { name: /SGSO/ }).first()).toBeVisible({ timeout: 10000 });
  });

  test("navigate to audits page", async ({ page }) => {
    await page.goto("/sgso");
    await page.getByRole("tab", { name: /^Auditorias$/ }).click();
    await expect(page.getByRole("tabpanel").getByText(/Audit|Auditoria/i).first()).toBeVisible({ timeout: 10000 });
  });

  test("displays findings page", async ({ page }) => {
    await page.goto("/sgso");
    await page.getByRole("tab", { name: /^NCs$/ }).click();
    await expect(page.getByRole("tabpanel").getByText(/Não Conformidade|NC|Findings|Constatações/i).first()).toBeVisible({ timeout: 10000 });
  });
});

// The ISM module is /ism-code; /audits/ism* is not a route (same false pass as above).
test.describe("ISM Audit Module", () => {
  test("loads ISM audit dashboard", async ({ page }) => {
    await page.goto("/ism-code");
    await expect(page.getByRole("heading", { name: /ISM Code/i }).first()).toBeVisible({ timeout: 10000 });
  });

  // ISM audits are registered in the Compliance hub (audits tab); the type is a native
  // select labelled "Tipo de auditoria".
  test("create new audit", async ({ page }) => {
    await page.goto("/compliance?tab=audits");
    await page.getByRole("button", { name: /Nova Auditoria|New Audit/i }).click();
    await page.getByLabel("Tipo de auditoria").selectOption("Interna");
    await page.getByRole("button", { name: /Registrar auditoria/i }).click();
    await expect(page.getByText(/registrada com sucesso|created successfully/i)).toBeVisible({ timeout: 5000 });
  });

  test("displays findings page", async ({ page }) => {
    await page.goto("/ism-code");
    await page.getByRole("tab", { name: /CAPA/ }).click();
    await expect(page.getByRole("tabpanel").getByText(/CAPA|Não Conformidade|Findings/i).first()).toBeVisible({ timeout: 10000 });
  });

  test("shows checklists page", async ({ page }) => {
    await page.goto("/ism-code");
    await page.getByRole("tab", { name: /16 Elementos/ }).click();
    await expect(page.getByRole("tabpanel").getByText(/16 Elementos/).first()).toBeVisible({ timeout: 10000 });
  });
});
