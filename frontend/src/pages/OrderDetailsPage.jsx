import { ShippingAddress } from "./AddressesPage.jsx";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

const nextStatus = {
  pending: "processing",
  processing: "shipped",
  shipped: "delivered",
};
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function OrderDetailsPage() {
  const { id } = useParams();
  const { token, user } = useAuth();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const admin = user.role === "admin";

  useEffect(() => {
    let active = true;
    setOrder(null);
    setError("");
    api
      .getOrder(id, token)
      .then((result) => {
        if (active) setOrder(result);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [id, token]);

  useEffect(() => {
    if (order?.status !== "cancelling") return;
    let active = true;
    const timer = setInterval(() => {
      api
        .getOrder(id, token)
        .then((result) => {
          if (active) setOrder(result);
        })
        .catch(() => {});
    }, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, order?.status, token]);

  async function update(status) {
    if (!status && !window.confirm("Cancel this pending order?")) return;
    setSaving(true);
    setError("");
    try {
      setOrder(
        status
          ? await api.updateOrderStatus(id, status, token)
          : await api.cancelOrder(id, token),
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <Link to={admin ? "/admin/orders" : "/orders"}>Back to orders</Link>
      <h1>Order details</h1>
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {!order && !error && <p role="status">Loading order...</p>}
      {order && (
        <>
          <p style={{ overflowWrap: "anywhere", marginBottom: 20 }}>
            Order #{order.id}
          </p>
          <div className="card" style={{ marginBottom: 16 }}>
            <h2>Items</h2>
            <ul style={{ paddingLeft: 22 }}>
              {order.items.map((item, index) => (
                <li key={item.productId ?? index}>
                  {item.quantity} x {item.name} ·{" "}
                  {money.format(item.price * item.quantity)}
                </li>
              ))}
            </ul>
            <p>
              Total:{" "}
              {money.format(
                order.items.reduce(
                  (sum, item) => sum + item.price * item.quantity,
                  0,
                ),
              )}
            </p>
          </div>
          <div className="card">
            {order.shipping_address && (
              <div style={{ marginBottom: 20 }}>
                <h2>Shipping address</h2>
                <ShippingAddress address={order.shipping_address} />
              </div>
            )}
            <h2>Status history</h2>
            <p style={{ textTransform: "capitalize" }}>
              Current status: {order.status}
            </p>
            <ol style={{ paddingLeft: 22, textTransform: "capitalize" }}>
              {order.history.map((event) => (
                <li key={event.status}>
                  <time dateTime={event.created_at}>
                    {new Date(event.created_at).toLocaleString()}
                  </time>{" "}
                  · {event.status}
                </li>
              ))}
            </ol>
            <div className="catalog-actions">
              {order.status === "pending" && (
                <button
                  className="btn-ghost"
                  disabled={saving}
                  onClick={() => update()}
                >
                  Cancel order
                </button>
              )}
              {admin && nextStatus[order.status] && (
                <button
                  className="btn-primary"
                  disabled={saving}
                  onClick={() => update(nextStatus[order.status])}
                >
                  Mark as {nextStatus[order.status]}
                </button>
              )}
              {order.status === "cancelling" && (
                <p role="status">Cancellation is being processed.</p>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
