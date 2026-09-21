import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home, ShoppingCart, FileText, RotateCcw, FileSpreadsheet,
  Truck, PlusCircle, Package, Activity, Users,
  CreditCard, DollarSign, Receipt, BarChart2, Shield, Settings,
  ChevronLeft, ChevronRight, X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import axios from '../../utils/axios';

const baseSections = [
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

/**
 * Sidebar — supports:
 * - Desktop: collapsible (icon-only ↔ full width) via toggle button
 * - Mobile: full drawer that slides in from left, with overlay backdrop
 */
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
      {/* ── Mobile backdrop ─────────────────────────────────── */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* ── Sidebar panel ───────────────────────────────────── */}
      <aside
        className={[
          // Base styles
          'fixed lg:relative z-40 lg:z-auto flex flex-col h-full bg-gray-950 text-gray-300 border-r border-gray-800 select-none transition-all duration-300 ease-in-out overflow-hidden',
          // Mobile: slide in/out
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          // Desktop: collapsed = w-16, expanded = w-64
          collapsed ? 'w-16' : 'w-64',
        ].join(' ')}
      >
        {/* ── Logo / Brand ─────────────────────────────────── */}
        <div className="flex items-center h-16 px-3 border-b border-gray-800 shrink-0 overflow-hidden">
          {/* App icon — always visible */}
          <div
            className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-base shrink-0 cursor-pointer"
            onClick={() => navigate('/')}
            title={brandName}
          >
            {brandName.charAt(0) || 'M'}
          </div>

          {/* Brand text — hidden when collapsed */}
          {!collapsed && (
            <div className="ml-2 overflow-hidden">
              <h1 className="text-sm font-bold text-white tracking-wide whitespace-nowrap">{brandName}</h1>
              <p className="text-[10px] text-gray-400 font-medium whitespace-nowrap">Production Enterprise</p>
            </div>
          )}

          {/* Close on mobile */}
          <button
            onClick={onClose}
            className={`ml-auto text-gray-400 hover:text-white lg:hidden ${collapsed ? 'hidden' : ''}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Nav items ─────────────────────────────────────── */}
        <nav className="flex-1 py-3 space-y-4 overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-gray-800">
          {sections.map((section, idx) => (
            <div key={idx}>
              {/* Section title — hidden when collapsed */}
              {!collapsed && (
                <p className="px-4 text-[10px] font-bold text-gray-500 tracking-wider mb-1 uppercase">
                  {section.title}
                </p>
              )}
              {collapsed && (
                <div className="border-t border-gray-800 my-1 mx-2" />
              )}

              <div className="space-y-0.5 px-2">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.name}
                      to={item.path}
                      end={item.path === '/'}
                      title={collapsed ? item.name : undefined}
                      onClick={() => { if (window.innerWidth < 1024) onClose(); }}
                      className={({ isActive }) =>
                        `flex items-center rounded-lg transition-all duration-150 text-xs font-medium group
                        ${collapsed ? 'justify-center px-0 py-2.5' : 'space-x-2.5 px-3 py-2'}
                        ${isActive
                          ? 'bg-blue-600 text-white shadow-sm font-semibold'
                          : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.name}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ── Desktop Collapse Toggle ───────────────────────── */}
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