import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { useMemo } from "react";
import { Column } from "@tanstack/react-table";

/**
 * A global search/filter input for the entire data table.
 * @param props - Contains id and onChange callback for filter value changes.
 * @returns A search text field.
 */
export function GlobalFilter(props: any) {
  return (
    <TextField
      id={props.id}
      label="Search Table"
      size="small"
      variant="outlined"
      fullWidth
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

/** Props for the SimpleColumnFilter component. */
type SimpleColumnFilterProps = {
  /** The TanStack table column to filter. */
  column: Column<any, unknown>;
};

/**
 * An autocomplete filter input for a single table column.
 * Suggests sorted, deduplicated strings from the first 100 non-empty faceted values.
 * @param column - The table column to filter.
 * @returns An autocomplete text field for column filtering.
 */
export function SimpleColumnFilter({ column }: SimpleColumnFilterProps) {
  const filterValue = (column.getFilterValue() as string) ?? "";
  const facetedValues = column.getFacetedUniqueValues();

  const options = useMemo(() => {
    const seen = new Set<string>();
    let count = 0;
    // Preserve the eligible-value cap before string deduplication.
    for (const val of facetedValues.keys()) {
      if (count >= 100) break;
      if (val != null && val !== "") {
        seen.add(String(val));
        count++;
      }
    }
    return Array.from(seen).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [facetedValues]);

  return (
    <Autocomplete
      freeSolo
      options={options}
      value={filterValue}
      onInputChange={(_e, newValue) => column.setFilterValue(newValue || undefined)}
      filterOptions={(opts, state) => {
        const input = state.inputValue.toLowerCase();
        if (!input) return opts;
        return opts.filter((opt) => opt.toLowerCase().includes(input));
      }}
      renderInput={(params) => <TextField {...params} size="small" placeholder="Filter" />}
      size="small"
    />
  );
}
