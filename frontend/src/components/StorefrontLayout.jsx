import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Sidebar from "./Sidebar.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

const mainId = "main-content";

export function AppShell() {
  return (
    <div className="app-shell">
      <SkipLink />
      <Sidebar />
      <main className="app-main" id={mainId} tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

export default function StorefrontLayout() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <AppShell />;

  return (
    <>
      <SkipLink />
      <header className="public-header">
        <div className="public-header-inner">
          <Link to="/" className="site-brand">
            <span aria-hidden="true">N</span> Nexus
          </Link>
          <nav aria-label="Storefront" className="public-nav">
            <NavLink to="/products">Products</NavLink>
            <NavLink to="/support">Support</NavLink>
            <NavLink to="/login">Sign in</NavLink>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main className="public-main" id={mainId} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="public-footer">
        <nav aria-label="Project information">
          <Link to="/about">About</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Demo terms</Link>
        </nav>
      </footer>
    </>
  );
}

export function SkipLink() {
  return (
    <a className="skip-link" href={"#" + mainId}>
      Skip to main content
    </a>
  );
}
