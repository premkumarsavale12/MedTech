import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home, ShoppingCart, FileText, RotateCcw, FileSpreadsheet, Truck, PlusCircle, Package, Activity, Users, CreditCard, DollarSign, Receipt, BarChart2, Shield, Settings, ChevronLeft, ChevronRight, X, Bot, Tags, UserCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import axios from '../../utils/axios';

const baseSections = [
  {
    title: 'OVERVIEW',
    items: [
      { name: 'Dashboard', icon: Home, path: '/' },
      { name: 'Smart AI Assistant', icon: Bot, path: '/assistant' }
    ]
  },
  {
    title: 'SALES & BILLING',
    items: [
      { name: 'New Sale (POS)', icon: ShoppingCart, path: '/sales/new' },
      { name: 'Sales Invoices', icon: FileText, path: '/sales' },
      { name: 'Sales Returns', icon: RotateCcw, path: '/sales/returns' },
      { name: 'Customers', icon: UserCheck, path: '/customers' },
      { name: 'Quotations & Orders', icon: FileSpreadsheet, path: '/documents' }
    ]
  },
  {
    title: 'PURCHASES',
    items: [
      { name: 'New Purchase', icon: PlusCircle, path: '/purchases/new' },
      { name: 'Purchases List', icon: Truck, path: '/purchases' },
      { name: 'Purchase Returns', icon: RotateCcw, path: '/purchases/returns' },
      { name: 'Suppliers', icon: Users, path: '/suppliers' }
    ]
  },
  {
    title: 'INVENTORY',
    items: [
      { name: 'Products', icon: Package, path: '/inventory/products' },
      { name: 'Stock Movement', icon: Activity, path: '/inventory/movements' },
      { name: 'Godowns & Transfers', icon: Package, path: '/inventory/godowns' },
      { name: 'Categories, Brands & Units', icon: Tags, path: '/inventory/masters' }
    ]
  },
  {
    title: 'FINANCIALS',
    items: [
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

const Sidebar = ({ isOpen, onClose, collapsed, onToggleCollapse }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [brandName, setBrandName] = useState('MEDICARE ERP');

  useEffect(() => {
    const loadBusinessName = async () => {
      if (!user) return;

      try {
        const res = await axios.get('/business');
        const nextName = res?.data?.business?.medicalName || res?.data?.business?.businessName || 'MEDICARE ERP';
        setBrandName(nextName.toUpperCase());
      } catch (error) {
        setBrandName('MEDICARE ERP');
      }
    };

    loadBusinessName();
  }, [user]);

  const isAdmin = ['admin', 'superAdmin'].includes(user?.role);
  const sections = baseSections.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.path !== '/settings/business' || isAdmin)
  }));

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={[
          // Base styles
          'fixed inset-y-0 left-0 lg:relative z-40 lg:z-auto flex flex-col h-full bg-gray-950 text-gray-300 border-r border-gray-800 select-none transition-all duration-300 ease-in-out overflow-hidden print:hidden',
          // Mobile: slide in/out
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          // Desktop: collapsed = w-16, expanded = w-64; Mobile drawer is always w-64
          collapsed ? 'w-64 lg:w-16' : 'w-64',
        ].join(' ')}
      >
        <div className="flex items-center h-14 lg:h-16 px-3 border-b border-gray-800 shrink-0 overflow-hidden gap-2">
          {/* App icon — always visible */}
          <div
            className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-base shrink-0 cursor-pointer"
            onClick={() => navigate('/')}
            title={brandName}
          >
            {brandName.charAt(0) || 'M'}
          </div>

          <div className={`min-w-0 flex-1 overflow-hidden ${collapsed ? 'lg:hidden' : ''}`}>
            <h1 className="text-sm font-bold text-white tracking-wide truncate">{brandName}</h1>
            <p className="text-[10px] text-gray-400 font-medium truncate">Production Enterprise</p>
          </div>

          <button
            onClick={onClose}
            className="ml-auto p-1 text-gray-400 hover:text-white lg:hidden shrink-0"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 py-3 space-y-4 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-gray-800">
          {sections.map((section, idx) => (
            <div key={idx}>
              <div className={collapsed ? 'lg:hidden' : ''}>
                <p className="px-4 text-[10px] font-bold text-gray-500 tracking-wider mb-1 uppercase">
                  {section.title}
                </p>
              </div>
              {collapsed && (
                <div className="hidden lg:block border-t border-gray-800 my-1 mx-2" />
              )}

              <div className="space-y-0.5 px-2">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.name}
                      to={item.path}
                      end={['/', '/sales', '/purchases'].includes(item.path)}
                      title={collapsed ? item.name : undefined}
                      onClick={() => { if (window.innerWidth < 1024) onClose(); }}
                      className={({ isActive }) =>
                        `flex items-center rounded-lg transition-all duration-150 text-xs font-medium group
                        ${collapsed ? 'space-x-2.5 px-3 py-2 lg:space-x-0 lg:justify-center lg:px-0 lg:py-2.5' : 'space-x-2.5 px-3 py-2'}
                        ${isActive
                          ? 'bg-blue-600 text-white shadow-sm font-semibold'
                          : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.name}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="hidden lg:flex items-center justify-end px-3 py-3 border-t border-gray-800 shrink-0">
          <button
            onClick={onToggleCollapse}
            className="flex items-center gap-2 px-2 py-1.5 text-xs text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-all"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed
              ? <ChevronRight className="w-4 h-4" />
              : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span className="text-[11px]">Collapse</span>
                </>
              )
            }
          </button>
        </div>
      </aside>
    </>
  );
};
export default Sidebar;