import { Link } from "react-router-dom";

export default function LandingPage() {
  return (
    <section className="landing">
      <div className="landing-hero">
        <div className="landing-intro">
          <h1>
            Find your next product. <span>Keep track of every order.</span>
          </h1>
          <p>
            Browse the catalog before signing in. Try a demo checkout, follow
            your order, or ask support for an update.
          </p>
          <div className="landing-links">
            <Link to="/products" className="btn-primary">
              Browse products
            </Link>
            <Link to="/support" className="btn-ghost">
              Get support
            </Link>
          </div>
        </div>
        <div className="landing-demo card">
          <h2>Try the storefront demo</h2>
          <ol>
            <li>
              <strong>Find a product</strong>
              <span>Search the catalog by name or category.</span>
            </li>
            <li>
              <strong>Place a demo order</strong>
              <span>
                Use a sample shipping address. No payment is collected.
              </span>
            </li>
            <li>
              <strong>Check its status</strong>
              <span>
                Open order history or ask support where your order is.
              </span>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
