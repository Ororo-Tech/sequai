import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const path = "/pricing";

test.describe("pricing page", () => {
  test("given: an anonymous user, should: show correct page title and headings", async ({
    page,
  }) => {
    await page.goto(path);

    // Check page title
    await expect(page).toHaveTitle(/pricing/i);

    // Check main headings
    await expect(
      page.getByRole("heading", { level: 1, name: /pricing/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: /choose your plan/i }),
    ).toBeVisible();

    // Check description text
    await expect(
      page.getByText(
        /start free\. upgrade when you need more documents, more people or the assistant\./i,
      ),
    ).toBeVisible();
  });

  test("given: an anonymous user, should: show monthly/annual tabs with correct pricing", async ({
    page,
  }) => {
    await page.goto(path);

    // Check initial state (annual by default)
    await expect(page.getByRole("tab", { name: /annual/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    // Verify annual prices
    await expect(page.getByText("$25 /user per month")).toBeVisible();
    await expect(page.getByText("$45 /user per month")).toBeVisible();

    // Switch to monthly
    await page.getByRole("tab", { name: /monthly/i }).click();
    await expect(page.getByRole("tab", { name: /monthly/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    // Verify monthly prices
    await expect(page.getByText("$30 /user per month")).toBeVisible();
    await expect(page.getByText("$55 /user per month")).toBeVisible();

    // Check save annually message appears only on monthly tab
    const saveAnnuallyText = page.getByText(
      /pay for 10 months and get 12 on the annual plan/i,
    );
    await expect(saveAnnuallyText).toBeVisible();

    // Switch back to annual and verify message disappears
    await page.getByRole("tab", { name: /annual/i }).click();
    await expect(saveAnnuallyText).not.toBeVisible();
  });

  test("given: an anonymous user, should: show all pricing tiers with correct features", async ({
    page,
  }) => {
    await page.goto(path);

    // Check "Most Popular" badge on Company tier
    await expect(page.getByText(/most popular/i)).toBeVisible();

    // Verify each tier's features
    const features = [
      "5 documents a month",
      "Booking forms and sale rooms",
      "Unlimited documents",
      "AI assistant",
      "Up to 5 members",
      "Up to 25 members",
    ];
    for (const feature of features) {
      await expect(page.getByText(feature)).toBeVisible();
    }

    // Verify Enterprise tier features
    const enterpriseFeatures = [
      "More than 25 members",
      "Custom terms, agreed with our team",
    ];
    for (const feature of enterpriseFeatures) {
      await expect(page.getByText(feature)).toBeVisible();
    }
  });

  test("given: an anonymous user, should: have working links for free and enterprise tiers", async ({
    page,
  }) => {
    await page.goto(path);

    // Check free tier "Get Started" link
    await expect(
      page.getByRole("link", { name: /get started/i }),
    ).toHaveAttribute("href", "/register");

    // Check Enterprise tier "Contact Sales" link
    await expect(
      page.getByRole("link", { name: /contact sales/i }),
    ).toHaveAttribute("href", "/contact-sales");
  });

  test("given: an anonymous user, should: lack any automatically detectable accessibility issues", async ({
    page,
  }) => {
    await page.goto(path);

    const accessibilityScanResults = await new AxeBuilder({ page })
      .disableRules(["color-contrast"])
      .analyze();

    expect(accessibilityScanResults.violations).toEqual([]);
  });
});
