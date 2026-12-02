import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { useCart } from "../context/CartContext.jsx";

const initialFilters = { q: "", category: "", sort: "newest", page: 1 };
const pageSize = 12;

export default function ProductsPage() {
  const { token, user, isAuthenticated } = useAuth();
  const { addItem } = useCart();
  const admin = user?.role === "admin";
  const [filters, setFilters] = useState(initialFilters);
  const [results, setResults] = useState({ products: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .getProducts({ ...filters, limit: pageSize })
      .then((result) => {
        if (active) setResults(result);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, revision]);

  function applySearch(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setFilters({
      q: fields.get("q").trim(),
      category: fields.get("category").trim(),
      sort: fields.get("sort"),
      page: 1,
    });
  }

  async function remove(product) {
    if (!window.confirm(`Delete "${product.name}" from the catalog?`)) return;
    setError("");
    setNotice("");
    setDeleting(product._id);
    try {
      await api.deleteProduct(product._id, token);
      if (editor?._id === product._id) setEditor(null);
      setNotice("Product removed.");
      if (results.products.length === 1 && filters.page > 1) {
        setFilters({ ...filters, page: filters.page - 1 });
      } else {
        setRevision((current) => current + 1);
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section aria-labelledby="catalog-title">
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
        }}
      >
        <h1 id="catalog-title">Catalog</h1>
        {admin && (
          <button
            className="btn-accent"
            onClick={() => setEditor(editor ? null : {})}
          >
            {editor ? "Cancel" : "Add product"}
          </button>
        )}
      </header>
      {admin && editor && (
        <ProductForm
          key={editor._id ?? "new"}
          product={editor}
          token={token}
          onSaved={() => {
            setEditor(null);
            setNotice("Product saved.");
            setRevision((current) => current + 1);
          }}
        />
      )}

      <form className="catalog-filters" onSubmit={applySearch}>
        <label>
          Search products
          <input name="q" maxLength={80} type="search" />
        </label>
        <label>
          Category
          <input name="category" maxLength={80} placeholder="Any category" />
        </label>
        <label>
          Sort by
          <select name="sort">
            <option value="newest">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </label>
        <button type="submit" className="btn-ghost">
          Apply filters
        </button>
      </form>

      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {loading ? (
        <p role="status">Loading products...</p>
      ) : (
        <>
          {!results.products.length && !error && (
            <p>No products match your filters.</p>
          )}
          <div className="catalog-grid">
            {results.products.map((product) => (
              <article className="card catalog-product" key={product._id}>
                {product.imageUrl && (
                  <img
                    src={product.imageUrl}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                )}
                <p className="label-eyebrow">{product.category}</p>
                <h2>
                  <Link to={"/products/" + product._id}>{product.name}</Link>
                </h2>
                <p>{product.description}</p>
                <p className="catalog-price">
                  ${Number(product.price).toFixed(2)}
                </p>
                {isAuthenticated ? (
                  <button
                    className="btn-primary"
                    disabled={product.stock === 0}
                    onClick={() => {
                      addItem(product);
                      setNotice(product.name + " added to cart.");
                    }}
                  >
                    {product.stock === 0 ? "Out of stock" : "Add to cart"}
                  </button>
                ) : (
                  <Link to={"/products/" + product._id}>View product</Link>
                )}
                {admin && (
                  <div className="catalog-actions">
                    <span>
                      {product.stock == null
                        ? "Stock not tracked"
                        : product.stock + " in stock"}
                    </span>
                    <button
                      className="btn-ghost"
                      onClick={() => setEditor(product)}
                    >
                      Edit
                    </button>
                    <button
                      className="btn-ghost"
                      disabled={deleting !== null}
                      onClick={() => remove(product)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
          {results.total > pageSize && (
            <nav className="catalog-actions" aria-label="Catalog pages">
              <button
                className="btn-ghost"
                disabled={filters.page === 1}
                onClick={() =>
                  setFilters({ ...filters, page: filters.page - 1 })
                }
              >
                Previous
              </button>
              <span>
                Page {filters.page} of {Math.ceil(results.total / pageSize)}
              </span>
              <button
                className="btn-ghost"
                disabled={
                  filters.page * pageSize >= results.total ||
                  filters.page >= 1000
                }
                onClick={() =>
                  setFilters({ ...filters, page: filters.page + 1 })
                }
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function ProductForm({ product, token, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const input = {
      ...fields,
      price: Number(fields.price),
      stock: fields.stock === "" ? null : Number(fields.stock),
    };
    try {
      if (product._id) {
        if (input.stock === (product.stock ?? null)) delete input.stock;
        else input.expectedStock = product.stock ?? null;
        await api.updateProduct(product._id, input, token);
      } else {
        await api.createProduct(input, token);
      }
      onSaved();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card catalog-editor" onSubmit={save}>
      <h2>{product._id ? "Edit product" : "New product"}</h2>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <label>
        Product name
        <input
          name="name"
          required
          maxLength={120}
          defaultValue={product.name}
        />
      </label>
      <label>
        Category
        <input
          name="category"
          maxLength={80}
          defaultValue={product.category ?? "general"}
        />
      </label>
      <label>
        Price
        <input
          name="price"
          type="number"
          required
          min="0"
          step="0.01"
          defaultValue={product.price}
        />
      </label>
      <label>
        Stock quantity
        <input
          name="stock"
          type="number"
          min="0"
          step="1"
          defaultValue={product.stock ?? ""}
        />
      </label>
      <label>
        Image URL
        <input
          name="imageUrl"
          type="url"
          maxLength={2048}
          placeholder="https://"
          defaultValue={product.imageUrl}
        />
      </label>
      <label>
        Description
        <textarea
          name="description"
          maxLength={2000}
          defaultValue={product.description}
        />
      </label>
      <button className="btn-primary" disabled={saving}>
        {saving ? "Saving..." : "Save product"}
      </button>
    </form>
  );
}
