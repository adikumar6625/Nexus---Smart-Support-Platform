class CheckoutError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    throw new CheckoutError(
      400,
      "Checkout requires 1 to 30 distinct products.",
    );
  }

  const productIds = new Set();
  return items
    .map((item) => {
      if (
        !item ||
        typeof item.productId !== "string" ||
        !/^[a-f0-9]{24}$/i.test(item.productId) ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 99
      ) {
        throw new CheckoutError(
          400,
          "Each item needs a valid product ID and a quantity from 1 to 99.",
        );
      }
      const id = item.productId.toLowerCase();
      if (productIds.has(id))
        throw new CheckoutError(400, "Each product may appear only once.");
      productIds.add(id);
      return { productId: id, quantity: item.quantity };
    })
    .sort((first, second) => first.productId.localeCompare(second.productId));
}

module.exports = { CheckoutError, normalizeOrderItems };
