const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright-core");

async function run() {
  const base = process.env.NEXUS_FRONTEND_URL || "http://localhost:5173";
  const browser = await chromium.launch({
    channel: process.env.NEXUS_BROWSER_CHANNEL || "msedge",
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 820 },
    });
    const email = `nexus-browser-${randomUUID()}@example.test`;
    const password = randomUUID();

    const noHorizontalScroll = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
    await page.goto(base + "/");
    await page
      .getByRole("heading", { name: /Find your next product/ })
      .waitFor();
    await page.keyboard.press("Tab");
    assert.equal(
      await page.locator(":focus").textContent(),
      "Skip to main content",
    );
    assert.ok(await noHorizontalScroll(), "public landing fits on mobile");
    await page.getByRole("button", { name: "Dark mode" }).click();
    assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
    await page.getByRole("link", { name: "Browse products" }).click();
    await page.getByRole("heading", { name: "Catalog" }).waitFor();
    assert.ok(await noHorizontalScroll(), "public catalog fits on mobile");
    assert.equal(
      await page.getByRole("button", { name: "Add to cart" }).count(),
      0,
    );
    await page.getByLabel("Search products").fill("Demo storefront item");
    await page.getByRole("button", { name: "Apply filters" }).click();
    const sampleProduct = page.getByRole("article").filter({
      has: page.getByRole("heading", {
        name: "Demo storefront item",
        exact: true,
      }),
    });
    await sampleProduct
      .getByRole("link", { name: "View product" })
      .first()
      .click();
    const productUrl = page.url();
    await page.getByRole("link", { name: "Sign in to shop" }).click();
    await page.getByRole("link", { name: "Create an account" }).click();
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL("**/login");
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL(productUrl);
    await page.getByRole("button", { name: "Add to cart" }).waitFor();
    await page.getByRole("link", { name: "Back to catalog" }).click();
    await page.getByRole("heading", { name: "Catalog" }).waitFor();

    await page.reload();
    await page.getByRole("heading", { name: "Catalog" }).waitFor();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("token")),
      null,
    );
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("link", { name: /^Cart/ }).click();
    assert.ok(await noHorizontalScroll(), "cart fits on mobile");
    await page.getByRole("link", { name: "Manage shipping addresses" }).click();
    await page.getByRole("button", { name: "Add address" }).click();
    await page.getByLabel("Label").fill("Demo Home");
    await page.getByLabel("Recipient").fill("Demo Customer");
    await page.getByLabel("Street address").fill("123 Sample Street");
    await page.getByLabel("City").fill("Sample City");
    await page.getByLabel("Country").fill("India");
    await page.getByRole("button", { name: "Save address" }).click();
    await page.getByText("Address saved.").waitFor();
    await page.getByRole("link", { name: "Back to cart" }).click();
    await page
      .getByLabel("Shipping address")
      .selectOption({ label: "Demo Home - Sample City" });
    await page.getByRole("button", { name: "Checkout", exact: true }).click();
    await page.getByRole("heading", { name: "Order placed" }).waitFor();
    const orderId = (await page.getByText(/^Order #/).textContent()).split(
      "#",
    )[1];
    assert.match(orderId, /^[a-f0-9-]{36}$/);

    await page.getByRole("button", { name: "View my orders" }).click();
    await page.getByText("#" + orderId, { exact: true }).waitFor();
    await page.getByRole("link", { name: "AI Support" }).click();
    await page.getByRole("button", { name: "Where is my order?" }).click();
    await page.getByText(new RegExp("Your latest order.*" + orderId)).waitFor();
    await page.reload();
    await page
      .getByRole("complementary", { name: "Conversations" })
      .getByRole("button", { name: "Where is my order?", exact: true })
      .click();
    await page.getByText(new RegExp("Your latest order.*" + orderId)).waitFor();
    await page
      .getByRole("button", { name: "Find products", exact: true })
      .click();
    await page
      .getByText("Here are matching products from the Nexus catalog.")
      .waitFor();
    await page.locator(".support-products li").first().waitFor();

    await page.getByRole("link", { name: "Orders", exact: true }).click();
    const orderCard = page.locator(".card").filter({ hasText: orderId });
    await orderCard.getByRole("link", { name: "View details" }).click();
    await page.getByRole("heading", { name: "Status history" }).waitFor();
    assert.ok(await noHorizontalScroll(), "order details fit on mobile");
    await page.getByText("123 Sample Street").waitFor();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByText("Current status: cancelled").waitFor();

    await page.getByRole("link", { name: "Profile" }).click();
    await page.getByLabel("Display name").fill("Browser Test User");
    await page.getByRole("button", { name: "Save profile" }).click();
    await page.getByText("Profile saved.").waitFor();
    await page.reload();
    await page.waitForFunction(
      () =>
        document.querySelector("#display-name")?.value === "Browser Test User",
    );

    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL("**/login");
    await page.goto(base + "/orders");
    await page.waitForURL("**/login");
    execFileSync(
      "docker",
      [
        "compose",
        "exec",
        "-T",
        "postgres",
        "psql",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        "appuser",
        "-d",
        "authdb",
        "-c",
        `UPDATE users SET role='admin' WHERE email='${email}'`,
      ],
      { stdio: "pipe" },
    );
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("link", { name: "Admin dashboard" }).click();
    await page
      .getByRole("heading", { name: "Orders over the last 30 days" })
      .waitFor();
    await page.getByRole("link", { name: "Manage users" }).click();
    await page.getByLabel("Search by email or name").fill(email);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByRole("row")
      .filter({ hasText: email })
      .getByText("Your account")
      .waitFor();

    await page.goto(base + "/this-page-does-not-exist");
    await page.getByRole("heading", { name: "Page not found" }).waitFor();

    console.log(
      "Browser public storefront, mobile layout, keyboard navigation, registration, session restore, cart, shipping address, checkout, order history, status timeline, cancellation, support, logout and admin dashboard passed.",
    );
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
