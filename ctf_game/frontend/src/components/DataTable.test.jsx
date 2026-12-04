import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DataTable from "./DataTable";

const columns = [
  { key: "name", header: "Name", sortable: true, searchable: true },
  { key: "score", header: "Score", sortable: true, numeric: true },
];
const rows = [
  { id: 1, name: "bravo", score: 10 },
  { id: 2, name: "alpha", score: 30 },
  { id: 3, name: "charlie", score: 20 },
];
const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);

describe("DataTable", () => {
  it("sorts by a column and toggles the direction", async () => {
    render(<DataTable columns={columns} rows={rows} searchLabel="Search" />);
    expect(names()).toEqual(["bravo", "alpha", "charlie"]);
    await userEvent.click(screen.getByRole("button", { name: /Score/ }));
    expect(names()).toEqual(["bravo", "charlie", "alpha"]);
    await userEvent.click(screen.getByRole("button", { name: /Score/ }));
    expect(names()).toEqual(["alpha", "charlie", "bravo"]);
  });

  it("filters rows by the search text and shows an empty state", async () => {
    render(<DataTable columns={columns} rows={rows} searchLabel="Search" />);
    await userEvent.type(screen.getByRole("searchbox"), "char");
    expect(names()).toEqual(["charlie"]);
    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
  });

  it("does not mutate the rows it was given", async () => {
    const original = rows.map((r) => r.id);
    render(<DataTable columns={columns} rows={rows} />);
    await userEvent.click(screen.getByRole("button", { name: /Name/ }));
    expect(rows.map((r) => r.id)).toEqual(original);
  });
});
