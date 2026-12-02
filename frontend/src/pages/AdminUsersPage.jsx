import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function AdminUsersPage() {
  const { token, user } = useAuth();
  const [filter, setFilter] = useState({ q: "", page: 1 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setResult(null);
    setError("");
    api
      .getAdminUsers(filter, token)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [filter, token]);

  async function changeRole(account) {
    const role = account.role === "admin" ? "customer" : "admin";
    if (!window.confirm(`Change ${account.email} to ${role}?`)) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await api.updateUserRole(account.id, role, token);
      setResult((current) =>
        current
          ? {
              ...current,
              users: current.users.map((entry) =>
                entry.id === updated.id ? updated : entry,
              ),
            }
          : current,
      );
      setNotice(
        "Role updated. The user must sign in again to get their new role.",
      );
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <Link to="/admin">Admin dashboard</Link>
      <h1>Manage users</h1>
      <form
        className="catalog-filters"
        onSubmit={(event) => {
          event.preventDefault();
          setFilter({
            q: new FormData(event.currentTarget).get("q").trim(),
            page: 1,
          });
        }}
      >
        <label>
          Search by email or name
          <input name="q" type="search" maxLength={100} />
        </label>
        <button className="btn-ghost" type="submit" disabled={saving}>
          Search
        </button>
      </form>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!result && !error && <p role="status">Loading users...</p>}
      {result && (
        <>
          <p>
            {result.total} {result.total === 1 ? "account" : "accounts"} found
          </p>
          <div className="card admin-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">Role</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {result.users.map((account) => (
                  <tr key={account.id}>
                    <td>
                      {account.display_name && (
                        <strong>
                          {account.display_name}
                          <br />
                        </strong>
                      )}
                      {account.email}
                    </td>
                    <td>{account.role}</td>
                    <td>
                      {account.id === user.sub ? (
                        "Your account"
                      ) : (
                        <button
                          className="btn-ghost"
                          disabled={saving}
                          onClick={() => changeRole(account)}
                        >
                          {account.role === "admin"
                            ? "Remove admin role"
                            : "Make admin"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {result.total > result.limit && (
            <nav className="catalog-actions" aria-label="User pages">
              <button
                className="btn-ghost"
                disabled={saving || filter.page === 1}
                onClick={() => setFilter({ ...filter, page: filter.page - 1 })}
              >
                Previous
              </button>
              <span>Page {filter.page}</span>
              <button
                className="btn-ghost"
                disabled={
                  saving ||
                  result.limit * filter.page >= result.total ||
                  filter.page === 9999
                }
                onClick={() => setFilter({ ...filter, page: filter.page + 1 })}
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
