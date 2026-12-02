import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

const fields = [
  ["label", "Label", 40, "off", true],
  ["recipient", "Recipient", 100, "shipping name", true],
  ["line1", "Street address", 160, "shipping address-line1", true],
  ["line2", "Apartment or suite", 160, "shipping address-line2"],
  ["city", "City", 100, "shipping address-level2", true],
  ["region", "State or region", 100, "shipping address-level1"],
  ["postalCode", "Postal code", 24, "shipping postal-code"],
  ["country", "Country", 100, "shipping country-name", true],
];

export default function AddressesPage() {
  const { token } = useAuth();
  const [addresses, setAddresses] = useState(null);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    api
      .getAddresses(token)
      .then((result) => {
        if (active) setAddresses(result);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function save(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await api.saveAddress(editor.id, values, token);
      setAddresses((current) =>
        editor.id
          ? current.map((address) =>
              address.id === saved.id ? saved : address,
            )
          : [...current, saved],
      );
      setEditor(null);
      setNotice("Address saved.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(address) {
    if (!window.confirm(`Delete the saved address "${address.label}"?`)) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.deleteAddress(address.id, token);
      setAddresses((current) =>
        current.filter((entry) => entry.id !== address.id),
      );
      if (editor?.id === address.id) setEditor(null);
      setNotice("Address deleted.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <Link to="/cart">Back to cart</Link>
      <h1>Shipping addresses</h1>
      <p>Use sample addresses when trying the demo.</p>
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!addresses && !error && <p role="status">Loading addresses...</p>}
      {addresses && (
        <div className="catalog-actions" style={{ marginBottom: 16 }}>
          <button
            className="btn-primary"
            disabled={busy}
            onClick={() => setEditor({})}
          >
            Add address
          </button>
        </div>
      )}
      {editor && (
        <form
          key={editor.id ?? "new"}
          className="card catalog-editor"
          onSubmit={save}
        >
          <h2>{editor.id ? "Edit address" : "New address"}</h2>
          {fields.map(([name, label, maxLength, autoComplete, required]) => (
            <label key={name}>
              {label}
              <input
                name={name}
                required={required}
                maxLength={maxLength}
                autoComplete={autoComplete}
                defaultValue={editor[name]}
              />
            </label>
          ))}
          <div className="catalog-actions">
            <button type="submit" className="btn-primary" disabled={busy}>
              Save address
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={busy}
              onClick={() => setEditor(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {addresses?.length === 0 && <p>No saved addresses yet.</p>}
      <div className="catalog-grid">
        {addresses?.map((address) => (
          <article className="card" key={address.id}>
            <h2>{address.label}</h2>
            <ShippingAddress address={address} />
            <div className="catalog-actions">
              <button
                className="btn-ghost"
                disabled={busy}
                onClick={() => setEditor(address)}
              >
                Edit
              </button>
              <button
                className="btn-ghost"
                disabled={busy}
                onClick={() => remove(address)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function ShippingAddress({ address }) {
  return (
    <address style={{ fontStyle: "normal", overflowWrap: "anywhere" }}>
      <div>{address.recipient}</div>
      <div>{address.line1}</div>
      {address.line2 && <div>{address.line2}</div>}
      <div>
        {[address.city, address.region, address.postalCode]
          .filter(Boolean)
          .join(", ")}
      </div>
      <div>{address.country}</div>
    </address>
  );
}
