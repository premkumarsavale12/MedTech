import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import ReportToolbar from '../../components/reports/ReportToolbar';
import ReportTable from '../../components/reports/ReportTable';
import ReportChart from '../../components/reports/ReportChart';
import { exportToCSV, printReport, getDefaultDateRange, formatCurrency } from '../../utils/reportUtils';

const TABS = ['Purchase Summary', 'By Supplier', 'By Product', 'Purchase Returns'];

const PurchaseReports = () => {
  const defaults = getDefaultDateRange();
  const [activeTab, setActiveTab] = useState('Purchase Summary');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [search, setSearch] = useState('');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const endpointMap = {
    'Purchase Summary': '/reports/purchases/summary',
    'By Supplier': '/reports/purchases/by-supplier',
    'By Product': '/reports/purchases/by-product',
    'Purchase Returns': '/reports/purchases/returns'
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
    'Purchase Summary': [
      { header: 'Date', key: 'date' },
      { header: 'Purchases', key: 'totalPurchases', align: 'right' },
      { header: 'Amount (₹)', key: 'totalAmount', align: 'right', cell: r => formatCurrency(r.totalAmount) },
      { header: 'Tax (₹)', key: 'totalTax', align: 'right', cell: r => formatCurrency(r.totalTax) },
      { header: 'Discount (₹)', key: 'totalDiscount', align: 'right', cell: r => formatCurrency(r.totalDiscount) },
      { header: 'Paid (₹)', key: 'amountPaid', align: 'right', cell: r => formatCurrency(r.amountPaid) },
      { header: 'Due (₹)', key: 'amountDue', align: 'right', cell: r => <span className={r.amountDue > 0 ? 'text-red-600 font-medium' : ''}>{formatCurrency(r.amountDue)}</span> }
    ],
    'By Supplier': [
      { header: 'Supplier', key: 'supplierName' },
      { header: 'Purchases', key: 'totalPurchases', align: 'right' },
      { header: 'Amount (₹)', key: 'totalAmount', align: 'right', cell: r => formatCurrency(r.totalAmount) },
      { header: 'Tax (₹)', key: 'totalTax', align: 'right', cell: r => formatCurrency(r.totalTax) },
      { header: 'Paid (₹)', key: 'amountPaid', align: 'right', cell: r => formatCurrency(r.amountPaid) },
      { header: 'Due (₹)', key: 'amountDue', align: 'right', cell: r => <span className={r.amountDue > 0 ? 'text-red-600 font-medium' : ''}>{formatCurrency(r.amountDue)}</span> }
    ],
    'By Product': [
      { header: 'Product', key: 'productName' },
      { header: 'SKU', key: 'sku' },
      { header: 'Qty Purchased', key: 'totalQtyPurchased', align: 'right' },
      { header: 'Amount (₹)', key: 'totalAmount', align: 'right', cell: r => formatCurrency(r.totalAmount) },
      { header: 'Tax (₹)', key: 'totalTax', align: 'right', cell: r => formatCurrency(r.totalTax) },
      { header: 'Avg Price (₹)', key: 'avgPurchasePrice', align: 'right', cell: r => formatCurrency(r.avgPurchasePrice) }
    ],
    'Purchase Returns': [
      { header: 'Return No.', key: 'returnNumber' },
      { header: 'Date', key: 'returnDate' },
      { header: 'Supplier', key: 'supplierName' },
      { header: 'Amount (₹)', key: 'grandTotal', align: 'right', cell: r => formatCurrency(r.grandTotal) },
      { header: 'Reason', key: 'reason' }
    ]
  };

  const chartConfig = {
    'Purchase Summary': { xKey: 'date', bars: [{ key: 'totalAmount', label: 'Purchases' }, { key: 'amountPaid', label: 'Paid' }] },
    'By Supplier': { xKey: 'supplierName', bars: [{ key: 'totalAmount', label: 'Purchases' }, { key: 'amountDue', label: 'Due' }] },
    'By Product': { xKey: 'productName', bars: [{ key: 'totalAmount', label: 'Purchases' }] },
    'Purchase Returns': { xKey: 'returnNumber', bars: [{ key: 'grandTotal', label: 'Returns' }] }
  };

  const columns = columnDefs[activeTab] || [];
  const chart = chartConfig[activeTab] || {};
  const totalsRow = data.length > 0 ? Object.fromEntries(
    columns.filter(c => c.align === 'right').map(c => [c.key, formatCurrency(data.reduce((sum, row) => sum + (Number(row[c.key]) || 0), 0))])
  ) : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Purchase Reports</h1>
        <Link to="/reports" className="text-sm text-blue-600 hover:underline">← Back to Reports Center</Link>
      </div>

      <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-fit">
        {TABS.map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); setData([]); }}
            className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeTab === tab ? 'bg-white text-red-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      <ReportToolbar
        from={from} to={to} onFromChange={setFrom} onToChange={setTo}
        search={search} onSearchChange={setSearch}
        onExportCSV={() => exportToCSV(data, columns, `purchase_${activeTab.toLowerCase().replace(/ /g, '_')}`)}
        onPrint={() => printReport(`Purchase Report - ${activeTab}`)}
      />

      {data.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Records', value: data.length },
            { label: 'Total Purchases', value: formatCurrency(data.reduce((sum, row) => sum + (row.totalAmount || row.grandTotal || 0), 0)) },
            { label: 'Total Tax', value: formatCurrency(data.reduce((sum, row) => sum + (row.totalTax || 0), 0)) },
            { label: 'Total Paid', value: formatCurrency(data.reduce((sum, row) => sum + (row.amountPaid || 0), 0)) }
          ].map(card => (
            <div key={card.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <p className="text-xs text-gray-500 font-medium">{card.label}</p>
              <p className="text-xl font-bold text-gray-800 mt-1">{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {data.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-600 mb-4">{activeTab} - Chart</h3>
          <ReportChart type={activeTab === 'Purchase Summary' ? 'line' : 'bar'} data={data.slice(0, 20)} xKey={chart.xKey} bars={chart.bars} />
        </div>
      )}

      {loading ? <div className="py-12 text-center text-gray-400">Loading report...</div>
        : <ReportTable columns={columns} data={data} totalsRow={totalsRow} />}
    </div>
  );
};
export default PurchaseReports;