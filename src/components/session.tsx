"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { apiFetch, type Viewer } from "@/lib/client";

interface SessionValue {
  users: Viewer[];
  viewer: Viewer | null;
  setViewerId: (id: string) => void;
  loading: boolean;
  error: string | null;
}

const STORAGE_KEY = "request-desk:user-id";

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<Viewer[]>([]);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    apiFetch<{ users: Viewer[] }>("/api/users", { userId: "anonymous" })
      .then(({ users: list }) => {
        if (cancelled) return;
        setUsers(list);

        const stored = window.localStorage.getItem(STORAGE_KEY);
        const initial = list.find((user) => user.id === stored) ?? list[0];
        setViewerId(initial?.id ?? null);
      })
      .catch((cause: Error) => {
        if (!cancelled) setError(cause.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const changeViewer = useCallback((id: string) => {
    window.localStorage.setItem(STORAGE_KEY, id);
    setViewerId(id);
  }, []);

  const viewer = useMemo(() => users.find((user) => user.id === viewerId) ?? null, [users, viewerId]);

  const value = useMemo<SessionValue>(
    () => ({ users, viewer, setViewerId: changeViewer, loading, error }),
    [users, viewer, changeViewer, loading, error],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);

  if (!value) {
    throw new Error("useSession must be used inside SessionProvider.");
  }

  return value;
}
