import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

const prompts = [
  "Where is my order?",
  "Find products",
  "How do I cancel my order?",
];
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export default function ChatPage() {
  const { token } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const bottom = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .getConversations(token)
      .then((list) => {
        if (active) setConversations(list);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [messages, busy]);

  function newConversation() {
    setSelected(null);
    setMessages([]);
    setInput("");
    setError("");
    setNotice("");
  }

  async function open(id) {
    setBusy("open");
    setError("");
    setNotice("");
    try {
      const conversation = await api.getConversation(id, token);
      setSelected(id);
      setMessages(conversation.messages);
      setInput("");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this conversation?")) return;
    setBusy("delete");
    setError("");
    try {
      await api.deleteConversation(selected, token);
      setConversations((current) =>
        current.filter(({ id }) => id !== selected),
      );
      newConversation();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(null);
    }
  }

  async function send(text) {
    const message = text.trim();
    if (!message || busy) return;
    setBusy("send");
    setInput("");
    setError("");
    setNotice("");
    try {
      const { conversation, messages: turn } = await api.sendChatMessage(
        message,
        token,
        selected,
      );
      setSelected(conversation.id);
      setConversations((current) =>
        [
          conversation,
          ...current.filter(({ id }) => id !== conversation.id),
        ].slice(0, 50),
      );
      setMessages((current) => [...current, ...turn].slice(-100));
    } catch (failure) {
      setInput(message);
      setError(failure.message);
    } finally {
      setBusy(null);
    }
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Copied response.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  }

  return (
    <section className="support-page">
      <h1>Support assistant</h1>
      <div className="support-layout">
        <aside className="card support-history" aria-label="Conversations">
          <button
            className="btn-primary"
            disabled={!!busy}
            onClick={newConversation}
          >
            New conversation
          </button>
          <h2>History</h2>
          {!conversations.length && <p>No saved conversations.</p>}
          {conversations.map(({ id, title }) => (
            <button
              type="button"
              key={id}
              className="btn-ghost"
              aria-pressed={id === selected}
              disabled={!!busy}
              onClick={() => open(id)}
            >
              {title}
            </button>
          ))}
        </aside>
        <div className="card support-chat">
          {selected && (
            <div className="support-toolbar">
              <button className="btn-ghost" disabled={!!busy} onClick={remove}>
                Delete conversation
              </button>
            </div>
          )}
          <div className="support-messages" role="log" aria-label="Messages">
            {!messages.length && (
              <p>
                Search the catalog, check your latest order, or ask for shopping
                advice.
              </p>
            )}
            {messages.map((message, index) => (
              <article
                className={`support-message ${message.role}`}
                key={index}
              >
                <p>{message.text}</p>
                {message.products?.length > 0 && (
                  <ul className="support-products">
                    {message.products.map((product) => (
                      <li key={product.id}>
                        <strong>{product.name}</strong>
                        <span>
                          {product.category} - {money.format(product.price)}
                        </span>
                        {product.stock === 0 && <span>Out of stock</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {message.role === "assistant" && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => copy(message.text)}
                  >
                    Copy response
                  </button>
                )}
              </article>
            ))}
            {busy === "send" && <p role="status">Waiting for a response...</p>}
            <div ref={bottom} />
          </div>
          {notice && <p role="status">{notice}</p>}
          {error && (
            <p className="error-banner" role="alert">
              {error}
            </p>
          )}

          <div className="support-toolbar">
            {prompts.map((prompt) => (
              <button
                type="button"
                className="btn-ghost"
                key={prompt}
                disabled={!!busy}
                onClick={() => send(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
          <form
            className="support-input"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              aria-label="Message to Nexus support"
              placeholder="Type a message"
              maxLength={2000}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={!!busy}
            />
            <button className="btn-accent" disabled={!!busy || !input.trim()}>
              Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
