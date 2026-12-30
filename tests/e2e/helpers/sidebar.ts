import { expect, type Page } from "@playwright/test";

/**
 * Opens a group of the side menu (e.g. "Compliance") so its links can be clicked.
 * The menu shows one area expanded at a time; links of a collapsed area are not
 * rendered, so a spec that navigates through the menu has to open the area first,
 * as a user does.
 */
export async function openSidebarGroup(page: Page, group: RegExp): Promise<void> {
  const trigger = page.getByRole("button", { name: group }).first();
  await expect(trigger).toBeVisible({ timeout: 15000 });
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click();
  }
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
}
