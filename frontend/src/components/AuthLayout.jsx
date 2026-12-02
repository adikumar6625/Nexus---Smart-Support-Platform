import { Link } from "react-router-dom";
import { SkipLink } from "./StorefrontLayout.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

export default function AuthLayout({ eyebrow, title, children, footer }) {
  return (
    <div className="auth-shell">
      <SkipLink />
      <header className="auth-brand">
        <Link to="/" className="site-brand">
          <span aria-hidden="true">N</span> Nexus
        </Link>
        <p>Shop the demo catalog and track your orders.</p>
        <ThemeToggle />
      </header>
      <main id="main-content" className="auth-main" tabIndex={-1}>
        <div className="auth-form">
          <p className="label-eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          {children}
          <p className="auth-footer">{footer}</p>
        </div>
      </main>
    </div>
  );
}
