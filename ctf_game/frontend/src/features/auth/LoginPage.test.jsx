import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import { LocationProbe, player, renderApp } from "../../test/render";
import LoginPage from "./LoginPage";

const renderLogin = () => renderApp(<LoginPage />, { path: "/login", routes: <Route path="/levels" element={<LocationProbe />} /> });

afterEach(() => vi.restoreAllMocks());

describe("LoginPage", () => {
  it("validates on the client before calling the API", async () => {
    const post = vi.spyOn(api, "post");
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findAllByText("This field is required.")).toHaveLength(2);
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the API error message for wrong credentials", async () => {
    // The spy replaces the request itself, so it rejects the way the response interceptor would.
    vi.spyOn(api, "post").mockRejectedValue(new ApiError({ status: 401, code: "INVALID_CREDENTIALS" }));
    renderLogin();
    await userEvent.type(screen.getByLabelText("E-mail"), "tester@ctf.test");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Wrong e-mail or password.");
  });

  it("logs in and goes to the levels", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: { user: player } });
    renderLogin();
    await userEvent.type(screen.getByLabelText("E-mail"), "tester@ctf.test");
    await userEvent.type(screen.getByLabelText("Password"), "correct-horse");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByTestId("location")).toHaveTextContent("/levels");
    expect(post).toHaveBeenCalledWith("/auth/login", { email: "tester@ctf.test", password: "correct-horse" });
  });
});
