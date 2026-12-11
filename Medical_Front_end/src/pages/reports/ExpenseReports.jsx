import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import ReportToolbar from '../../components/reports/ReportToolbar';
import ReportTable from '../../components/reports/ReportTable';
import ReportChart from '../../components/reports/ReportChart';
import { exportToCSV, printReport, getDefaultDateRange, formatCurrency } from '../../utils/reportUtils';

const TABS = ['Expense Summary', 'By Category'];

const ExpenseReports = () => {
  const defaults = getDefaultDateRange();
  const [activeTab, setActiveTab] = useState('Expense Summary');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [search, setSearch] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const endpointMap = {
    'Expense Summary': '/reports/expenses/summary',
    'By Category': '/reports/expenses/by-category'
  };

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(endpointMap[activeTab], { params: { from, to, search } });
      setData(res.data.data || []);
    } catch { setData([]); } finally { setLoading(false); }
  }, [activeTab, from, to, search]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const columnDefs = {
    'Expense Summary': [
      { header: 'Date', key: 'date' },
      { header: 'Expenses', key: 'totalExpenses', align: 'right' },
      { header: 'Amount (₹)', key: 'totalAmount', align: 'right', cell: r => formatCurrency(r.totalAmount) }
    ],
    'By Category': [
      { header: 'Category', key: 'categoryName' },
      { header: 'Expenses', key: 'totalExpenses', align: 'right' },
      { header: 'Amount (₹)', key: 'totalAmount', align: 'right', cell: r => formatCurrency(r.totalAmount) }
    ]
  };

  const columns = columnDefs[activeTab] || [];
  const chartConfig = activeTab === 'Expense Summary'
    ? { xKey: 'date', bars: [{ key: 'totalAmount', label: 'Expenses' }] }
    : { xKey: 'categoryName', bars: [{ key: 'totalAmount', label: 'Expenses' }] };
  const totalAmount = data.reduce((sum, row) => sum + (Number(row.totalAmount) || 0), 0);
  const totalExpenses = data.reduce((sum, row) => sum + (Number(row.totalExpenses) || 0), 0);
  const totalsRow = data.length > 0 ? {
    totalExpenses: totalExpenses,
    totalAmount: formatCurrency(totalAmount)
  } : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Expense Reports</h1>
        <Link to="/reports" className="text-sm text-blue-600 hover:underline">← Back to Reports Center</Link>
      </div>

      <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-fit">
        {TABS.map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); setData([]); }}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeTab === tab ? 'bg-white text-gray-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      <ReportToolbar
        from={from} to={to} onFromChange={setFrom} onToChange={setTo}
        search={search} onSearchChange={setSearch}
        onExportCSV={() => exportToCSV(data, columns, `expense_${activeTab.toLowerCase().replace(/ /g, '_')}`)}
        onPrint={() => printReport(`Expense Report - ${activeTab}`)}
      />

      {data.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-500 font-medium">Total Expenses</p>
            <p className="text-xl font-bold text-gray-800 mt-1">{totalExpenses}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
            <p className="text-xs text-gray-500 font-medium">Total Amount</p>
            <p className="text-xl font-bold text-gray-800 mt-1">{formatCurrency(totalAmount)}</p>
          </div>
        </div>
      )}

      {data.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-600 mb-4">{activeTab} - Chart</h3>
          <ReportChart type={activeTab === 'Expense Summary' ? 'line' : 'bar'} data={data} xKey={chartConfig.xKey} bars={chartConfig.bars} />
        </div>
      )}

      {loading ? <div className="py-12 text-center text-gray-400">Loading report...</div>
        : <ReportTable columns={columns} data={data} totalsRow={totalsRow} />}
    </div>
  );
};
export default ExpenseReports;