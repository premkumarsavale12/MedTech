import React from 'react';
import { Search, Download, Printer, FileSpreadsheet } from 'lucide-react';

const ReportToolbar = ({
  from, to, onFromChange, onToChange,
  search, onSearchChange,
  onExportCSV, onExportPDF, onPrint,
  extraFilters
}) => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-3 sm:p-4 flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:items-end">
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:flex sm:items-end gap-2 w-full sm:w-auto">
        <div className="w-full sm:w-auto">
          <label className="block text-xs text-gray-500 font-medium mb-1">From</label>
          <input
            type="date"
            value={from}
            onChange={e => onFromChange(e.target.value)}
            className="w-full sm:w-auto border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        <div className="w-full sm:w-auto">
          <label className="block text-xs text-gray-500 font-medium mb-1">To</label>
          <input
            type="date"
            value={to}
            onChange={e => onToChange(e.target.value)}
            className="w-full sm:w-auto border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
      </div>

      {extraFilters && <div className="flex flex-wrap items-end gap-2 w-full sm:w-auto">{extraFilters}</div>}

      {/* Search */}
      {onSearchChange !== undefined && (
        <div className="w-full sm:flex-1 sm:min-w-[180px]">
          <label className="block text-xs text-gray-500 font-medium mb-1">Search</label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => onSearchChange(e.target.value)}
              placeholder="Search..."
              className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      )}

      {/* Export Buttons */}
      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:ml-auto">
        {onExportCSV && (
          <button
            onClick={onExportCSV}
            className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 py-2 bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 text-sm font-medium"
          >
            <FileSpreadsheet className="w-4 h-4" /> CSV
          </button>
        )}
        {onExportPDF && (
          <button
            onClick={onExportPDF}
            className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 py-2 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 text-sm font-medium"
          >
            <Download className="w-4 h-4" /> PDF
          </button>
        )}
        {onPrint && (
          <button
            onClick={onPrint}
            className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3 py-2 bg-gray-50 text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-100 text-sm font-medium"
          >
            <Printer className="w-4 h-4" /> Print
          </button>
        )}
      </div>
    </div>
  );
};
export default ReportToolbar;