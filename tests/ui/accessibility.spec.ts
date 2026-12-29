import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("UI Accessibility Tests", () => {
  const criticalRoutes = [
    { path: "/dashboard", name: "Dashboard" },
    { path: "/dp-intelligence", name: "DP Intelligence" },
    { path: "/peo-dp", name: "PEO-DP" },
  ];

  for (const route of criticalRoutes) {
    test(`${route.name} should meet WCAG 2.1 AA standards`, async ({ page }) => {
      // Navigate to the route
      await page.goto(route.path);

      // Wait for content to load
      await page.waitForLoadState("networkidle");

      // Run comprehensive accessibility tests
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();

      // Expect no violations
      expect(
        accessibilityScanResults.violations,
        `WCAG 2.1 AA violations found on ${route.name}: ${JSON.stringify(accessibilityScanResults.violations, null, 2)}`
      ).toHaveLength(0);
    });

    test(`${route.name} should have proper color contrast`, async ({ page }) => {
      // Navigate to the route
      await page.goto(route.path);

      // Wait for content to load
      await page.waitForLoadState("networkidle");

      // Run axe focused on color contrast
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(["wcag2aa"])
        .include("body")
        .analyze();

      // Filter for color contrast violations
      const contrastViolations = accessibilityScanResults.violations.filter(
        violation => violation.id.includes("color-contrast") || violation.tags.includes("wcag2aa")
      );

      // Expect no color contrast violations (minimum 4.5:1 for normal text)
      expect(contrastViolations, `Color contrast violations found on ${route.name}`).toHaveLength(
        0
      );
    });
  }

  test("should have proper heading hierarchy", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // Check for proper heading hierarchy
    const accessibilityScanResults = await new AxeBuilder({ page }).withTags(["wcag2a"]).analyze();

    const headingViolations = accessibilityScanResults.violations.filter(violation =>
      violation.id.includes("heading")
    );

    expect(headingViolations, "Heading hierarchy violations found").toHaveLength(0);
  });

  test("should have proper form labels", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // Check for form label accessibility
    const accessibilityScanResults = await new AxeBuilder({ page }).withTags(["wcag2a"]).analyze();

    const labelViolations = accessibilityScanResults.violations.filter(
      violation => violation.id.includes("label") || violation.id.includes("form")
    );

    expect(labelViolations, "Form label violations found").toHaveLength(0);
  });

  test("should have sufficient color contrast for UI components", async ({ page }) => {
    // The swatches use the app's own theme tokens, read from the running app (the
    // previous version hard-coded a palette that the app does not use, so it could
    // neither catch nor confirm a real contrast problem).
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");
    const pairs: Array<[string, string, string]> = [
      ["Primary Button Text", "primary", "primary-foreground"],
      ["Secondary Button Text", "secondary", "secondary-foreground"],
      ["Success Message", "success", "success-foreground"],
      ["Warning Message", "warning", "warning-foreground"],
      ["Error Message", "destructive", "destructive-foreground"],
      ["Info Message", "info", "info-foreground"],
      ["Status Active", "status-active", "status-active-foreground"],
      ["Status Inactive", "status-inactive", "status-inactive-foreground"],
      ["Base text with high contrast", "background", "foreground"],
      ["Muted text on page background", "background", "muted-foreground"],
      ["Card text", "card", "card-foreground"],
      ["Muted text on cards", "card", "muted-foreground"],
    ];
    const tokens = await page.evaluate((names: string[]) => {
      const styles = getComputedStyle(document.documentElement);
      return Object.fromEntries(names.map(n => [n, styles.getPropertyValue(`--${n}`).trim()]));
    }, [...new Set(pairs.flatMap(([, bg, fg]) => [bg, fg]))]);
    for (const [label, bg, fg] of pairs) {
      expect(tokens[bg], `theme token --${bg} (${label})`).toBeTruthy();
      expect(tokens[fg], `theme token --${fg} (${label})`).toBeTruthy();
    }

    await page.setContent(`
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <title>Contraste dos tokens do tema</title>
          <style>
            body { margin: 20px; font-family: system-ui, -apple-system, sans-serif; background: hsl(${tokens.background}); color: hsl(${tokens.foreground}); }
            .component { margin: 10px 0; padding: 12px; font-size: 14px; }
          </style>
        </head>
        <body>
          <main>
            <h1>UI Component Color Contrast Test</h1>
            ${pairs.map(([label, bg, fg]) => `<div class="component" style="background: hsl(${tokens[bg]}); color: hsl(${tokens[fg]})">${label}</div>`).join("\n")}
          </main>
        </body>
      </html>
    `);

    // Run axe on the theme swatches
    const results = await new AxeBuilder({ page }).withTags(["wcag2aa", "wcag21aa"]).analyze();

    // Filter for contrast issues
    const contrastIssues = results.violations.filter(v => v.id === "color-contrast");

    expect(
      contrastIssues,
      "UI components should have sufficient contrast (4.5:1 for normal text, 3:1 for large text)"
    ).toHaveLength(0);
  });

  test("should have keyboard-accessible interactive elements", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // Check for keyboard accessibility violations
    const accessibilityScanResults = await new AxeBuilder({ page }).withTags(["wcag2a"]).analyze();

    const keyboardViolations = accessibilityScanResults.violations.filter(
      violation =>
        violation.id.includes("keyboard") ||
        violation.id.includes("focus") ||
        violation.id.includes("tabindex")
    );

    expect(keyboardViolations, "Keyboard accessibility violations found").toHaveLength(0);
  });

  test("should have proper landmark regions", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // Check for landmark region violations
    const accessibilityScanResults = await new AxeBuilder({ page }).withTags(["wcag2a"]).analyze();

    const landmarkViolations = accessibilityScanResults.violations.filter(
      violation => violation.id.includes("landmark") || violation.id.includes("region")
    );

    expect(landmarkViolations, "Landmark region violations found").toHaveLength(0);
  });

  test("should not have duplicate IDs", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // Check for duplicate ID violations
    const accessibilityScanResults = await new AxeBuilder({ page }).analyze();

    const duplicateIdViolations = accessibilityScanResults.violations.filter(
      violation => violation.id === "duplicate-id"
    );

    expect(duplicateIdViolations, "Duplicate ID violations found").toHaveLength(0);
  });

  test("should have proper alt text for images", async ({ page }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // Check for image alt text violations
    const accessibilityScanResults = await new AxeBuilder({ page }).withTags(["wcag2a"]).analyze();

    const imageViolations = accessibilityScanResults.violations.filter(
      violation => violation.id.includes("image") || violation.id.includes("img")
    );

    expect(imageViolations, "Image accessibility violations found").toHaveLength(0);
  });
});
