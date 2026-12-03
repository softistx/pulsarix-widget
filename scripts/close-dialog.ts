/**
 * Closes the open dialog with Escape. Since material 3.359.4 a tooltip opens on hover only, so the
 * one still open under the pointer after a click takes the first Escape (a tooltip is the topmost
 * layer): the pointer leaves first, and Escape is pressed again until the dialog is gone.
 */
export const closeDialog = async (page: import("playwright-core").Page) => {
  await page.mouse.move(2, 2);
  await page.waitForTimeout(400);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    if ((await page.getByRole("dialog").count()) === 0) return;
  }
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 2000 });
};
