import { screen } from "@testing-library/react";
import { Route } from "react-router-dom";
import { admin, LocationProbe, player, renderApp } from "../test/render";
import ProtectedRoute from "./ProtectedRoute";

const Secret = () => <p>secret</p>;

describe("ProtectedRoute", () => {
  it("sends a logged-out visitor to /login", () => {
    renderApp(
      <ProtectedRoute>
        <Secret />
      </ProtectedRoute>,
      { path: "/levels", user: null, routes: <Route path="/login" element={<LocationProbe />} /> }
    );
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
  });

  it("renders the page for a logged-in player", () => {
    renderApp(
      <ProtectedRoute>
        <Secret />
      </ProtectedRoute>,
      { path: "/levels", user: player }
    );
    expect(screen.getByText("secret")).toBeInTheDocument();
  });

  it("keeps players out of admin pages", () => {
    renderApp(
      <ProtectedRoute adminOnly>
        <Secret />
      </ProtectedRoute>,
      { path: "/admin", user: player, routes: <Route path="/levels" element={<LocationProbe />} /> }
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/levels");
  });

  it("lets admins into admin pages", () => {
    renderApp(
      <ProtectedRoute adminOnly>
        <Secret />
      </ProtectedRoute>,
      { path: "/admin", user: admin }
    );
    expect(screen.getByText("secret")).toBeInTheDocument();
  });

  it("forces a password change first when the account requires it", () => {
    renderApp(
      <ProtectedRoute>
        <Secret />
      </ProtectedRoute>,
      { path: "/levels", user: { ...admin, mustChangePassword: true }, routes: <Route path="/profile" element={<LocationProbe />} /> }
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/profile");
  });
});
