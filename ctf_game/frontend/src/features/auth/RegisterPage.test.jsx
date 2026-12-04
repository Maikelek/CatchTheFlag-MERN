import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, ApiError } from "../../api/client";
import { renderApp } from "../../test/render";
import RegisterPage from "./RegisterPage";

afterEach(() => vi.restoreAllMocks());

const fill = async ({ name = "newbie", email = "newbie@ctf.test", password = "password123", passwordRep = password } = {}) => {
  await userEvent.type(screen.getByLabelText("Nick"), name);
  await userEvent.type(screen.getByLabelText("E-mail"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.type(screen.getByLabelText("Repeat password"), passwordRep);
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
};

describe("RegisterPage", () => {
  it("checks that both passwords match", async () => {
    const post = vi.spyOn(api, "post");
    renderApp(<RegisterPage />, { path: "/register" });
    await fill({ passwordRep: "different123" });
    expect(await screen.findByText("Passwords do not match.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("rejects a short password", async () => {
    renderApp(<RegisterPage />, { path: "/register" });
    await fill({ password: "short" });
    expect(await screen.findAllByText("Too short (at least 8 characters).")).not.toHaveLength(0);
  });

  it("puts a server field error next to the field", async () => {
    vi.spyOn(api, "post").mockRejectedValue(new ApiError({ status: 409, code: "EMAIL_TAKEN", field: "email" }));
    renderApp(<RegisterPage />, { path: "/register" });
    await fill();
    expect(await screen.findByText("This e-mail is already used.")).toBeInTheDocument();
  });

  it("tells the user to confirm the e-mail when verification is on", async () => {
    vi.spyOn(api, "post").mockResolvedValue({ data: { verificationRequired: true } });
    renderApp(<RegisterPage />, { path: "/register" });
    await fill();
    expect(await screen.findByText(/We sent you an e-mail/)).toBeInTheDocument();
  });
});
