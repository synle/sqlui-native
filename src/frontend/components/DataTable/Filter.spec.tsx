// @vitest-environment jsdom
import { render, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";
import { Column } from "@tanstack/react-table";
import { GlobalFilter, SimpleColumnFilter } from "src/frontend/components/DataTable/Filter";

describe("SimpleColumnFilter", () => {
  test("preserves sorted, string-deduplicated options and skips empty values", () => {
    const column = {
      getFilterValue: () => undefined,
      getFacetedUniqueValues: () =>
        new Map<unknown, number>([
          [null, 1],
          [undefined, 1],
          ["", 1],
          ["Globex", 1],
          [0, 1],
          ["0", 1],
          [false, 1],
          ["Acme", 1],
        ]),
      setFilterValue: vi.fn(),
    } as unknown as Column<any, unknown>;
    render(<SimpleColumnFilter column={column} />);
    fireEvent.mouseDown(screen.getByRole("combobox"));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toMatchInlineSnapshot(`
      [
        "0",
        "Acme",
        "false",
        "Globex",
      ]
    `);
  });

  test("counts eligible values before deduplication at the 100-value cap", () => {
    const values = new Map<unknown, number>(Array.from({ length: 99 }, (_, index) => [index, 1]));
    values.set("0", 1);
    values.set("Excluded", 1);
    const column = {
      getFilterValue: () => undefined,
      getFacetedUniqueValues: () => values,
      setFilterValue: vi.fn(),
    } as unknown as Column<any, unknown>;
    render(<SimpleColumnFilter column={column} />);
    fireEvent.mouseDown(screen.getByRole("combobox"));
    expect(screen.getAllByRole("option")).toHaveLength(99);
    expect(screen.queryByText("Excluded")).toBeNull();
  });

  test("shows no options for an empty facet map and clears an empty filter", () => {
    const setFilterValue = vi.fn();
    const column = {
      getFilterValue: () => "Acme",
      getFacetedUniqueValues: () => new Map(),
      setFilterValue,
    } as unknown as Column<any, unknown>;
    render(<SimpleColumnFilter column={column} />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "" } });
    expect(setFilterValue).toHaveBeenCalledWith(undefined);
    expect(screen.queryAllByRole("option")).toEqual([]);
  });
});

describe("GlobalFilter", () => {
  test("renders a search text field", () => {
    const { container } = render(<GlobalFilter id="search" onChange={() => {}} />);
    const input = container.querySelector("input");
    expect(input).toBeTruthy();
  });

  test("renders with Search Table label", () => {
    const { container } = render(<GlobalFilter id="search" onChange={() => {}} />);
    expect(container.textContent).toContain("Search Table");
  });

  test("calls onChange when text is entered", () => {
    const onChange = vi.fn();
    const { container } = render(<GlobalFilter id="search" onChange={onChange} />);
    const input = container.querySelector("input") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "hello" } });
    expect(onChange).toHaveBeenCalled();
  });
});
