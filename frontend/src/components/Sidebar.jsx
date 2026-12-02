import { Link, NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { api } from "../api.js";
import ThemeToggle from "./ThemeToggle.jsx";

const navItems = [
  ["/products", "Products"],
  ["/cart", "Cart"],
  ["/orders", "Orders"],
  ["/chat", "AI Support"],
  ["/profile", "Profile"],
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const [gatewayStatus, setGatewayStatus] = useState("pending");

  useEffect(() => {
    let active = true;
    api
      .checkGatewayHealth()
      .then(() => {
        if (active) setGatewayStatus("online");
      })
      .catch(() => {
        if (active) setGatewayStatus("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    setSignOutError("");
    setSigningOut(true);
    try {
      await logout();
      navigate("/login");
    } catch {
      setSignOutError("Could not sign out. Try again.");
    } finally {
      setSigningOut(false);
    }
  }

  const links =
    user?.role === "admin"
      ? [...navItems, ["/admin", "Admin dashboard"]]
      : navItems;
  const statusText = {
    online: "Gateway connected",
    offline: "Gateway unreachable",
    pending: "Checking gateway...",
  };

  return (
    <aside className="app-sidebar">
      <Link to="/" className="site-brand">
        <span aria-hidden="true">N</span> Nexus
      </Link>
      <nav className="app-nav" aria-label="Account">
        {links.map(([to, label]) => (
          <NavLink key={to} to={to}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-footer">
        <p className="sidebar-status">
          <span aria-hidden="true" className={`status-dot ${gatewayStatus}`} />
          {statusText[gatewayStatus]}
        </p>
        <p className="sidebar-email" title={user?.email}>
          {user?.email}
        </p>
        <div className="account-actions">
          <ThemeToggle />
          <button
            className="btn-ghost"
            disabled={signingOut}
            onClick={handleLogout}
          >
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
        {signOutError && <p role="alert">{signOutError}</p>}
      </div>
    </aside>
  );
}
