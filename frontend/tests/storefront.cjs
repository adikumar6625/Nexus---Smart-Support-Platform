const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { chromium } = require("playwright-core");

async function run() {
  const base = process.env.NEXUS_FRONTEND_URL || "http://localhost:5173";
  const browser = await chromium.launch({ channel: process.env.NEXUS_BROWSER_CHANNEL || "msedge" });
  try {
    const page = await browser.newPage();
    const email = `nexus-browser-${randomUUID()}@example.test`;
    const password = randomUUID();

    await page.goto(base + "/signup");
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL("**/login");
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("heading", { name: "Catalog" }).waitFor();

    await page.reload();
    await page.getByRole("heading", { name: "Catalog" }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("token")), null);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("link", { name: /^Cart/ }).click();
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
    await page.getByLabel("Shipping address").selectOption({ label: "Demo Home - Sample City" });
    await page.getByRole("button", { name: "Checkout", exact: true }).click();
    await page.getByRole("heading", { name: "Order placed" }).waitFor();
    const orderId = (await page.getByText(/^Order #/).textContent()).split("#")[1];
    assert.match(orderId, /^[a-f0-9-]{36}$/);

    await page.getByRole("button", { name: "View my orders" }).click();
    await page.getByText("#" + orderId, { exact: true }).waitFor();
    await page.getByRole("link", { name: "AI Support" }).click();
    await page.getByRole("button", { name: "Where is my order?" }).click();
    await page.getByText(new RegExp("Your latest order.*" + orderId)).waitFor();

    await page.getByRole("link", { name: "Orders", exact: true }).click();
    const orderCard = page.locator(".card").filter({ hasText: orderId });
    await orderCard.getByRole("link", { name: "View details" }).click();
    await page.getByRole("heading", { name: "Status history" }).waitFor();
    await page.getByText("123 Sample Street").waitFor();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByText("Current status: cancelled").waitFor();

    await page.getByRole("link", { name: "Profile" }).click();
    await page.getByLabel("Display name").fill("Browser Test User");
    await page.getByRole("button", { name: "Save profile" }).click();
    await page.getByText("Profile saved.").waitFor();
    await page.reload();
    await page.waitForFunction(() => document.querySelector("#display-name")?.value === "Browser Test User");

    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL("**/login");
    await page.goto(base + "/orders");
    await page.waitForURL("**/login");
    console.log("Browser registration, session restore, cart, shipping address, checkout, order history, status timeline, cancellation, support and logout passed.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
