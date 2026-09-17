import React from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, Package, CreditCard, Receipt, BarChart2, FileText } from 'lucide-react';

const categories = [
  {
    title: 'Sales Reports',
    description: 'Daily sales, monthly trends, sales by product, customer & profit analysis',
    icon: TrendingUp,
    color: 'blue',
    path: '/reports/sales',
    reports: ['Daily Sales', 'Monthly Sales', 'Sales by Product', 'Sales by Customer', 'Profit Report']
  },
  {
    title: 'Inventory Reports',
    description: 'Stock summary, valuation, low stock alerts, expiry and movement tracking',
    icon: Package,
    color: 'green',
    path: '/reports/inventory',
    reports: ['Stock Summary', 'Stock Valuation', 'Low Stock', 'Out of Stock', 'Expiry', 'Stock Movement']
  },
  {
    title: 'Payment Reports',
    description: 'Customer receivables, payment collection by mode: Cash, UPI, Card, Bank',
    icon: CreditCard,
    color: 'purple',
    path: '/reports/payments',
    reports: ['Customer Receivables', 'Cash Report', 'UPI Report', 'Card Report', 'Bank Report']
  },
  {
    title: 'GST Reports',
    description: 'Tax summary, CGST/SGST/IGST breakdowns, GST by rate slab for filing',
    icon: Receipt,
    color: 'orange',
    path: '/reports/gst',
    reports: ['Tax Summary', 'Sales GST', 'Input Tax Credit', 'GST by Rate Slab']
  },
  {
    title: 'Purchase Reports',
    description: 'Purchase summary, by supplier and product (ready when Purchase module is built)',
    icon: BarChart2,
    color: 'red',
    path: '/reports/purchase',
    reports: ['Purchase Summary', 'By Supplier', 'By Product', 'Purchase Returns'],
    comingSoon: true
  },
  {
    title: 'Expense Reports',
    description: 'Expense summary and breakdown by category',
    icon: FileText,
    color: 'gray',
    path: '/reports/expense',
    reports: ['Expense Summary', 'By Category'],
    comingSoon: true
  }
];

const colorMap = {
  blue: { bg: 'bg-blue-50', icon: 'bg-blue-100 text-blue-600', border: 'border-blue-100', btn: 'bg-blue-600 hover:bg-blue-700' },
  green: { bg: 'bg-green-50', icon: 'bg-green-100 text-green-600', border: 'border-green-100', btn: 'bg-green-600 hover:bg-green-700' },
  purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600', border: 'border-purple-100', btn: 'bg-purple-600 hover:bg-purple-700' },
  orange: { bg: 'bg-orange-50', icon: 'bg-orange-100 text-orange-600', border: 'border-orange-100', btn: 'bg-orange-600 hover:bg-orange-700' },
  red: { bg: 'bg-red-50', icon: 'bg-red-100 text-red-600', border: 'border-red-100', btn: 'bg-red-400 cursor-not-allowed' },
  gray: { bg: 'bg-gray-50', icon: 'bg-gray-100 text-gray-600', border: 'border-gray-100', btn: 'bg-gray-400 cursor-not-allowed' }
};

const ReportsCenter = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Reports Center</h1>
        <p className="text-gray-500 text-sm mt-1">All business reports with date filters, charts, and export support</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {categories.map((cat) => {
          const colors = colorMap[cat.color];
          const Icon = cat.icon;

          return (
            <div key={cat.title} className={`bg-white rounded-xl border ${colors.border} shadow-sm overflow-hidden`}>
              <div className={`${colors.bg} p-5`}>
                <div className="flex items-center gap-3 mb-3">
                  <div className={`w-10 h-10 rounded-lg ${colors.icon} flex items-center justify-center`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-800">{cat.title}</h3>
                    {cat.comingSoon && (
                      <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">Coming Soon</span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-gray-500">{cat.description}</p>
              </div>

              <div className="p-4">
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {cat.reports.map(r => (
                    <span key={r} className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-md">{r}</span>
                  ))}
                </div>
                {cat.comingSoon ? (
                  <button disabled className={`w-full py-2 text-white text-sm font-medium rounded-lg ${colors.btn}`}>
                    Coming Soon
                  </button>
                ) : (
                  <Link to={cat.path} className={`block w-full py-2 text-center text-white text-sm font-medium rounded-lg ${colors.btn}`}>
                    View Reports →
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ReportsCenter;
