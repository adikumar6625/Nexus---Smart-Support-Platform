import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function ProductDetailsPage() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { isAuthenticated, checkingSession } = useAuth();
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setProduct(null);
    setError("");
    setNotice("");
    api
      .getProduct(id)
      .then((result) => {
        if (active) setProduct(result);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <section>
      <Link to="/products">Back to catalog</Link>
      {error && (
        <>
          <h1>Product unavailable</h1>
          <p className="error-banner" role="alert">
            {error}
          </p>
        </>
      )}
      {!product && !error && <p role="status">Loading product...</p>}
      {product && (
        <article className="card product-detail">
          {product.imageUrl && (
            <img
              src={product.imageUrl}
              alt={product.name}
              referrerPolicy="no-referrer"
            />
          )}
          <div>
            <p className="label-eyebrow">{product.category}</p>
            <h1>{product.name}</h1>
            <p>{product.description}</p>
            <p className="catalog-price">{money.format(product.price)}</p>
            {product.stock === 0 ? (
              <p>Out of stock</p>
            ) : checkingSession ? (
              <p role="status">Checking session...</p>
            ) : isAuthenticated ? (
              <button
                className="btn-primary"
                onClick={() => {
                  addItem(product);
                  setNotice("Added to cart.");
                }}
              >
                Add to cart
              </button>
            ) : (
              <Link
                className="btn-primary"
                to="/login"
                state={{ from: pathname }}
              >
                Sign in to shop
              </Link>
            )}
            {notice && (
              <p role="status">
                {notice} <Link to="/cart">View cart</Link>
              </p>
            )}
          </div>
        </article>
      )}
    </section>
  );
}
