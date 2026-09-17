import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import ReportToolbar from '../../components/reports/ReportToolbar';
import ReportTable from '../../components/reports/ReportTable';
import ReportChart from '../../components/reports/ReportChart';
import { exportToCSV, printReport, getDefaultDateRange, formatCurrency } from '../../utils/reportUtils';

const TABS = ['Stock Summary', 'Stock Valuation', 'Low Stock', 'Out of Stock', 'Expiry', 'Stock Movement'];

const InventoryReports = () => {
  const defaults = getDefaultDateRange();
  const [activeTab, setActiveTab] = useState('Stock Summary');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [search, setSearch] = useState('');
  const [data, setData] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(false);

  const endpointMap = {
    'Stock Summary': '/reports/inventory/stock-summary',
    'Stock Valuation': '/reports/inventory/valuation',
    'Low Stock': '/reports/inventory/low-stock',
    'Out of Stock': '/reports/inventory/out-of-stock',
    'Expiry': '/reports/inventory/expiry',
    'Stock Movement': '/reports/inventory/stock-movement'
  };

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(endpointMap[activeTab], { params: { from, to, search } });
      setData(res.data.data || []);
      setTotals(res.data.totals || null);
    } catch { setData([]); } finally { setLoading(false); }
  }, [activeTab, from, to, search]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const columnDefs = {
    'Stock Summary': [
      { header: 'Product', key: 'name' },
      { header: 'SKU', key: 'sku' },
      { header: 'Category', key: 'category' },
      { header: 'Stock', key: 'currentStock', align: 'right' },
      { header: 'Min Stock', key: 'minimumStock', align: 'right' },
      { header: 'Stock Value (₹)', key: 'stockValue', align: 'right', cell: r => formatCurrency(r.stockValue) },
      {
        header: 'Status', key: 'status', align: 'center', cell: r => {
          const colors = { 'In Stock': 'bg-green-100 text-green-700', 'Low Stock': 'bg-yellow-100 text-yellow-700', 'Out of Stock': 'bg-red-100 text-red-700' };
          return <span className={`px-2 py-1 rounded-full text-xs font-medium ${colors[r.status] || 'bg-gray-100 text-gray-600'}`}>{r.status}</span>;
        }
      }
    ],
    'Stock Valuation': [
      { header: 'Product', key: 'name' },
      { header: 'SKU', key: 'sku' },
      { header: 'Category', key: 'category' },
      { header: 'Stock Qty', key: 'currentStock', align: 'right' },
      { header: 'Purchase Price', key: 'purchasePrice', align: 'right', cell: r => formatCurrency(r.purchasePrice) },
      { header: 'Purchase Value (₹)', key: 'purchaseValue', align: 'right', cell: r => formatCurrency(r.purchaseValue) },
      { header: 'Selling Value (₹)', key: 'sellingValue', align: 'right', cell: r => formatCurrency(r.sellingValue) },
      { header: 'Potential Profit (₹)', key: 'potentialProfit', align: 'right', cell: r => <span className="text-green-600 font-medium">{formatCurrency(r.potentialProfit)}</span> }
    ],
    'Low Stock': [
      { header: 'Product', key: 'name' },
      { header: 'SKU', key: 'sku' },
      { header: 'Current Stock', key: 'currentStock', align: 'right', cell: r => <span className="text-yellow-600 font-bold">{r.currentStock}</span> },
      { header: 'Min Stock', key: 'minimumStock', align: 'right' },
      { header: 'Shortage', key: 'shortage', align: 'right', cell: r => <span className="text-red-600">{r.minimumStock - r.currentStock}</span> }
    ],
    'Out of Stock': [
      { header: 'Product', key: 'name' },
      { header: 'SKU', key: 'sku' },
      { header: 'Stock', key: 'currentStock', align: 'right', cell: r => <span className="text-red-600 font-bold">0</span> },
      { header: 'Purchase Price (₹)', key: 'purchasePrice', align: 'right', cell: r => formatCurrency(r.purchasePrice) }
    ],
    'Expiry': [
      { header: 'Product', key: 'name' },
      { header: 'SKU', key: 'sku' },
      { header: 'Stock', key: 'currentStock', align: 'right' },
      { header: 'Batch #', key: 'batchNumber' },
      { header: 'Expiry Date', key: 'expiryDate' },
      { header: 'Days Left', key: 'daysToExpiry', align: 'right', cell: r => <span className={r.daysToExpiry < 0 ? 'text-red-600 font-bold' : r.daysToExpiry < 30 ? 'text-orange-500 font-semibold' : 'text-yellow-600'}>{r.daysToExpiry < 0 ? 'EXPIRED' : `${r.daysToExpiry}d`}</span> },
      { header: 'Status', key: 'status', align: 'center', cell: r => <span className={`px-2 py-1 rounded-full text-xs font-medium ${r.status === 'Expired' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>{r.status}</span> }
    ],
    'Stock Movement': [
      { header: 'Date', key: 'createdAt', cell: r => new Date(r.createdAt).toLocaleDateString('en-IN') },
      { header: 'Product', key: 'productName', cell: r => r.productId?.name || '-' },
      { header: 'SKU', key: 'sku', cell: r => r.productId?.sku || '-' },
      { header: 'Type', key: 'type', cell: r => {
        const colors = { OPENING: 'bg-blue-100 text-blue-700', PURCHASE: 'bg-green-100 text-green-700', SALE: 'bg-red-100 text-red-700', ADJUSTMENT_ADD: 'bg-teal-100 text-teal-700', ADJUSTMENT_SUBTRACT: 'bg-orange-100 text-orange-700', RETURN: 'bg-purple-100 text-purple-700' };
        return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${colors[r.type] || 'bg-gray-100'}`}>{r.type}</span>;
      }},
      { header: 'Qty', key: 'quantity', align: 'right' },
      { header: 'Before', key: 'previousStock', align: 'right' },
      { header: 'After', key: 'newStock', align: 'right' },
      { header: 'Reference', key: 'reference' },
      { header: 'User', key: 'user', cell: r => r.performedBy?.name || '-' }
    ]
  };

  const columns = columnDefs[activeTab] || [];

  // Valuation summary cards
  const valuationCards = activeTab === 'Stock Valuation' && totals ? [
    { label: 'Total Purchase Value', value: formatCurrency(totals.totalPurchaseValue), color: 'text-blue-600' },
    { label: 'Total Selling Value', value: formatCurrency(totals.totalSellingValue), color: 'text-green-600' },
    { label: 'Potential Profit', value: formatCurrency(totals.totalPotentialProfit), color: 'text-purple-600' }
  ] : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Inventory Reports</h1>
          <Link to="/reports" className="text-sm text-blue-600 hover:underline">← Back to Reports Center</Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {TABS.map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); setData([]); setTotals(null); }}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab ? 'bg-white text-green-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      <ReportToolbar
        from={from} to={to} onFromChange={setFrom} onToChange={setTo}
        search={search} onSearchChange={['Stock Movement', 'Stock Valuation'].includes(activeTab) ? undefined : setSearch}
        onExportCSV={() => exportToCSV(data, columns, `inventory_${activeTab.toLowerCase().replace(/ /g, '_')}`)}
        onPrint={() => printReport(`Inventory Report - ${activeTab}`)}
      />

      {/* Valuation Summary */}
      {valuationCards && (
        <div className="grid grid-cols-3 gap-4">
          {valuationCards.map(c => (
            <div key={c.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm text-center">
              <p className="text-xs text-gray-500 font-medium">{c.label}</p>
              <p className={`text-xl font-bold mt-1 ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Quick stats for alert reports */}
      {['Low Stock', 'Out of Stock', 'Expiry'].includes(activeTab) && data.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-center gap-3">
          <span className="text-2xl">⚠️</span>
          <div>
            <p className="font-semibold text-yellow-800">{data.length} product{data.length > 1 ? 's' : ''} need attention</p>
            <p className="text-sm text-yellow-600">Review and take action on the items listed below.</p>
          </div>
        </div>
      )}

      {/* Chart for valuation */}
      {activeTab === 'Stock Valuation' && data.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-600 mb-4">Top 10 Products by Purchase Value</h3>
          <ReportChart type="bar" data={data.slice(0, 10)} xKey="name"
            bars={[{ key: 'purchaseValue', label: 'Purchase Value' }, { key: 'sellingValue', label: 'Selling Value' }]} />
        </div>
      )}

      {loading ? <div className="py-12 text-center text-gray-400">Loading report...</div>
        : <ReportTable columns={columns} data={data} />}
    </div>
  );
};

export default InventoryReports;
