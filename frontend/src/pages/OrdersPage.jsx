import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function OrdersPage({ admin = false }) {
  const { token, user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.sub) return;
    (admin ? api.getAdminOrders(token) : api.getOrders(user.sub, token))
      .then((data) => setOrders(Array.isArray(data) ? data : []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [admin, user, token]);

  return (
    <div>
      <header style={{ marginBottom: 32 }}>
        <p className="label-eyebrow">Order Service</p>
        <h1 style={{ fontSize: 28, marginTop: 6 }}>
          {admin ? "Manage orders" : "Your orders"}
        </h1>
      </header>

      {loading ? (
        <p style={{ color: "var(--ink-muted)" }}>Loading orders…</p>
      ) : error ? (
        <div className="card" style={{ padding: "32px 24px" }}>
          <p role="alert">{error}</p>
        </div>
      ) : orders.length === 0 ? (
        <div
          className="card"
          style={{ textAlign: "center", padding: "48px 24px" }}
        >
          <p style={{ color: "var(--ink-muted)", fontSize: 14 }}>
            No orders yet. Your orders will appear here after checkout.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {orders.map((order) => (
            <div
              className="card order-row"
              key={order.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <p
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 12,
                    color: "var(--ink-muted)",
                    overflowWrap: "anywhere",
                  }}
                >
                  #{order.id}
                </p>
                <p style={{ fontSize: 14, marginTop: 4 }}>
                  {new Date(order.created_at).toLocaleDateString()}
                </p>
              </div>
              <div className="catalog-actions">
                <StatusBadge status={order.status} />
                <Link to={"/orders/" + order.id}>View details</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }) {
  const colors = {
    pending: { bg: "#FDF3E7", fg: "var(--amber)" },
    shipped: { bg: "var(--accent-soft)", fg: "var(--accent-dark)" },
    delivered: { bg: "#E6F6ED", fg: "var(--success)" },
    cancelled: { bg: "var(--error-soft)", fg: "var(--error)" },
  };
  const c = colors[status] || colors.pending;
  return (
    <span
      style={{
        background: c.bg,
        color: c.fg,
        fontSize: 12,
        fontWeight: 600,
        padding: "6px 12px",
        borderRadius: 999,
        textTransform: "capitalize",
      }}
    >
      {status || "pending"}
    </span>
  );
}
