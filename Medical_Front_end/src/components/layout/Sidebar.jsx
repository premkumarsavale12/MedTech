import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home, ShoppingCart, FileText, RotateCcw, FileSpreadsheet,
  Truck, PlusCircle, Users, Package, Activity,
  CreditCard, DollarSign, Receipt, BarChart2, Shield, Settings
} from 'lucide-react';

const sections = [
  {
    title: 'OVERVIEW',
    items: [
      { name: 'Dashboard', icon: Home, path: '/' }
    ]
  },
  {
    title: 'SALES & BILLING',
    items: [
      { name: 'New Sale (POS)', icon: ShoppingCart, path: '/sales/new' },
      { name: 'Sales Invoices', icon: FileText, path: '/sales' },
      { name: 'Sales Returns', icon: RotateCcw, path: '/sales/returns' },
      { name: 'Quotations & Orders', icon: FileSpreadsheet, path: '/documents' }
    ]
  },
  {
    title: 'PURCHASES',
    items: [
      { name: 'New Purchase', icon: PlusCircle, path: '/purchases/new' },
      { name: 'Purchases List', icon: Truck, path: '/purchases' },
      { name: 'Suppliers', icon: Users, path: '/suppliers' }
    ]
  },
  {
    title: 'INVENTORY',
    items: [
      { name: 'Products', icon: Package, path: '/inventory/products' },
      { name: 'Stock Movement', icon: Activity, path: '/inventory/movements' }
    ]
  },
  {
    title: 'FINANCIALS',
    items: [
      { name: 'Customers', icon: Users, path: '/customers' },
      { name: 'Payments (In/Out)', icon: CreditCard, path: '/financials/payments' },
      { name: 'Expenses', icon: DollarSign, path: '/financials/expenses' }
    ]
  },
  {
    title: 'COMPLIANCE & REPORTS',
    items: [
      { name: 'E-Way & E-Invoice', icon: Receipt, path: '/compliance/gst' },
      { name: 'Reports Center', icon: BarChart2, path: '/reports' }
    ]
  },
  {
    title: 'SYSTEM',
    items: [
      { name: 'Staff & Roles', icon: Shield, path: '/system/staff' },
      { name: 'Business Setup', icon: Settings, path: '/settings/business' }
    ]
  }
];

const Sidebar = () => {
  return (
    <aside className="w-64 bg-gray-950 text-gray-300 h-full flex flex-col border-r border-gray-800 select-none">
      <div className="p-4 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-base">
            M
          </div>
          <div>
            <h1 className="text-sm font-bold text-white tracking-wide">MEDICARE ERP</h1>
            <p className="text-[10px] text-gray-400 font-medium">Production Enterprise</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-3 space-y-4 overflow-y-auto text-xs scrollbar-thin scrollbar-thumb-gray-800">
        {sections.map((section, idx) => (
          <div key={idx}>
            <p className="px-3 text-[10px] font-bold text-gray-400 tracking-wider mb-1">
              {section.title}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.name}
                    to={item.path}
                    end={item.path === '/'}
                    className={({ isActive }) =>
                      `flex items-center space-x-2.5 px-3 py-2 rounded-lg transition-all text-xs font-medium ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-sm font-semibold'
                          : 'text-gray-300 hover:bg-gray-900 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.name}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;
