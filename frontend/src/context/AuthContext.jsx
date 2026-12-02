import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";

const AuthContext = createContext(null);
let refreshing;

function decodeToken(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(payload), (character) =>
      character.charCodeAt(0),
    );
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function withSessionLock(action) {
  return navigator.locks
    ? navigator.locks.request("nexus-session", action)
    : action();
}

function refreshSession() {
  refreshing ??= withSessionLock(api.refresh).finally(() => {
    refreshing = undefined;
  });
  return refreshing;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const user = useMemo(() => (token ? decodeToken(token) : null), [token]);
  const expiresAt = user?.exp;

  useEffect(() => {
    let active = true;
    localStorage.removeItem("token");
    refreshSession()
      .then((session) => {
        if (active) setToken(session.token);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!expiresAt) return;
    let active = true;
    const timeout = setTimeout(
      () => {
        refreshSession()
          .then((session) => {
            if (active) setToken(session.token);
          })
          .catch(() => {
            if (active) setToken(null);
          });
      },
      Math.max(0, expiresAt * 1000 - Date.now() - 30_000),
    );
    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [expiresAt]);

  async function logout() {
    await refreshing?.catch(() => {});
    await withSessionLock(api.logout);
    setToken(null);
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        login: setToken,
        logout,
        checkingSession,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
