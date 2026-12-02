import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function ProfilePage() {
  const { token } = useAuth();
  const [profile, setProfile] = useState(null);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .getProfile(token)
      .then((account) => {
        if (!active) return;
        setProfile(account);
        setDisplayName((current) => current || account.display_name);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const updated = await api.updateProfile(displayName, token);
      setDisplayName(updated.display_name);
      setProfile(updated);
      setNotice("Profile saved.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <h1>Profile</h1>
      <Link to="/addresses">Manage shipping addresses</Link>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {!profile && !error && <p role="status">Loading profile...</p>}
      {profile && (
        <form
          className="card"
          onSubmit={saveProfile}
          style={{ display: "grid", gap: 14, maxWidth: 480 }}
        >
          <p>
            {profile.email} ({profile.role})
          </p>
          <label htmlFor="display-name">Display name</label>
          <input
            id="display-name"
            maxLength={80}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Saving..." : "Save profile"}
          </button>
          {notice && <p role="status">{notice}</p>}
        </form>
      )}
    </section>
  );
}
