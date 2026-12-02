import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../api.js";

export default function CartPage() {
  const { items, updateQuantity, removeItem, clearCart, totalPrice } =
    useCart();
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const attempt = useRef(null);
  const attemptStorageKey = "nexus-checkout:" + user.sub;
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const [addresses, setAddresses] = useState(null);
  const [addressId, setAddressId] = useState("");
  const [addressError, setAddressError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .getAddresses(token)
      .then((saved) => {
        if (active) setAddresses(saved);
      })
      .catch((failure) => {
        if (active) setAddressError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleCheckout() {
    if (placing || !addresses?.some((address) => address.id === addressId))
      return;
    const cart = JSON.stringify({
      addressId,
      items: items
        .map(({ productId, quantity }) => ({ productId, quantity }))
        .sort((first, second) =>
          first.productId.localeCompare(second.productId),
        ),
    });
    if (!attempt.current) {
      try {
        attempt.current = JSON.parse(sessionStorage.getItem(attemptStorageKey));
      } catch {
        // Checkout can still retry within this page when storage is unavailable.
      }
    }
    if (attempt.current?.cart !== cart) {
      attempt.current = { cart, key: crypto.randomUUID() };
      try {
        sessionStorage.setItem(
          attemptStorageKey,
          JSON.stringify(attempt.current),
        );
      } catch {}
    }
    setError("");
    setPlacing(true);
    try {
      const order = await api.createOrder(
        items,
        token,
        attempt.current.key,
        addressId,
      );
      attempt.current = null;
      try {
        sessionStorage.removeItem(attemptStorageKey);
      } catch {}
      setConfirmedOrder(order);
      clearCart();
    } catch (err) {
      if (err.status === 409) {
        attempt.current = null;
        try {
          sessionStorage.removeItem(attemptStorageKey);
        } catch {}
      }
      setError(err.message);
    } finally {
      setPlacing(false);
    }
  }

  if (confirmedOrder) {
    return (
      <div>
        <header style={{ marginBottom: 32 }}>
          <p className="label-eyebrow">Order Service</p>
          <h1 style={{ fontSize: 28, marginTop: 6 }}>Order placed</h1>
        </header>
        <div className="card" style={{ padding: 32 }}>
          <p
            style={{
              fontSize: 14,
              color: "var(--ink-muted)",
              marginBottom: 16,
            }}
          >
            Your order was placed. No payment was collected.
          </p>
          <p
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 13,
              color: "var(--ink-faint)",
              marginBottom: 20,
            }}
          >
            Order #{confirmedOrder.id}
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn-primary" onClick={() => navigate("/orders")}>
              View my orders
            </button>
            <button className="btn-ghost" onClick={() => navigate("/products")}>
              Keep browsing
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <header style={{ marginBottom: 32 }}>
        <p className="label-eyebrow">Your cart</p>
        <h1 style={{ fontSize: 28, marginTop: 6 }}>Cart</h1>
      </header>

      {error && (
        <div className="error-banner" role="alert" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div
          className="card"
          style={{ textAlign: "center", padding: "48px 24px" }}
        >
          <p
            style={{
              color: "var(--ink-muted)",
              fontSize: 14,
              marginBottom: 16,
            }}
          >
            Your cart is empty.
          </p>
          <button className="btn-accent" onClick={() => navigate("/products")}>
            Browse products
          </button>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              marginBottom: 24,
            }}
          >
            {items.map((item) => (
              <div
                className="card cart-row"
                key={item.productId}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <p style={{ fontSize: 14, fontWeight: 500 }}>{item.name}</p>
                  <p
                    style={{
                      fontSize: 12,
                      color: "var(--ink-muted)",
                      marginTop: 2,
                    }}
                  >
                    ${item.price.toFixed(2)} each
                  </p>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <button
                      className="btn-ghost"
                      style={{ padding: "4px 10px" }}
                      aria-label={"Decrease quantity for " + item.name}
                      disabled={placing}
                      onClick={() =>
                        updateQuantity(item.productId, item.quantity - 1)
                      }
                    >
                      −
                    </button>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 14,
                        minWidth: 20,
                        textAlign: "center",
                      }}
                    >
                      {item.quantity}
                    </span>
                    <button
                      className="btn-ghost"
                      style={{ padding: "4px 10px" }}
                      aria-label={"Increase quantity for " + item.name}
                      disabled={placing}
                      onClick={() =>
                        updateQuantity(item.productId, item.quantity + 1)
                      }
                    >
                      +
                    </button>
                  </div>
                  <p
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 14,
                      minWidth: 70,
                      textAlign: "right",
                    }}
                  >
                    ${(item.price * item.quantity).toFixed(2)}
                  </p>
                  <button
                    className="btn-ghost"
                    style={{ color: "var(--error)", fontSize: 12 }}
                    disabled={placing}
                    onClick={() => removeItem(item.productId)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div
            className="card cart-row"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <p className="label-eyebrow">Total</p>
              <p
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 22,
                  color: "var(--ink)",
                  marginTop: 4,
                }}
              >
                ${totalPrice.toFixed(2)}
              </p>
            </div>
            <div>
              <label htmlFor="checkout-address">Shipping address</label>
              <select
                id="checkout-address"
                value={addressId}
                onChange={(event) => setAddressId(event.target.value)}
                disabled={placing || !addresses?.length}
              >
                <option value="">Select a saved address</option>
                {addresses?.map((address) => (
                  <option key={address.id} value={address.id}>
                    {address.label} - {address.city}
                  </option>
                ))}
              </select>
              <div>
                <Link to="/addresses">Manage shipping addresses</Link>
              </div>
              {addressError && <p role="alert">{addressError}</p>}
              <p style={{ fontSize: 13, color: "var(--ink-muted)" }}>
                Demo checkout. No payment is collected.
              </p>
            </div>
            <button
              className="btn-accent"
              onClick={handleCheckout}
              disabled={
                placing ||
                !addresses?.some((address) => address.id === addressId)
              }
            >
              {placing ? "Placing order…" : "Checkout"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
