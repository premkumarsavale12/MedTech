import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import ReportToolbar from '../../components/reports/ReportToolbar';
import ReportTable from '../../components/reports/ReportTable';
import ReportChart from '../../components/reports/ReportChart';
import { exportToCSV, printReport, getDefaultDateRange, formatCurrency } from '../../utils/reportUtils';

const TABS = ['Tax Summary', 'Sales GST', 'Input Tax Credit'];

const GSTReports = () => {
  const defaults = getDefaultDateRange();
  const [activeTab, setActiveTab] = useState('Tax Summary');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);

  const endpointMap = {
    'Tax Summary': '/reports/gst/tax-summary',
    'Sales GST': '/reports/gst/sales-gst',
    'Input Tax Credit': '/reports/gst/tax-summary',
  };

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(endpointMap[activeTab], { params: { from, to } });
      if (activeTab === 'Tax Summary' || activeTab === 'Input Tax Credit') {
        setSummary(res.data.summary || null);
        setData([]);
      } else {
        setData(res.data.data || []);
        setSummary(res.data.totals || null);
      }
    } catch { setData([]); setSummary(null); } finally { setLoading(false); }
  }, [activeTab, from, to]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const salesGSTColumns = [
    { header: 'GST Rate', key: 'gstRate', cell: r => `${r.gstRate}%` },
    { header: 'Taxable Amount (₹)', key: 'taxableAmount', align: 'right', cell: r => formatCurrency(r.taxableAmount) },
    { header: 'CGST (₹)', key: 'totalCgst', align: 'right', cell: r => formatCurrency(r.totalCgst) },
    { header: 'SGST (₹)', key: 'totalSgst', align: 'right', cell: r => formatCurrency(r.totalSgst) },
    { header: 'IGST (₹)', key: 'totalIgst', align: 'right', cell: r => formatCurrency(r.totalIgst) },
    { header: 'CESS (₹)', key: 'totalCess', align: 'right', cell: r => formatCurrency(r.totalCess) },
    { header: 'Total Tax (₹)', key: 'totalTax', align: 'right', cell: r => <span className="font-bold text-blue-700">{formatCurrency(r.totalTax)}</span> },
  ];

  const taxSummaryCards = summary ? [
    { label: 'Total Sales', value: formatCurrency(summary.totalSales), color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Taxable Amount', value: formatCurrency(summary.taxableAmount), color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { label: 'Output CGST', value: formatCurrency(summary.outputCgst), color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Output SGST', value: formatCurrency(summary.outputSgst), color: 'text-teal-600', bg: 'bg-teal-50' },
    { label: 'Output IGST', value: formatCurrency(summary.outputIgst), color: 'text-cyan-600', bg: 'bg-cyan-50' },
    { label: 'Total Output Tax', value: formatCurrency(summary.totalOutputTax), color: 'text-purple-700', bg: 'bg-purple-50' },
    { label: 'Input Tax (Purchases)', value: formatCurrency(summary.inputCgst + summary.inputSgst + summary.inputIgst), color: 'text-orange-600', bg: 'bg-orange-50' },
    { label: 'Net Tax Payable', value: formatCurrency(summary.netTaxPayable), color: 'text-red-700', bg: 'bg-red-50' },
  ] : [];

  const itcRows = summary ? [
    { label: 'Total Output Tax (on Sales)', outputTax: summary.totalOutputTax, inputTax: null, net: null },
    { label: 'Total Input Tax Credit (on Purchases)', outputTax: null, inputTax: 0, net: null },
    { label: 'Net GST Payable', outputTax: null, inputTax: null, net: summary.netTaxPayable },
  ] : [];

  const itcColumns = [
    { header: 'Description', key: 'label' },
    { header: 'Output Tax (₹)', key: 'outputTax', align: 'right', cell: r => r.outputTax !== null ? formatCurrency(r.outputTax) : '-' },
    { header: 'Input Tax Credit (₹)', key: 'inputTax', align: 'right', cell: r => r.inputTax !== null ? formatCurrency(r.inputTax) : '-' },
    { header: 'Net Payable (₹)', key: 'net', align: 'right', cell: r => r.net !== null ? <span className="text-red-600 font-bold">{formatCurrency(r.net)}</span> : '-' },
  ];

  const columns = activeTab === 'Sales GST' ? salesGSTColumns : itcColumns;
  const tableData = activeTab === 'Tax Summary' ? [] : activeTab === 'Sales GST' ? data : itcRows;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">GST Reports</h1>
        <Link to="/reports" className="text-sm text-blue-600 hover:underline">← Back to Reports Center</Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {TABS.map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); setData([]); setSummary(null); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      <ReportToolbar
        from={from} to={to} onFromChange={setFrom} onToChange={setTo}
        onExportCSV={activeTab === 'Sales GST' ? () => exportToCSV(data, salesGSTColumns, 'gst_sales') : undefined}
        onPrint={() => printReport(`GST Report - ${activeTab}`)}
      />

      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading report...</div>
      ) : (
        <>
          {/* Tax Summary Cards */}
          {(activeTab === 'Tax Summary' || activeTab === 'Input Tax Credit') && taxSummaryCards.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {taxSummaryCards.map(card => (
                <div key={card.label} className={`${card.bg} rounded-xl border border-gray-100 p-4 shadow-sm`}>
                  <p className="text-xs text-gray-500 font-medium">{card.label}</p>
                  <p className={`text-lg font-bold mt-1 ${card.color}`}>{card.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* GST Slabs Chart */}
          {activeTab === 'Sales GST' && data.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-600 mb-4">Tax Collection by GST Rate Slab</h3>
              <ReportChart
                type="pie"
                data={data.map(d => ({ ...d, name: `${d.gstRate}% GST` }))}
                xKey="name"
                bars={[{ key: 'totalTax', label: 'Tax Collected' }]}
              />
            </div>
          )}

          {/* Sales GST Totals */}
          {activeTab === 'Sales GST' && summary && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { label: 'Taxable Amount', value: formatCurrency(summary.taxableAmount) },
                { label: 'Total CGST', value: formatCurrency(summary.totalCgst) },
                { label: 'Total SGST', value: formatCurrency(summary.totalSgst) },
                { label: 'Total IGST', value: formatCurrency(summary.totalIgst) },
                { label: 'Total CESS', value: formatCurrency(summary.totalCess) },
                { label: 'Grand Total Tax', value: formatCurrency(summary.totalTax) },
              ].map(c => (
                <div key={c.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <p className="text-xs text-gray-500">{c.label}</p>
                  <p className="text-lg font-bold text-gray-800 mt-1">{c.value}</p>
                </div>
              ))}
            </div>
          )}

          {/* Table */}
          {tableData.length > 0 && <ReportTable columns={columns} data={tableData} />}

          {/* GSTR Note */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
            <p className="font-semibold mb-1">📋 GSTR Filing Notes</p>
            <ul className="list-disc list-inside space-y-1 text-blue-600">
              <li>GSTR-1: Report all outward supplies (Sales GST tab data)</li>
              <li>GSTR-3B: Summarized monthly return using Tax Summary data</li>
              <li>Input Tax Credit is available once the Purchase module is configured</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
};

export default GSTReports;
