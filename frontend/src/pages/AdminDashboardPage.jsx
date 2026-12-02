import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function AdminDashboardPage() {
  const { token } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getAdminUsers({}, token),
      api.getCatalogAnalytics(token),
      api.getOrderAnalytics(token),
      api.getAdminOrders(token),
    ])
      .then(([accounts, catalog, orders, recent]) => {
        if (active) setStats({ accounts, catalog, orders, recent });
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <section>
      <h1>Admin dashboard</h1>
      <nav className="catalog-actions" aria-label="Admin tools">
        <Link to="/admin/users">Manage users</Link>
        <Link to="/admin/orders">Manage orders</Link>
        <Link to="/products">Manage catalog</Link>
      </nav>
      {error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {!stats && !error && <p role="status">Loading dashboard...</p>}
      {stats && <Dashboard stats={stats} />}
    </section>
  );
}

function Dashboard({ stats: { accounts, catalog, orders, recent } }) {
  const trend = orders.trend;
  const maximum = Math.max(1, ...trend.map((point) => point.count));
  const summaries = [
    ["Registered users", accounts.registered],
    ["Products", catalog.total],
    ["Total orders", orders.total_orders],
    ["Delivered order value", money.format(Number(orders.delivered_value))],
  ];
  return (
    <>
      <dl className="admin-grid">
        {summaries.map(([label, value]) => (
          <div key={label} className="card admin-stat">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="card admin-panel">
        <h2>Orders over the last 30 days</h2>
        <div
          className="admin-trend"
          aria-label="Daily order counts"
          role="list"
        >
          {trend.map(({ day, count }) => (
            <div
              key={day}
              role="listitem"
              title={`${day}: ${count}`}
              aria-label={`${day}: ${count}`}
            >
              <span
                style={{ height: `${Math.max(3, (100 * count) / maximum)}%` }}
              />
            </div>
          ))}
        </div>
        <div className="admin-trend-labels">
          <span>{trend[0]?.day}</span>
          <span>{trend.at(-1)?.day}</span>
        </div>
      </div>
      <div className="admin-grid">
        <section className="card admin-panel">
          <h2>Order status</h2>
          {orders.total_orders ? (
            <dl className="admin-list">
              {Object.entries(orders.statuses).map(([status, count]) => (
                <div key={status}>
                  <dt>{status}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>No orders yet.</p>
          )}
        </section>
        <section className="card admin-panel">
          <h2>Popular products</h2>
          {orders.popular.length ? (
            <dl className="admin-list">
              {orders.popular.map((product) => (
                <div key={product.product_id}>
                  <dt>{product.name ?? product.product_id}</dt>
                  <dd>{product.units} units</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>No active orders in this period.</p>
          )}
        </section>
        <section className="card admin-panel">
          <h2>Low stock ({catalog.lowStockCount})</h2>
          {catalog.lowStock.length ? (
            <dl className="admin-list">
              {catalog.lowStock.map((product) => (
                <div key={product._id}>
                  <dt>{product.name}</dt>
                  <dd>{product.stock} left</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>No tracked products at five units or fewer.</p>
          )}
        </section>
        <section className="card admin-panel">
          <h2>Recent orders</h2>
          {recent.length ? (
            <ul className="admin-list">
              {recent.slice(0, 5).map((order) => (
                <li key={order.id}>
                  <Link to={"/orders/" + order.id}>
                    Order {order.id.slice(0, 8)}
                  </Link>
                  <span>{order.status}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No orders yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
