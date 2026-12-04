import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "../auth/AuthContext";
import { ConfirmProvider } from "../components/ConfirmDialog";
import { ToastProvider } from "../components/Toast";

/** Shows where the router ended up, so tests can assert redirects. */
export function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

/**
 * Renders `ui` inside every app provider.
 * `user`: the logged-in user (null = logged out); it is put into the "me" query so nothing is fetched.
 * `routes`: extra <Route> elements next to the one rendering `ui` at `path`.
 */
export function renderApp(ui, { user = null, path = "/", initialEntries = [path], routes = null } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  queryClient.setQueryData(["me"], user);
  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <ToastProvider>
          <ConfirmProvider>
            <AuthProvider>
              <Routes>
                <Route path={path} element={ui} />
                {routes}
                <Route path="*" element={<LocationProbe />} />
              </Routes>
            </AuthProvider>
          </ConfirmProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { ...result, queryClient };
}

export const player = { id: 2, name: "tester", email: "tester@ctf.test", role: "player", mustChangePassword: false };
export const admin = { id: 1, name: "Admin", email: "admin@ctf.test", role: "admin", mustChangePassword: false };
