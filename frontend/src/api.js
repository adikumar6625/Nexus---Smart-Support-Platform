// Every request from the frontend goes through the API Gateway on port 3000,
// never directly to a microservice. This mirrors how the real system works.
const GATEWAY_URL = (import.meta.env.VITE_GATEWAY_URL || "http://localhost:3000").replace(/\/+$/, "");

async function request(path, { method = "GET", body, token, session, idempotencyKey } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${GATEWAY_URL}${path}`, {
    method,
    headers,
    credentials: session ? "include" : "omit",
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const error = new Error(data.error || `Request failed with status ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  signup: (email, password) =>
    request("/auth/signup", { method: "POST", body: { email, password } }),

  login: (email, password) =>
    request("/auth/login", { method: "POST", body: { email, password }, session: true }),
  refresh: () => request("/auth/refresh", { method: "POST", session: true }),
  logout: () => request("/auth/logout", { method: "POST", session: true }),

  getProfile: (token) => request("/auth/profile", { token }),
  updateProfile: (displayName, token) =>
    request("/auth/profile", { method: "PATCH", token, body: { displayName } }),

  getProducts: (filters) => request(filters ? "/products?" + new URLSearchParams(filters) : "/products"),

  createProduct: (product, token) =>
    request("/products", { method: "POST", body: product, token }),

  updateProduct: (id, product, token) =>
    request("/products/" + id, { method: "PUT", body: product, token }),
  deleteProduct: (id, token) =>
    request("/products/" + id, { method: "DELETE", token }),

  createOrder: (items, token, idempotencyKey, shippingAddressId) =>
    request("/orders", { method: "POST", body: { items, shippingAddressId }, token, idempotencyKey }),

  getOrders: (userId, token) =>
    request(`/orders/${userId}`, { token }),

  getAddresses: (token) => request("/orders/addresses", { token }),
  saveAddress: (id, address, token) => request(id ? "/orders/addresses/" + id : "/orders/addresses",
    { method: id ? "PUT" : "POST", body: address, token }),
  deleteAddress: (id, token) => request("/orders/addresses/" + id, { method: "DELETE", token }),

  getOrder: (id, token) => request("/orders/detail/" + id, { token }),
  getAdminOrders: (token) => request("/orders/admin", { token }),
  cancelOrder: (id, token) => request("/orders/detail/" + id + "/cancel", { method: "POST", token }),
  updateOrderStatus: (id, status, token) =>
    request("/orders/detail/" + id + "/status", { method: "PATCH", token, body: { status } }),

  sendChatMessage: (message, token) =>
    request("/chat/message", { method: "POST", body: { message }, token }),

  checkGatewayHealth: () => request("/health"),
};
