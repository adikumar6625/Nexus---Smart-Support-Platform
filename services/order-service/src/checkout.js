class CheckoutError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    throw new CheckoutError(400, "Checkout requires 1 to 30 distinct products.");
  }

  const productIds = new Set();
  return items.map((item) => {
    if (!item || typeof item.productId !== "string" || !/^[a-f0-9]{24}$/i.test(item.productId)
      || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
      throw new CheckoutError(400, "Each item needs a valid product ID and a quantity from 1 to 99.");
    }
    const id = item.productId.toLowerCase();
    if (productIds.has(id)) throw new CheckoutError(400, "Each product may appear only once.");
    productIds.add(id);
    return { productId: id, quantity: item.quantity };
  }).sort((first, second) => first.productId.localeCompare(second.productId));
}

async function resolveOrderItems(items, productServiceUrl, fetchProduct = fetch) {
  const normalized = normalizeOrderItems(items);
  if (!productServiceUrl) throw new CheckoutError(503, "Product service is unavailable.");
  const baseUrl = productServiceUrl.replace(/\/+$/, "");
  try {
    return await Promise.all(normalized.map(async ({ productId, quantity }) => {
      const response = await fetchProduct(`${baseUrl}/${productId}`, {
        signal: AbortSignal.timeout(3000),
      });
      if (response.status === 404) throw new CheckoutError(409, "An item is no longer available.");
      if (!response.ok) throw new Error("Catalog lookup failed.");
      const product = await response.json();
      if (typeof product.name !== "string" || !Number.isFinite(product.price) || product.price < 0) {
        throw new Error("Invalid catalog data.");
      }
      if (Number.isSafeInteger(product.stock) && quantity > product.stock) {
        throw new CheckoutError(409, "Requested quantity exceeds current catalog stock.");
      }
      return { productId, quantity, name: product.name, price: product.price };
    }));
  } catch (error) {
    if (error instanceof CheckoutError) throw error;
    throw new CheckoutError(503, "Product service is unavailable. Try again shortly.");
  }
}

module.exports = { CheckoutError, normalizeOrderItems, resolveOrderItems };
