import { describe, expect, it, vi } from 'vitest';
import { buildCsvContent, downloadCsvFile, escapeCsvCell } from '../csvExport.js';

describe('csvExport', () => {
  it('escapes commas, quotes, newlines, and neutralizes spreadsheet formulas', () => {
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell('Plain Title')).toBe('Plain Title');
    expect(escapeCsvCell('Math, Grade 7')).toBe('"Math, Grade 7"');
    expect(escapeCsvCell('He said "Read"')).toBe('"He said ""Read"""');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(escapeCsvCell(42)).toBe('42');
  });

  it('builds UTF-8 BOM CSV with CRLF line endings', () => {
    const csv = buildCsvContent(
      [
        { header: 'Title', accessor: 'title' },
        { header: 'Copies', accessor: (row) => `${row.available}/${row.total}` },
      ],
      [{ title: 'The River Between', available: 2, total: 3 }],
    );

    expect(csv).toBe('\uFEFFTitle,Copies\r\nThe River Between,2/3');
  });

  it('creates and revokes an object URL when downloading CSV', () => {
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:mock-url');
    const revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      downloadCsvFile({
        filename: 'books.csv',
        columns: [{ header: 'Title', accessor: 'title' }],
        rows: [{ title: 'Atlas' }],
      });

      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    } finally {
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
      clickSpy.mockRestore();
    }
  });
});
