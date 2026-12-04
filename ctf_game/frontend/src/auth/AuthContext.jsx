import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { api, data, setUnauthenticatedHandler } from "../api/client";

const AuthContext = createContext(null);
const ME = ["me"];

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const { data: user, isPending } = useQuery({
    queryKey: ME,
    queryFn: () => data(api.get("/auth/me")).then((d) => d.user),
    staleTime: Infinity,
    retry: 1,
  });

  const setUser = useCallback(
    (u) => {
      // Another account (or none): drop everything cached for the previous one.
      if (qc.getQueryData(ME)?.id !== u?.id) qc.removeQueries({ predicate: (q) => q.queryKey[0] !== ME[0] });
      qc.setQueryData(ME, u);
    },
    [qc]
  );

  // An expired session anywhere sends the user back to login (ProtectedRoute redirects).
  useEffect(() => {
    setUnauthenticatedHandler(() => qc.setQueryData(ME, null));
  }, [qc]);

  const value = useMemo(() => ({ user: user ?? null, loading: isPending, setUser }), [user, isPending, setUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};

/** Logs out and clears every cached query. */
export function useLogout() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.post("/auth/logout"),
    onSettled: () => {
      // Not qc.clear(): that would detach the "me" observer and the UI would keep the old user.
      qc.setQueryData(ME, null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== ME[0] });
    },
  });
  return mutation.mutateAsync;
}
