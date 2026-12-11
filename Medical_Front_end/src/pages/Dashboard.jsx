import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../utils/axios';
import { TrendingUp, TrendingDown, AlertTriangle, AlertCircle, Clock, ShoppingCart, PlusCircle, CreditCard, ArrowRight } from 'lucide-react';
import {  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/dashboard/stats');
        setData(res.data);
      } catch (err) {
        console.error('Failed to load dashboard stats', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500 text-sm">
        <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mr-3"></div>
        Loading dashboard metrics...
      </div>
    );
  }

  const stats = data?.stats || {};
  const recentSales = data?.recentSales || [];
  const recentMovements = data?.recentMovements || [];
  const chartData = data?.chartData || [];
  const chartYear = data?.chartYear || new Date().getFullYear();
  const previousChartYear = data?.previousChartYear || chartYear - 1;

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Business Overview</h1>
          <p className="text-xs text-gray-500 mt-0.5">Real-time enterprise billing, inventory, and ledger metrics</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Link
            to="/sales/new"
            className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <ShoppingCart className="w-3.5 h-3.5" /> Fast POS
          </Link>
          <Link
            to="/purchases/new"
            className="flex-1 sm:flex-initial justify-center flex items-center gap-1.5 px-3.5 py-2 bg-gray-900 hover:bg-black text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Inward Purchase
          </Link>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Sales */}
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Today's Sales</span>
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900 mt-2">{formatINR(stats.todaySales)}</p>
          <p className="text-[11px] text-gray-500 mt-1">{stats.todayInvoices || 0} invoices generated today</p>
        </div>

        {/* This Month's Sales */}
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Month Sales</span>
            <span className="p-1.5 bg-green-50 text-green-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-gray-900 mt-2">{formatINR(stats.monthSales)}</p>
          <p className="text-[11px] text-gray-500 mt-1">{stats.monthInvoices || 0} total invoices</p>
        </div>

        {/* Customer Receivables */}
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Customer Receivables</span>
            <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
              <CreditCard className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-amber-600 mt-2">{formatINR(stats.totalReceivables)}</p>
          <p className="text-[11px] text-gray-500 mt-1">Pending payments to collect</p>
        </div>

        {/* Supplier Payables */}
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Supplier Payables</span>
            <span className="p-1.5 bg-rose-50 text-rose-600 rounded-lg">
              <TrendingDown className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-rose-600 mt-2">{formatINR(stats.totalPayables)}</p>
          <p className="text-[11px] text-gray-500 mt-1">Outward dues to suppliers</p>
        </div>
      </div>

      {/* Inventory & Expiry Alerts Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/inventory/products?stockStatus=out"
          className="bg-red-50/70 hover:bg-red-50 border border-red-100 p-4 rounded-xl flex items-center justify-between transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-red-100 text-red-700 rounded-lg">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-red-900">Out of Stock</p>
              <p className="text-lg font-bold text-red-700">{stats.outOfStockCount || 0} Products</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-red-400" />
        </Link>

        <Link
          to="/inventory/products?stockStatus=low"
          className="bg-amber-50/70 hover:bg-amber-50 border border-amber-100 p-4 rounded-xl flex items-center justify-between transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-amber-100 text-amber-700 rounded-lg">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-900">Low Stock Alert</p>
              <p className="text-lg font-bold text-amber-700">{stats.lowStockCount || 0} Products</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-amber-400" />
        </Link>

        <Link
          to="/reports/inventory"
          className="bg-purple-50/70 hover:bg-purple-50 border border-purple-100 p-4 rounded-xl flex items-center justify-between transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-purple-100 text-purple-700 rounded-lg">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-purple-900">Expiring in 90 Days</p>
              <p className="text-lg font-bold text-purple-700">{stats.expiringCount || 0} Batches</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-purple-400" />
        </Link>
      </div>

      {/* Chart & Profit Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recharts Sales Trend */}
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-bold text-gray-800">Monthly Sales Trend</h2>
            <span className="text-xs text-gray-400">{previousChartYear} vs {chartYear}</span>
          </div>
          <div className="h-60">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                  <Tooltip
                    formatter={(value, name) => [
                      formatINR(value),
                      name === 'sales' ? `${chartYear} Sales` : `${previousChartYear} Sales`
                    ]}
                  />
                  <Bar dataKey="previousSales" fill="#bfdbfe" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="sales" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-gray-400">
                Generate sales to see trend visualization
              </div>
            )}
          </div>
        </div>

        {/* Financial Flow Card */}
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-gray-800 mb-3">This Month P&L Snapshot</h2>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between pb-2 border-b border-gray-100">
                <span className="text-gray-500">Sales Inflow</span>
                <span className="font-semibold text-green-600">+{formatINR(stats.monthSales)}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-gray-100">
                <span className="text-gray-500">Purchase Inward</span>
                <span className="font-semibold text-red-600">-{formatINR(stats.monthPurchases)}</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-gray-100">
                <span className="text-gray-500">Operational Expenses</span>
                <span className="font-semibold text-red-600">-{formatINR(stats.monthExpenses)}</span>
              </div>
              <div className="flex justify-between pt-1 font-bold text-sm">
                <span className="text-gray-800">Net Estimated Margin</span>
                <span className={stats.grossProfit >= 0 ? 'text-blue-600' : 'text-red-600'}>
                  {formatINR(stats.grossProfit)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100">
            <Link
              to="/reports/sales"
              className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center justify-between"
            >
              <span>View Profit & Loss Report</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Sales & Stock Movements Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Invoices */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-sm font-bold text-gray-800">Recent Sales Invoices</h2>
            <Link to="/sales" className="text-xs text-blue-600 hover:underline">View All</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-xs text-left">
              <thead>
                <tr className="text-gray-400 border-b border-gray-100">
                  <th className="pb-2">Invoice #</th>
                  <th className="pb-2">Customer</th>
                  <th className="pb-2 text-right">Amount</th>
                  <th className="pb-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {recentSales.length > 0 ? (
                  recentSales.map((s) => (
                    <tr key={s._id} className="hover:bg-gray-50">
                      <td className="py-2.5 font-medium text-blue-600">
                        <Link to={`/sales/${s._id}`}>{s.invoiceNumber}</Link>
                      </td>
                      <td className="py-2.5 text-gray-700">{s.customerName}</td>
                      <td className="py-2.5 text-right font-bold text-gray-800">{formatINR(s.grandTotal)}</td>
                      <td className="py-2.5 text-right">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${s.paymentStatus === 'paid' ? 'bg-green-50 text-green-700' :
                          s.paymentStatus === 'returned' ? 'bg-violet-50 text-violet-700' :
                            'bg-amber-50 text-amber-700'
                          }`}>
                          {s.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-gray-400">No invoices yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Stock Movements */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-sm font-bold text-gray-800">Recent Stock Activity</h2>
            <Link to="/inventory/movements" className="text-xs text-blue-600 hover:underline">Ledger</Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-xs text-left">
              <thead>
                <tr className="text-gray-400 border-b border-gray-100">
                  <th className="pb-2">Product</th>
                  <th className="pb-2">Type</th>
                  <th className="pb-2 text-right">Qty</th>
                  <th className="pb-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {recentMovements.length > 0 ? (
                  recentMovements.map((m) => (
                    <tr key={m._id} className="hover:bg-gray-50">
                      <td className="py-2.5 font-medium text-gray-800">{m.productId?.name || 'Item'}</td>
                      <td className="py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${m.type === 'SALE' ? 'bg-red-50 text-red-700' :
                          m.type === 'PURCHASE' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'
                          }`}>
                          {m.type}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-medium text-gray-700">{m.quantity}</td>
                      <td className="py-2.5 text-right font-bold text-gray-900">{m.newStock}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-gray-400">No stock movements yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
export default Dashboard;