import { useState } from "react";
import { Search } from "lucide-react";
import { InputField } from "./InputField.jsx";

/**
 * Searchable checkbox picker used to link records together (students to a
 * parent, guardians to a student). `items` are the current search results and
 * `initialSelections` seeds records already linked but not in those results.
 */
export function LinkSearchFieldset({
  legend,
  searchLabel,
  placeholder,
  items,
  selectedIds,
  onToggle,
  search,
  onSearchChange,
  isLoading = false,
  initialSelections = [],
  selectedNoun = "record",
  emptySearchText = "No records match that search.",
  emptyListText = "No records are available to link yet.",
}) {
  // Remember picked records in event handlers so selections survive search
  // filtering without synchronizing state inside an effect.
  const [details, setDetails] = useState(() =>
    new Map(
      [...initialSelections, ...items].map((item) => [
        item.id,
        { id: item.id, name: item.name, detail: item.detail },
      ]),
    ),
  );
  const rememberItem = (item) =>
    setDetails((previous) => {
      const next = new Map(previous);
      next.set(item.id, { id: item.id, name: item.name, detail: item.detail });
      return next;
    });
  const hiddenSelected = selectedIds
    .filter((id) => !items.some((item) => item.id === id))
    .map((id) => details.get(id))
    .filter(Boolean);

  return (
    <fieldset className="rounded-2xl border border-line p-3">
      <legend className="px-1 text-xs font-semibold text-deep">{legend}</legend>
      <div className="space-y-2 px-2 pb-2">
        <InputField
          label={searchLabel}
          type="search"
          icon={Search}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          hint={placeholder}
        />
        {isLoading ? (
          <p className="py-2 text-xs text-muted">Searching…</p>
        ) : null}
        {hiddenSelected.length ? (
          <div className="max-h-24 space-y-1 overflow-y-auto border-b border-line/70 pb-2">
            {hiddenSelected.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs text-forest hover:bg-mint/20"
              >
                <input
                  type="checkbox"
                  checked
                  onChange={() => onToggle(item.id)}
                  className="accent-forest"
                />
                <span className="min-w-0 flex-1 truncate font-semibold">
                  {item.name}
                </span>
                <span className="shrink-0 text-muted">{item.detail || ""}</span>
              </label>
            ))}
          </div>
        ) : null}
        {items.length ? (
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {items.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs text-deep hover:bg-page"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(item.id)}
                  onChange={() => {
                    rememberItem(item);
                    onToggle(item.id);
                  }}
                  className="accent-forest"
                />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="shrink-0 text-muted">{item.detail || ""}</span>
              </label>
            ))}
          </div>
        ) : !isLoading ? (
          <p className="py-2 text-xs text-muted">
            {search ? emptySearchText : emptyListText}
          </p>
        ) : null}
        {selectedIds.length ? (
          <p className="text-[11px] font-semibold text-forest">
            {selectedIds.length} {selectedNoun}
            {selectedIds.length === 1 ? "" : "s"} selected
          </p>
        ) : null}
      </div>
    </fieldset>
  );
}

export default LinkSearchFieldset;
