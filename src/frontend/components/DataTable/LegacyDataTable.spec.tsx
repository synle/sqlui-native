// @vitest-environment jsdom
import { render, fireEvent, waitFor } from "@testing-library/react";
import { describe, test, expect, vi } from "vitest";

const { addDataSnapshotMock, openAppWindowMock, addToastMock } = vi.hoisted(() => ({
  addDataSnapshotMock: vi.fn(),
  openAppWindowMock: vi.fn(),
  addToastMock: vi.fn(),
}));

vi.mock("src/frontend/hooks/useToaster", () => ({
  default: () => ({ add: addToastMock }),
}));

vi.mock("src/frontend/hooks/useSetting", () => ({
  useLayoutModeSetting: () => "compact",
}));

vi.mock("src/frontend/hooks/useDataSnapshot", () => ({
  useAddDataSnapshot: () => ({ mutateAsync: addDataSnapshotMock }),
}));

vi.mock("src/frontend/platform", () => ({
  platform: { openAppWindow: openAppWindowMock, isDesktop: false },
}));

vi.mock("src/frontend/components/DataTable/DataTableColumnSettings", () => ({
  default: () => <div data-testid="col-settings">cs</div>,
}));

import LegacyDataTable from "src/frontend/components/DataTable/LegacyDataTable";

describe("LegacyDataTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("opens a snapshot with the supplied rows and description", async () => {
    addDataSnapshotMock.mockResolvedValueOnce({ id: "snapshot-acme" });
    const data = [{ name: "Acme" }];
    const { container } = render(
      <LegacyDataTable columns={[{ header: "Name", accessorKey: "name" }]} data={data} {...{ description: "Acme results" }} />,
    );
    fireEvent.click(container.querySelector("[aria-label='Make table bigger']")!);
    await waitFor(() => expect(openAppWindowMock).toHaveBeenCalledWith("/data_snapshot/snapshot-acme"));
    expect(addDataSnapshotMock).toHaveBeenCalledWith({ values: data, description: "Acme results" });
    expect(addToastMock).not.toHaveBeenCalled();
  });

  test("notifies the user and opens no window when snapshot creation fails", async () => {
    const error = new Error("Snapshot unavailable");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    addDataSnapshotMock.mockRejectedValueOnce(error);
    const { container } = render(<LegacyDataTable columns={[]} data={[]} />);
    fireEvent.click(container.querySelector("[aria-label='Make table bigger']")!);
    await waitFor(() => expect(addToastMock).toHaveBeenCalledWith({ message: "Failed to open data in another window. Please try again." }));
    expect(openAppWindowMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("LegacyDataTable.tsx:onShowExpandedData", error);
    log.mockRestore();
  });

  test("notifies the user and opens no window when the snapshot has no id", async () => {
    addDataSnapshotMock.mockResolvedValueOnce(undefined);
    const { container } = render(<LegacyDataTable columns={[]} data={[]} />);
    fireEvent.click(container.querySelector("[aria-label='Make table bigger']")!);
    await waitFor(() => expect(addToastMock).toHaveBeenCalledWith({ message: "Failed to open data in another window. Please try again." }));
    expect(openAppWindowMock).not.toHaveBeenCalled();
  });
  test("renders basic columns and rows", () => {
    const columns = [
      { header: "Name", accessorKey: "name" },
      { header: "Age", accessorKey: "age" },
    ];
    const data = [
      { name: "Acme", age: 100 },
      { name: "Globex", age: 50 },
    ];
    const { container } = render(<LegacyDataTable columns={columns as any} data={data as any} />);
    expect(container.textContent).toContain("Name");
    expect(container.textContent).toContain("Age");
    expect(container.textContent).toContain("Acme");
    expect(container.textContent).toContain("Globex");
  });

  test("renders empty data", () => {
    const columns = [{ header: "Name", accessorKey: "name" }];
    const { container } = render(<LegacyDataTable columns={columns as any} data={[] as any} />);
    expect(container.textContent).toContain("Name");
  });

  test("renders with searchInputId showing GlobalFilter", () => {
    const columns = [{ header: "Name", accessorKey: "name" }];
    const data = [{ name: "Acme" }];
    const { container } = render(<LegacyDataTable columns={columns as any} data={data as any} searchInputId="search-1" />);
    expect(container.textContent).toContain("Acme");
  });

  test("renders with onRowClick (sets cursor)", () => {
    const columns = [{ header: "Name", accessorKey: "name" }];
    const data = [{ name: "Acme" }];
    const onRowClick = vi.fn();
    const { container } = render(<LegacyDataTable columns={columns as any} data={data as any} onRowClick={onRowClick} />);
    expect(container.textContent).toContain("Acme");
  });

  test("renders with rowContextOptions", () => {
    const columns = [{ header: "Name", accessorKey: "name" }];
    const data = [{ name: "Acme" }];
    const rowContextOptions = [{ label: "Edit", onClick: vi.fn() }];
    const { container } = render(
      <LegacyDataTable columns={columns as any} data={data as any} rowContextOptions={rowContextOptions as any} />,
    );
    expect(container.textContent).toContain("Acme");
  });
});
