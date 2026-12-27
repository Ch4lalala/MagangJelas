import { expect, test } from "@playwright/test";

test.use({ locale: "en-US" });

test("halaman pertama terbuka dalam dua bahasa", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Magang IT yang membayar pesertanya",
  );

  await page.getByRole("link", { name: "Read in English" }).click();
  await expect(page).toHaveURL("/en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.getByRole("link", { name: "Baca dalam bahasa Indonesia" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "id");
});
