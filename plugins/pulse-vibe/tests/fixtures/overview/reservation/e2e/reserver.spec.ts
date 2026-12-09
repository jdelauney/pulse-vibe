import { expect, test } from "@playwright/test";

test.describe("Réserver un créneau", () => {
  test("US-002-1 – Il reste une place : la réservation est confirmée", async ({ page }) => {
    await page.goto("/ateliers");
    await expect(page.getByText("Votre place est réservée")).toBeVisible();
  });
});
