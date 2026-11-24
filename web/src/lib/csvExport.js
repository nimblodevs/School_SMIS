const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (typeof value !== "number" && FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildCsvContent(columns, rows) {
  const headerLine = columns
    .map((column) => escapeCsvCell(column.header))
    .join(",");

  const dataLines = rows.map((row) =>
    columns
      .map((column) => {
        const raw =
          typeof column.accessor === "function"
            ? column.accessor(row)
            : row?.[column.accessor];
        return escapeCsvCell(raw);
      })
      .join(","),
  );

  return `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;
}

export function downloadCsvFile({ filename, columns, rows }) {
  const csvContent = buildCsvContent(columns, rows);
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }
}
