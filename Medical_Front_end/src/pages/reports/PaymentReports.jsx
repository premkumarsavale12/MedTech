import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import ReportToolbar from '../../components/reports/ReportToolbar';
import ReportTable from '../../components/reports/ReportTable';
import ReportChart from '../../components/reports/ReportChart';
import { exportToCSV, printReport, getDefaultDateRange, formatCurrency } from '../../utils/reportUtils';

const TABS = ['Customer Receivables', 'Cash', 'UPI', 'Card', 'Bank', 'All Payments'];
const MODE_MAP = { Cash: 'cash', UPI: 'upi', Card: 'card', Bank: 'bank', 'All Payments': '' };

const PaymentReports = () => {
  const defaults = getDefaultDateRange();
  const [activeTab, setActiveTab] = useState('Customer Receivables');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [search, setSearch] = useState('');
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState([]);
  const [totalReceivable, setTotalReceivable] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'Customer Receivables') {
        const res = await api.get('/reports/payments/receivables', { params: { search } });
        setData(res.data.data || []);
        setTotalReceivable(res.data.totalReceivable || 0);
      } else {
        const mode = MODE_MAP[activeTab];
        const res = await api.get('/reports/payments/by-mode', { params: { from, to, mode } });
        setData(res.data.data || []);
        setSummary(res.data.summary || []);
      }
    } catch { setData([]); } finally { setLoading(false); }
  }, [activeTab, from, to, search]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const receivableColumns = [
    { header: 'Customer', key: 'name' },
    { header: 'Mobile', key: 'mobile' },
    { header: 'Email', key: 'email' },
    { header: 'Outstanding (₹)', key: 'outstandingBalance', align: 'right', cell: r => <span className="text-red-600 font-bold">{formatCurrency(r.outstandingBalance)}</span> },
    { header: 'Credit Limit (₹)', key: 'creditLimit', align: 'right', cell: r => formatCurrency(r.creditLimit) }
  ];

  const paymentColumns = [
    { header: 'Date', key: 'date' },
    {
      header: 'Mode', key: 'mode', cell: r => {
        const icons = { cash: '💵', upi: '📱', card: '💳', bank: '🏦', credit: '📋' };
        return <span className="capitalize">{icons[r.mode]} {r.mode}</span>;
      }
    },
    { header: 'Transactions', key: 'count', align: 'right' },
    { header: 'Amount (₹)', key: 'totalAmount', align: 'right', cell: r => <span className="font-semibold">{formatCurrency(r.totalAmount)}</span> }
  ];

  const columns = activeTab === 'Customer Receivables' ? receivableColumns : paymentColumns;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Payment Reports</h1>
        <Link to="/reports" className="text-sm text-blue-600 hover:underline">← Back to Reports Center</Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-fit">
        {TABS.map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); setData([]); setSummary([]); }}
            className={`px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeTab === tab ? 'bg-white text-purple-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      <ReportToolbar
        from={from} to={to} onFromChange={setFrom} onToChange={setTo}
        search={search} onSearchChange={activeTab === 'Customer Receivables' ? setSearch : undefined}
        onExportCSV={() => exportToCSV(data, columns, `payment_${activeTab.toLowerCase().replace(/ /g, '_')}`)}
        onPrint={() => printReport(`Payment Report - ${activeTab}`)}
      />

      {/* Receivables summary */}
      {activeTab === 'Customer Receivables' && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex justify-between items-center">
          <div>
            <p className="text-sm text-red-600 font-medium">Total Outstanding Receivables</p>
            <p className="text-2xl font-bold text-red-700">{formatCurrency(totalReceivable)}</p>
          </div>
          <span className="text-4xl">📊</span>
        </div>
      )}

      {/* Payment mode summary cards */}
      {activeTab !== 'Customer Receivables' && summary.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {summary.map(s => (
            <div key={s.mode} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
              <p className="text-xs text-gray-500 capitalize">{s.mode}</p>
              <p className="text-xl font-bold text-gray-800 mt-1">{formatCurrency(s.totalAmount)}</p>
              <p className="text-xs text-gray-400">{s.count} transactions</p>
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      {activeTab !== 'Customer Receivables' && data.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-600 mb-4">Collections Over Time</h3>
          <ReportChart type="bar" data={data} xKey="date" bars={[{ key: 'totalAmount', label: 'Amount Collected' }]} />
        </div>
      )}

      {loading ? <div className="py-12 text-center text-gray-400">Loading report...</div>
        : <ReportTable columns={columns} data={data} />}
    </div>
  );
};
export default PaymentReports;