import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import ReportToolbar from '../../components/reports/ReportToolbar';
import ReportTable from '../../components/reports/ReportTable';
import ReportChart from '../../components/reports/ReportChart';
import { exportToCSV, printReport, getDefaultDateRange, formatCurrency } from '../../utils/reportUtils';

const TABS = ['Daily Sales', 'Monthly Sales', 'By Product', 'By Customer', 'Profit'];

const SalesReports = () => {
  const defaults = getDefaultDateRange();
  const [activeTab, setActiveTab] = useState('Daily Sales');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [search, setSearch] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());

  const endpointMap = {
    'Daily Sales': '/reports/sales/daily',
    'Monthly Sales': '/reports/sales/monthly',
    'By Product': '/reports/sales/by-product',
    'By Customer': '/reports/sales/by-customer',
    'Profit': '/reports/sales/profit'
  };

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = activeTab === 'Monthly Sales'
        ? { year }
        : { from, to, search };
      const res = await api.get(endpointMap[activeTab], { params });
      setData(res.data.data || []);
    } catch { setData([]); } finally { setLoading(false); }
  }, [activeTab, from, to, search, year]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  // ── Column definitions ──────────────────────────────────────────────────
  const columnDefs = {
    'Daily Sales': [
      { header: 'Date', key: 'date' },
      { header: 'Invoices', key: 'totalInvoices', align: 'right' },
      { header: 'Sales (₹)', key: 'totalSales', align: 'right', cell: r => formatCurrency(r.totalSales) },
      { header: 'Tax (₹)', key: 'totalTax', align: 'right', cell: r => formatCurrency(r.totalTax) },
      { header: 'Discount (₹)', key: 'totalDiscount', align: 'right', cell: r => formatCurrency(r.totalDiscount) },
      { header: 'Paid (₹)', key: 'amountPaid', align: 'right', cell: r => formatCurrency(r.amountPaid) },
      { header: 'Due (₹)', key: 'amountDue', align: 'right', cell: r => <span className={r.amountDue > 0 ? 'text-red-600 font-medium' : ''}>{formatCurrency(r.amountDue)}</span> }
    ],
    'Monthly Sales': [
      { header: 'Month', key: 'month' },
      { header: 'Invoices', key: 'totalInvoices', align: 'right' },
      { header: 'Sales (₹)', key: 'totalSales', align: 'right', cell: r => formatCurrency(r.totalSales) },
      { header: 'Tax (₹)', key: 'totalTax', align: 'right', cell: r => formatCurrency(r.totalTax) },
      { header: 'Paid (₹)', key: 'amountPaid', align: 'right', cell: r => formatCurrency(r.amountPaid) },
      { header: 'Due (₹)', key: 'amountDue', align: 'right', cell: r => formatCurrency(r.amountDue) }
    ],
    'By Product': [
      { header: 'Product', key: 'productName' },
      { header: 'SKU', key: 'sku' },
      { header: 'Qty Sold', key: 'totalQtySold', align: 'right' },
      { header: 'Revenue (₹)', key: 'totalRevenue', align: 'right', cell: r => formatCurrency(r.totalRevenue) },
      { header: 'Tax (₹)', key: 'totalTax', align: 'right', cell: r => formatCurrency(r.totalTax) },
      { header: 'Avg Rate (₹)', key: 'avgRate', align: 'right', cell: r => formatCurrency(r.avgRate) }
    ],
    'By Customer': [
      { header: 'Customer', key: 'customerName' },
      { header: 'Invoices', key: 'totalInvoices', align: 'right' },
      { header: 'Total (₹)', key: 'totalAmount', align: 'right', cell: r => formatCurrency(r.totalAmount) },
      { header: 'Paid (₹)', key: 'totalPaid', align: 'right', cell: r => formatCurrency(r.totalPaid) },
      { header: 'Due (₹)', key: 'totalDue', align: 'right', cell: r => <span className={r.totalDue > 0 ? 'text-red-600 font-medium' : ''}>{formatCurrency(r.totalDue)}</span> }
    ],
    'Profit': [
      { header: 'Date', key: 'date' },
      { header: 'Revenue (₹)', key: 'revenue', align: 'right', cell: r => formatCurrency(r.revenue) },
      { header: 'Cost (₹)', key: 'costOfGoods', align: 'right', cell: r => formatCurrency(r.costOfGoods) },
      { header: 'Gross Profit (₹)', key: 'grossProfit', align: 'right', cell: r => <span className={r.grossProfit >= 0 ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>{formatCurrency(r.grossProfit)}</span> }
    ]
  };

  // ── Chart config ────────────────────────────────────────────────────────
  const chartConfig = {
    'Daily Sales': { xKey: 'date', bars: [{ key: 'totalSales', label: 'Sales' }, { key: 'amountPaid', label: 'Paid' }] },
    'Monthly Sales': { xKey: 'month', type: 'line', bars: [{ key: 'totalSales', label: 'Sales' }, { key: 'amountPaid', label: 'Paid' }] },
    'By Product': { xKey: 'productName', bars: [{ key: 'totalRevenue', label: 'Revenue' }] },
    'By Customer': { xKey: 'customerName', bars: [{ key: 'totalAmount', label: 'Total' }, { key: 'totalDue', label: 'Due' }] },
    'Profit': { xKey: 'date', bars: [{ key: 'revenue', label: 'Revenue' }, { key: 'costOfGoods', label: 'Cost' }, { key: 'grossProfit', label: 'Profit' }] }
  };

  const columns = columnDefs[activeTab] || [];
  const chart = chartConfig[activeTab] || {};

  const totalsRow = data.length > 0 ? Object.fromEntries(
    columns.filter(c => c.align === 'right').map(c => [c.key, formatCurrency(data.reduce((s, r) => s + (Number(r[c.key]) || 0), 0))])
  ) : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Sales Reports</h1>
          <Link to="/reports" className="text-sm text-blue-600 hover:underline">← Back to Reports Center</Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-fit">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => { setActiveTab(tab); setData([]); }}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeTab === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <ReportToolbar
        from={from} to={to} onFromChange={setFrom} onToChange={setTo}
        search={search} onSearchChange={setSearch}
        onExportCSV={() => exportToCSV(data, columns, `sales_${activeTab.toLowerCase().replace(/ /g, '_')}`)}
        onPrint={() => printReport(`Sales Report - ${activeTab}`)}
        extraFilters={activeTab === 'Monthly Sales' && (
          <div>
            <label className="block text-xs text-gray-500 font-medium mb-1">Year</label>
            <input type="number" value={year} onChange={e => setYear(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-24" />
          </div>
        )}
      />

      {/* Summary Cards */}
      {data.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Records', value: data.length },
            { label: 'Total Sales', value: formatCurrency(data.reduce((s, r) => s + (r.totalSales || r.totalRevenue || r.totalAmount || r.revenue || 0), 0)) },
            { label: 'Total Tax', value: formatCurrency(data.reduce((s, r) => s + (r.totalTax || 0), 0)) },
            { label: 'Total Discount', value: formatCurrency(data.reduce((s, r) => s + (r.totalDiscount || 0), 0)) }
          ].map(card => (
            <div key={card.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <p className="text-xs text-gray-500 font-medium">{card.label}</p>
              <p className="text-xl font-bold text-gray-800 mt-1">{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      {data.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-600 mb-4">{activeTab} — Chart</h3>
          <ReportChart type={chart.type || 'bar'} data={data} xKey={chart.xKey} bars={chart.bars} />
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading report...</div>
      ) : (
        <ReportTable columns={columns} data={data} totalsRow={totalsRow} />
      )}
    </div>
  );
};
export default SalesReports;