import { expect, test, type Page } from "@playwright/test";

const FEATURED = [
  "Fold Lounge Chair",
  "Low Tide Sofa",
  "Ledger Dining Table",
  "Hollis Floor Lamp",
  "Ridge Bookshelf",
  "Penny Side Table",
  "Sill Sideboard",
  "Pitch Stool",
];

const catalogue = (page: Page) => page.getByRole("list", { name: "Catalogue" });
const cardNames = (page: Page) => catalogue(page).getByRole("heading", { level: 3 });
const bagButton = (page: Page) => page.getByRole("button", { name: /^Bag, \d+ items?$/ });
const bagDialog = (page: Page) => page.getByRole("dialog", { name: "Your bag" });

let pageErrors: string[];
let foreignRequests: string[];
let failedRequests: string[];

test.beforeEach(async ({ page, baseURL }) => {
  pageErrors = [];
  foreignRequests = [];
  failedRequests = [];
  const origin = new URL(baseURL!).origin;
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("requestfailed", (r) => failedRequests.push(`${r.url()} ${r.failure()?.errorText}`));
  page.on("request", (r) => {
    const url = r.url();
    if (!url.startsWith("data:") && new URL(url).origin !== origin) foreignRequests.push(url);
  });
  await page.goto("/");
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
  expect(foreignRequests).toEqual([]);
  expect(failedRequests).toEqual([]);
});

test("introduces Hearthform", async ({ page }) => {
  await expect(page).toHaveTitle(/Hearthform/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Made for the room you come home to.",
  );
  await expect(page.getByRole("link", { name: "Skip to the catalogue" })).toBeAttached();
});

test("search and category filters combine, with an empty state", async ({ page }) => {
  await expect(cardNames(page)).toHaveText(FEATURED);
  await expect(page.getByText("8 pieces", { exact: true })).toBeVisible();

  const tables = page.getByRole("button", { name: "Tables", exact: true });
  await tables.click();
  await expect(tables).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(cardNames(page)).toHaveText(["Ledger Dining Table", "Penny Side Table"]);

  await page.getByLabel("Search the catalogue").fill("lamp");
  await expect(cardNames(page)).toHaveCount(0);
  const empty = page.getByText("Nothing matches that search.");
  await expect(empty).toBeVisible();

  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(empty).toBeHidden();
  await expect(cardNames(page)).toHaveText(["Hollis Floor Lamp"]);
  await expect(page.getByText("1 piece", { exact: true })).toBeVisible();

  await page.getByLabel("Search the catalogue").fill("coldharbour");
  await expect(cardNames(page)).toHaveText(["Ledger Dining Table", "Pitch Stool"]);

  await page.getByLabel("Search the catalogue").fill("zzz");
  await page.getByRole("button", { name: "Show every piece" }).click();
  await expect(page.getByLabel("Search the catalogue")).toHaveValue("");
  await expect(cardNames(page)).toHaveText(FEATURED);
});

test("sort orders by price and keeps filters applied", async ({ page }) => {
  const sort = page.getByLabel("Sort by");
  await sort.selectOption({ label: "Price: low to high" });
  await expect(cardNames(page)).toHaveText([
    "Pitch Stool",
    "Hollis Floor Lamp",
    "Penny Side Table",
    "Fold Lounge Chair",
    "Ridge Bookshelf",
    "Sill Sideboard",
    "Ledger Dining Table",
    "Low Tide Sofa",
  ]);

  await page.getByRole("button", { name: "Seating", exact: true }).click();
  await expect(cardNames(page)).toHaveText(["Pitch Stool", "Fold Lounge Chair", "Low Tide Sofa"]);

  await sort.selectOption({ label: "Price: high to low" });
  await expect(cardNames(page)).toHaveText(["Low Tide Sofa", "Fold Lounge Chair", "Pitch Stool"]);

  await sort.selectOption({ label: "Featured" });
  await expect(cardNames(page)).toHaveText(["Fold Lounge Chair", "Low Tide Sofa", "Pitch Stool"]);
});

test("quick view adds to the bag, merges, and the bag adjusts down to empty", async ({ page }) => {
  await expect(bagButton(page)).toHaveAccessibleName("Bag, 0 items");

  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Quick view Fold Lounge Chair" }).click();
    const detail = page.getByRole("dialog", { name: "Fold Lounge Chair" });
    await expect(detail).toBeVisible();
    await expect(detail).toContainText("Alder & Wren");
    await expect(detail).toContainText("$1,240.00");
    await expect(detail.getByRole("img", { name: "Fold Lounge Chair" })).toBeVisible();
    await detail.getByRole("button", { name: "Add to bag" }).click();
    await expect(detail).toBeHidden();
    await expect(bagButton(page)).toBeFocused();
  }
  await expect(bagButton(page)).toHaveAccessibleName("Bag, 2 items");
  await expect(bagButton(page)).toContainText("2");

  await bagButton(page).click();
  const bag = bagDialog(page);
  await expect(bag).toBeVisible();
  await expect(bag.getByRole("listitem")).toHaveCount(1);
  await expect(bag.getByRole("listitem")).toContainText("Fold Lounge Chair");
  await expect(bag.getByTestId("line-quantity")).toHaveText("2");
  await expect(bag.getByTestId("bag-total")).toHaveText("$2,480.00");

  await bag.getByRole("button", { name: "Increase Fold Lounge Chair" }).click();
  await expect(bag.getByTestId("line-quantity")).toHaveText("3");
  await expect(bag.getByTestId("bag-total")).toHaveText("$3,720.00");
  await expect(bagButton(page)).toHaveAccessibleName("Bag, 3 items");

  for (const [qty, total] of [["2", "$2,480.00"], ["1", "$1,240.00"]]) {
    await bag.getByRole("button", { name: "Decrease Fold Lounge Chair" }).click();
    await expect(bag.getByTestId("line-quantity")).toHaveText(qty);
    await expect(bag.getByTestId("bag-total")).toHaveText(total);
  }
  await expect(bagButton(page)).toHaveAccessibleName("Bag, 1 item");

  await bag.getByRole("button", { name: "Decrease Fold Lounge Chair" }).click();
  await expect(bag.getByRole("listitem")).toHaveCount(0);
  await expect(bag).toContainText("Your bag is empty.");
  await expect(bag.getByTestId("bag-total")).toHaveText("$0.00");
  await expect(bag.getByRole("button", { name: "Check out" })).toBeDisabled();
  await expect(bagButton(page)).toHaveAccessibleName("Bag, 0 items");
});

test("checkout is disabled when empty and demo-only when not", async ({ page }) => {
  await bagButton(page).click();
  const bag = bagDialog(page);
  await expect(bag.getByRole("button", { name: "Check out" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(bag).toBeHidden();

  await page.getByRole("button", { name: "Quick view Pitch Stool" }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("button", { name: "Quick view Hollis Floor Lamp" }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();

  await bagButton(page).click();
  await expect(bag.getByRole("listitem")).toHaveCount(2);
  await expect(bag.getByTestId("bag-total")).toHaveText("$640.00");
  await bag.getByRole("button", { name: "Check out" }).click();
  await expect(bag.getByRole("status")).toHaveText(
    "This is a demo shop. No payment was taken and no order was placed.",
  );
});

test("dialogs close with the close button, Escape and a backdrop click", async ({ page }) => {
  const quick = page.getByRole("button", { name: "Quick view Ridge Bookshelf" });
  const detail = page.getByRole("dialog", { name: "Ridge Bookshelf" });

  await quick.click();
  await detail.getByRole("button", { name: "Close" }).click();
  await expect(detail).toBeHidden();

  await quick.click();
  await page.keyboard.press("Escape");
  await expect(detail).toBeHidden();

  await quick.click();
  await page.mouse.click(5, 5);
  await expect(detail).toBeHidden();
});

test("newsletter shows a demo-only status", async ({ page }) => {
  await page.getByLabel("Email address").fill("reader@example.com");
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.locator("[data-local-form]").getByRole("status")).toHaveText(
    "Thanks. This is a demo, so nothing was sent or saved.",
  );
});

test("mobile menu toggles its navigation", async ({ page, isMobile, viewport }) => {
  const toggle = page.getByRole("button", { name: "Menu" });
  const nav = page.getByRole("navigation", { name: "Main" });
  if ((viewport?.width ?? 0) > 800) {
    await expect(toggle).toBeHidden();
    await expect(nav).toBeVisible();
    return;
  }
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(nav).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "Rooms" }).click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(nav).toBeHidden();
});

test("layout has no overflow and no broken images", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const images = page.locator("img");
  expect(await images.count()).toBeGreaterThan(8);
  // Scroll each on-page image into view so lazy ones load; dialog images are checked as-is.
  for (const img of await page.locator("main img").all()) await img.scrollIntoViewIfNeeded();
  const broken = await images.evaluateAll((all) =>
    (all as HTMLImageElement[])
      .filter((i) => !i.complete || i.naturalWidth === 0)
      .map((i) => i.getAttribute("src")),
  );
  expect(broken).toEqual([]);
});
