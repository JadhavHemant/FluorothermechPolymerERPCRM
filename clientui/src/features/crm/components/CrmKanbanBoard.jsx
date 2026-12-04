import { useState } from "react";

const TONE_BADGE_MAP = {
  sky: "bg-sky-100 text-sky-800 border-sky-200",
  emerald: "bg-emerald-100 text-emerald-800 border-emerald-200",
  amber: "bg-amber-100 text-amber-800 border-amber-200",
  rose: "bg-rose-100 text-rose-800 border-rose-200",
  indigo: "bg-indigo-100 text-indigo-800 border-indigo-200",
  slate: "bg-slate-100 text-slate-800 border-slate-200",
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

export default function CrmKanbanBoard({
  rows = [],
  columns = [],
  fieldKey = "Status",
  primaryField = "Id",
  amountField = null,
  onCardClick,
  onMoveCard,
  movingRowId = null,
}) {
  const [draggedRow, setDraggedRow] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const columnList = columns.length
    ? columns
    : [{ value: "Open", label: "Open", color: "sky" }];

  return (
    <div className="px-6 pb-6">
      <div className="flex gap-4 overflow-x-auto pb-2">
        {columnList.map((column) => {
          const colRows = rows.filter((row) => {
            const val = row?.[fieldKey];
            if (column.isDefault && (val === null || val === undefined || val === "")) {
              return true;
            }
            return String(val ?? "") === String(column.value);
          });

          const totalValue = amountField
            ? colRows.reduce((sum, row) => sum + Number(row?.[amountField] || 0), 0)
            : 0;

          const badgeClass = TONE_BADGE_MAP[column.color] || TONE_BADGE_MAP.slate;
          const isOver = String(dragOverCol) === String(column.value);

          return (
            <div
              key={`kanban-col-${column.value}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(column.value);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverCol(null);
                if (draggedRow && String(draggedRow?.[fieldKey] ?? "") !== String(column.value)) {
                  onMoveCard?.(draggedRow, column);
                }
                setDraggedRow(null);
              }}
              className={`min-w-[280px] w-72 flex-shrink-0 rounded-2xl border p-3 transition ${
                isOver
                  ? "border-blue-400 bg-blue-50/70"
                  : "border-gray-200 bg-gray-50/80"
              }`}
            >
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-gray-200">
                <div className="min-w-0">
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeClass}`}>
                    {column.label}
                  </span>
                  {amountField && (
                    <p className="text-xs font-semibold text-gray-600 mt-1">
                      {formatCurrency(totalValue)}
                    </p>
                  )}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-xs font-bold text-gray-700">
                  {colRows.length}
                </span>
              </div>

              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {colRows.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-300 bg-white/60 p-6 text-center text-xs text-gray-400">
                    Drop records here
                  </div>
                ) : (
                  colRows.map((row) => {
                    const isMoving = Number(movingRowId) === Number(row.Id);
                    const titleText =
                      row?.[primaryField] ||
                      row?.OpportunityName ||
                      row?.Subject ||
                      row?.AccountName ||
                      row?.ContactName ||
                      row?.QuoteNumber ||
                      row?.Description ||
                      `Record #${row.Id}`;

                    return (
                      <div
                        key={`kanban-card-${row.Id}`}
                        draggable={!isMoving}
                        onDragStart={() => setDraggedRow(row)}
                        onDragEnd={() => {
                          setDraggedRow(null);
                          setDragOverCol(null);
                        }}
                        onClick={() => onCardClick?.(row)}
                        className={`rounded-xl border border-gray-200 bg-white p-3.5 shadow-sm cursor-pointer hover:border-blue-400 hover:shadow transition ${
                          isMoving ? "opacity-50" : ""
                        }`}
                      >
                        <p className="text-sm font-semibold text-gray-900 line-clamp-2">
                          {titleText}
                        </p>

                        <div className="mt-1.5 space-y-0.5 text-xs text-gray-500">
                          {row.AccountName && <p className="truncate">{row.AccountName}</p>}
                          {row.AssignedToName && <p className="truncate">Owner: {row.AssignedToName}</p>}
                          {amountField && row?.[amountField] != null && (
                            <p className="font-semibold text-gray-800 pt-1">
                              {formatCurrency(row[amountField])}
                            </p>
                          )}
                        </div>

                        <div
                          className="mt-3 pt-2 border-t border-gray-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={String(row?.[fieldKey] ?? "")}
                            disabled={isMoving}
                            onChange={(e) => {
                              const nextCol = columnList.find(
                                (c) => String(c.value) === String(e.target.value)
                              );
                              if (nextCol) {
                                onMoveCard?.(row, nextCol);
                              }
                            }}
                            aria-label="Move stage or status"
                            className="w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          >
                            {!row?.[fieldKey] && <option value="">Select {fieldKey}...</option>}
                            {columnList.map((opt) => (
                              <option key={`move-${row.Id}-${opt.value}`} value={String(opt.value)}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
