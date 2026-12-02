const products = [
  {
    name: "Studio Wireless Headphones",
    category: "Audio",
    price: 89.5,
    description: "Over-ear Bluetooth headphones with a detachable cable.",
  },
  {
    name: "Compact USB-C Dock",
    category: "Accessories",
    price: 49.95,
    description: "A travel dock with HDMI, USB-A and USB-C power pass-through.",
  },
  {
    name: "Desk Light",
    category: "Workspace",
    price: 39.0,
    description: "Dimmable LED desk light with an adjustable arm.",
  },
];

async function main() {
  const token = process.env.NEXUS_ADMIN_TOKEN;
  if (!token)
    throw new Error(
      "Set NEXUS_ADMIN_TOKEN to a local administrator access token.",
    );
  const base = (
    process.env.NEXUS_GATEWAY_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");
  const list = await fetch(base + "/products", {
    signal: AbortSignal.timeout(5000),
  });
  if (!list.ok) throw new Error("Catalog returned HTTP " + list.status);
  const existing = new Set((await list.json()).map((product) => product.name));
  for (const product of products) {
    if (existing.has(product.name)) continue;
    const result = await fetch(base + "/products", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(product),
      signal: AbortSignal.timeout(5000),
    });
    if (!result.ok) throw new Error("Catalog returned HTTP " + result.status);
    console.log("Added " + product.name);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
