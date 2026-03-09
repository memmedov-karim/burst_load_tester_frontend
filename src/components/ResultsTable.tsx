import { useMemo, useState } from "react";
import {
  ColumnDef,
  SortingState,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import type { ResultRow } from "@/api/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Copy, Search, X } from "lucide-react";

interface ResultsTableProps {
  results: ResultRow[];
}

export function ResultsTable({ results }: ResultsTableProps) {
  const [sorting, setSorting] = useState<SortingState>([{ id: "index", desc: false }]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [onlyFailures, setOnlyFailures] = useState(false);
  const [selected, setSelected] = useState<ResultRow | null>(null);
  const [viewMode, setViewMode] = useState<"pretty" | "raw">("pretty");
  const [pageSize, setPageSize] = useState(25);

  const filtered = useMemo(() => {
    return results.filter((row) => {
      if (onlyFailures && !row.error && row.statusCode !== 0 && row.statusCode < 400) {
        return false;
      }
      if (statusFilter && String(row.statusCode) !== statusFilter) {
        return false;
      }
      if (search) {
        const haystack = `${row.responseBody ?? ""} ${row.error ?? ""}`.toLowerCase();
        if (!haystack.includes(search.toLowerCase())) {
          return false;
        }
      }
      return true;
    });
  }, [results, onlyFailures, statusFilter, search]);

  const columns = useMemo<ColumnDef<ResultRow>[]>(
    () => [
      {
        accessorKey: "index",
        header: "#",
        cell: (info) => info.getValue<number>(),
      },
      {
        accessorKey: "datasetIndex",
        header: "Dataset #",
        cell: (info) => info.getValue<number>() ?? "-",
      },
      {
        accessorKey: "durationMs",
        header: "Duration (ms)",
        cell: (info) => info.getValue<number>().toFixed(0),
      },
      {
        accessorKey: "statusCode",
        header: "Status",
        cell: (info) => {
          const value = info.getValue<number>();
          const variant = value >= 200 && value < 300 ? "success" : value === 0 ? "warning" : "danger";
          return <Badge variant={variant}>{value}</Badge>;
        },
      },
      {
        accessorKey: "startedAt",
        header: "Started At",
        cell: (info) => new Date(info.getValue<string>()).toLocaleTimeString(),
      },
      {
        accessorKey: "error",
        header: "Error",
        cell: (info) => info.getValue<string>() || "-",
      },
      {
        accessorKey: "responseBody",
        header: "Response Preview",
        cell: (info) => {
          const value = info.getValue<string>() ?? "";
          return (
            <span className="block max-w-[220px] truncate text-xs text-mutedForeground">
              {value || "-"}
            </span>
          );
        },
      },
    ],
    []
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });

  const statusOptions = Array.from(new Set(results.map((r) => String(r.statusCode)))).sort();

  const formattedBody = useMemo(() => {
    if (!selected?.responseBody) return "";
    if (viewMode === "raw") return selected.responseBody;
    try {
      const parsed = JSON.parse(selected.responseBody);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return selected.responseBody;
    }
  }, [selected, viewMode]);

  return (
    <Card>
      <CardContent className="space-y-4 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-3 py-2">
            <Search className="h-4 w-4 text-mutedForeground" />
            <input
              className="bg-transparent text-sm outline-none"
              placeholder="Search response body or error..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button type="button" onClick={() => setSearch("")}>
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => {
              const size = Number(value);
              setPageSize(size);
              table.setPageSize(size);
            }}
          >
            <SelectTrigger className="h-9 w-[140px]">
              <SelectValue placeholder="Rows per page" />
            </SelectTrigger>
            <SelectContent>
              {[10, 25, 50, 100, 500, 1000].map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size} rows
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            className="w-[160px]"
            placeholder="Status code"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          />
          <Button
            variant={onlyFailures ? "secondary" : "outline"}
            size="sm"
            onClick={() => setOnlyFailures((prev) => !prev)}
          >
            Only failures
          </Button>
          {statusOptions.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs text-mutedForeground">
              {statusOptions.map((code) => (
                <Button
                  key={code}
                  variant={statusFilter === code ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setStatusFilter(statusFilter === code ? "" : code)}
                >
                  {code}
                </Button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/70 text-xs uppercase tracking-wide text-mutedForeground">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-3 py-2 text-left"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="cursor-pointer border-t border-border/60 hover:bg-muted/40"
                  onClick={() => setSelected(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-mutedForeground">
          <div>
            Showing {table.getRowModel().rows.length} of {filtered.length} results
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              Previous
            </Button>
            <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Next
            </Button>
          </div>
        </div>

        <Dialog
          open={Boolean(selected)}
          onOpenChange={(open) => {
            if (!open) {
              setSelected(null);
              setViewMode("pretty");
            }
          }}
        >
          <DialogContent className="w-full max-w-6xl max-h-[85vh] overflow-y-auto overflow-x-hidden">
            {selected && (
              <div className="space-y-4">
                <DialogHeader>
                  <DialogTitle>Request #{selected.index}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-3 md:grid-cols-2">
                  <InfoRow label="Status" value={String(selected.statusCode)} />
                  <InfoRow label="Duration" value={`${selected.durationMs} ms`} />
                  <InfoRow label="Started" value={new Date(selected.startedAt).toLocaleString()} />
                  <InfoRow label="Request #" value={String(selected.index)} />
                  {selected.datasetIndex && <InfoRow label="Dataset #" value={String(selected.datasetIndex)} />}
                  {selected.error && <InfoRow label="Error" value={selected.error} danger />}
                </div>
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <Card className="bg-muted/30 overflow-hidden">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs uppercase tracking-wide text-mutedForeground">Response Body</p>
                        <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant={viewMode === "pretty" ? "secondary" : "outline"}
                          size="sm"
                          onClick={() => setViewMode("pretty")}
                        >
                          Pretty
                        </Button>
                        <Button
                          variant={viewMode === "raw" ? "secondary" : "outline"}
                          size="sm"
                          onClick={() => setViewMode("raw")}
                        >
                          Raw
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigator.clipboard.writeText(selected.responseBody ?? "")}
                        >
                          <Copy className="h-4 w-4" />
                          Copy
                        </Button>
                        </div>
                      </div>
                      <pre className="max-h-[400px] max-w-full overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/40 p-4 font-mono text-sm leading-relaxed">
                        {formattedBody || "(empty)"}
                      </pre>
                    </CardContent>
                  </Card>
                  <Card className="bg-muted/30 overflow-hidden">
                    <CardContent className="space-y-3 p-4">
                      <p className="text-xs uppercase tracking-wide text-mutedForeground">Response Headers</p>
                      <pre className="max-h-[400px] max-w-full overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/40 p-4 font-mono text-sm leading-relaxed">
                        {selected.responseHeaders
                          ? JSON.stringify(selected.responseHeaders, null, 2)
                          : "(not captured)"}
                      </pre>
                    </CardContent>
                  </Card>
                </div>
                {selected.datasetRow && (
                  <div className="space-y-2">
                    <p className="text-xs uppercase tracking-wide text-mutedForeground">Dataset Row</p>
                    <pre className="max-h-[300px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border bg-muted/40 p-4 font-mono text-sm leading-relaxed">
                      {JSON.stringify(selected.datasetRow, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-3 py-2">
      <span className="text-xs uppercase tracking-wide text-mutedForeground">{label}</span>
      <span className={cn("text-sm", danger && "text-danger")}>{value}</span>
    </div>
  );
}
