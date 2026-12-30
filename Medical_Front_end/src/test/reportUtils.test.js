import { describe, expect, it, vi } from 'vitest';
import { exportToCSV, getDefaultDateRange } from '../utils/reportUtils';

describe('report utilities', () => {
  it('returns a valid default date range', () => {
    const range = getDefaultDateRange();
    expect(range.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(range.to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('does not create a CSV for an empty report', () => {
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:test');
    exportToCSV([], [], 'empty-report');
    expect(createObjectUrl).not.toHaveBeenCalled();
    createObjectUrl.mockRestore();
  });
});
