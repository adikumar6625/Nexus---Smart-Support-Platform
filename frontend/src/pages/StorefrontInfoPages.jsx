import { Link } from "react-router-dom";

export function SupportInfoPage() {
  return (
    <section className="info-page">
      <h1>Support</h1>
      <h2>How do I check an order?</h2>
      <p>
        Sign in and open Orders. Choose View details to see the items, shipping
        address, and status history.
      </p>
      <h2>Can I cancel an order?</h2>
      <p>
        You can cancel from order details while the order is pending. Orders
        that have entered processing cannot be cancelled through the demo.
      </p>
      <h2>Will I be charged?</h2>
      <p>
        Checkout is a demo. Use a sample shipping address. No payment is
        collected and no item is shipped.
      </p>
      <Link className="btn-primary" to="/chat">
        Open support assistant
      </Link>
    </section>
  );
}

export function AboutPage() {
  return (
    <section className="info-page">
      <h1>About Nexus</h1>
      <p>
        Nexus is a portfolio demo for a storefront and customer support
        workflow. It connects a product catalog, order tracking, and a support
        assistant through one application.
      </p>
      <Link to="/products">Browse the catalog</Link>
    </section>
  );
}

export function PrivacyPage() {
  return (
    <section className="info-page">
      <h1>Demo privacy</h1>
      <p>
        The demo stores account details, orders, saved shipping addresses, and
        any support conversations you save. An order retains the shipping
        address captured at checkout.
      </p>
      <p>
        You can delete saved addresses and support conversations from your
        account. If general AI chat is configured, general questions and recent
        general conversation turns are sent to Gemini.
      </p>
      <p>
        Use sample addresses and avoid entering sensitive information in chat.
      </p>
    </section>
  );
}

export function TermsPage() {
  return (
    <section className="info-page">
      <h1>Demo terms</h1>
      <p>
        Nexus is a software demonstration. Checkout does not charge money, and
        internal order statuses do not represent real shipments.
      </p>
    </section>
  );
}

export function NotFoundPage() {
  return (
    <section className="info-page">
      <h1>Page not found</h1>
      <p>Try the catalog or return home.</p>
      <Link className="btn-primary" to="/">
        Go to homepage
      </Link>
    </section>
  );
}
