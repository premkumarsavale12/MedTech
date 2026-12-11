import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import ReportToolbar from '../../components/reports/ReportToolbar';
import ReportTable from '../../components/reports/ReportTable';
import ReportChart from '../../components/reports/ReportChart';
import { exportToCSV, printReport, getDefaultDateRange, formatCurrency, formatDate } from '../../utils/reportUtils';

const TABS = ['Tax Summary', 'Sales GST', 'GST by Rate Slab', 'Input Tax Credit'];
const ENDPOINT_MAP = {
  'Tax Summary': '/reports/gst/tax-summary',
  'Sales GST': '/reports/gst/sales-gst',
  'GST by Rate Slab': '/reports/gst/by-rate-slab',
  'Input Tax Credit': '/reports/gst/input-tax-credit',
};

const GSTReports = () => {
  const defaults = getDefaultDateRange();
  const [activeTab, setActiveTab] = useState('Tax Summary');
  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [data, setData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(ENDPOINT_MAP[activeTab], { params: { from, to } });
      if (activeTab === 'Tax Summary') {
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

  const rateSlabColumns = [
    { header: 'GST Rate', key: 'gstRate', cell: r => `${r.gstRate}%` },
    { header: 'Sales Taxable (₹)', key: 'taxableSales', align: 'right', cell: r => formatCurrency(r.taxableSales) },
    { header: 'Output CGST (₹)', key: 'outputCgst', align: 'right', cell: r => formatCurrency(r.outputCgst) },
    { header: 'Output SGST (₹)', key: 'outputSgst', align: 'right', cell: r => formatCurrency(r.outputSgst) },
    { header: 'Output IGST (₹)', key: 'outputIgst', align: 'right', cell: r => formatCurrency(r.outputIgst) },
    { header: 'Output CESS (₹)', key: 'outputCess', align: 'right', cell: r => formatCurrency(r.outputCess) },
    { header: 'Purchase Taxable (₹)', key: 'taxablePurchases', align: 'right', cell: r => formatCurrency(r.taxablePurchases) },
    { header: 'Input CGST (₹)', key: 'inputCgst', align: 'right', cell: r => formatCurrency(r.inputCgst) },
    { header: 'Input SGST (₹)', key: 'inputSgst', align: 'right', cell: r => formatCurrency(r.inputSgst) },
    { header: 'Input IGST (₹)', key: 'inputIgst', align: 'right', cell: r => formatCurrency(r.inputIgst) },
    { header: 'Output Tax (₹)', key: 'outputTax', align: 'right', cell: r => formatCurrency(r.outputTax) },
    { header: 'Input Tax Credit (₹)', key: 'inputTax', align: 'right', cell: r => formatCurrency(r.inputTax) },
    { header: 'Net Tax (₹)', key: 'netTax', align: 'right', cell: r => <span className="font-bold text-blue-700">{formatCurrency(r.netTax)}</span> },
  ];

  const inputTaxCreditColumns = [
    { header: 'Purchase Date', key: 'purchaseDate', cell: r => formatDate(r.purchaseDate), exportKey: 'purchaseDate' },
    { header: 'Purchase No.', key: 'purchaseNumber' },
    { header: 'Supplier', key: 'supplierName' },
    { header: 'Supplier GSTIN', key: 'supplierGstin' },
    { header: 'GST Rate', key: 'gstRate', cell: r => `${r.gstRate}%` },
    { header: 'Taxable Amount (₹)', key: 'taxableAmount', align: 'right', cell: r => formatCurrency(r.taxableAmount) },
    { header: 'CGST (₹)', key: 'cgst', align: 'right', cell: r => formatCurrency(r.cgst) },
    { header: 'SGST (₹)', key: 'sgst', align: 'right', cell: r => formatCurrency(r.sgst) },
    { header: 'IGST (₹)', key: 'igst', align: 'right', cell: r => formatCurrency(r.igst) },
    { header: 'Input Tax Credit (₹)', key: 'inputTaxCredit', align: 'right', cell: r => <span className="font-bold text-green-700">{formatCurrency(r.inputTaxCredit)}</span> },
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

  const columns = activeTab === 'Sales GST' ? salesGSTColumns
    : activeTab === 'GST by Rate Slab' ? rateSlabColumns
      : inputTaxCreditColumns;
  const tableData = activeTab === 'Tax Summary' ? [] : data;
  const exportColumns = activeTab === 'Sales GST' ? salesGSTColumns
    : activeTab === 'GST by Rate Slab' ? rateSlabColumns
      : inputTaxCreditColumns;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">GST Reports</h1>
        <Link to="/reports" className="text-sm text-blue-600 hover:underline">← Back to Reports Center</Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl w-full sm:w-fit">
        {TABS.map(tab => (
          <button key={tab} onClick={() => { setActiveTab(tab); setData([]); setSummary(null); }}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${activeTab === tab ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {tab}
          </button>
        ))}
      </div>

      <ReportToolbar
        from={from} to={to} onFromChange={setFrom} onToChange={setTo}
        onExportCSV={activeTab === 'Tax Summary' ? undefined : () => exportToCSV(
          data,
          exportColumns,
          activeTab === 'Sales GST' ? 'gst_sales' : activeTab === 'GST by Rate Slab' ? 'gst_rate_slab' : 'gst_input_tax_credit'
        )}
        onPrint={() => printReport(`GST Report - ${activeTab}`)}
      />

      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading report...</div>
      ) : (
        <>
          {/* Tax Summary Cards */}
          {activeTab === 'Tax Summary' && taxSummaryCards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {taxSummaryCards.map(card => (
                <div key={card.label} className={`${card.bg} rounded-xl border border-gray-100 p-4 shadow-sm`}>
                  <p className="text-xs text-gray-500 font-medium">{card.label}</p>
                  <p className={`text-lg font-bold mt-1 ${card.color}`}>{card.value}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'Input Tax Credit' && summary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { label: 'Purchases', value: summary.purchaseCount },
                { label: 'Taxable Purchases', value: formatCurrency(summary.taxableAmount) },
                { label: 'Input CGST', value: formatCurrency(summary.cgst) },
                { label: 'Input SGST', value: formatCurrency(summary.sgst) },
                { label: 'Input IGST', value: formatCurrency(summary.igst) },
                { label: 'Total Input Tax Credit', value: formatCurrency(summary.inputTaxCredit) },
              ].map(card => (
                <div key={card.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <p className="text-xs text-gray-500">{card.label}</p>
                  <p className="text-lg font-bold text-gray-800 mt-1">{card.value}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'GST by Rate Slab' && summary && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: 'Output Tax', value: formatCurrency(summary.outputTax) },
                { label: 'Input Tax Credit', value: formatCurrency(summary.inputTax) },
                { label: 'Net Tax', value: formatCurrency(summary.netTax) },
              ].map(card => (
                <div key={card.label} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                  <p className="text-xs text-gray-500">{card.label}</p>
                  <p className="text-lg font-bold text-gray-800 mt-1">{card.value}</p>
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

          {activeTab === 'GST by Rate Slab' && data.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-600 mb-4">Net GST by Rate Slab</h3>
              <ReportChart
                type="bar"
                data={data.map(d => ({ ...d, name: `${d.gstRate}% GST` }))}
                xKey="name"
                bars={[
                  { key: 'outputTax', label: 'Output Tax' },
                  { key: 'inputTax', label: 'Input Tax Credit' },
                ]}
              />
            </div>
          )}

          {/* Sales GST Totals */}
          {activeTab === 'Sales GST' && summary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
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
          {activeTab !== 'Tax Summary' && <ReportTable columns={columns} data={tableData} />}

          {/* GSTR Note */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-700">
            <p className="font-semibold mb-1">📋 GSTR Filing Notes</p>
            <ul className="list-disc list-inside space-y-1 text-blue-600">
              <li>GSTR-1: Report all outward supplies (Sales GST tab data)</li>
              <li>GSTR-3B: Summarized monthly return using Tax Summary data</li>
              <li>Input Tax Credit is calculated from active purchase records in the selected date range.</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
};
export default GSTReports;