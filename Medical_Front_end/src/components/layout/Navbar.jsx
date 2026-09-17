import React, { useState, useRef, useEffect } from 'react';
import { Bell, User, LogOut, Settings, Menu } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';

// Page title derived from current route
const routeTitles = {
  '/': 'Dashboard',
  '/sales/new': 'New Sale (POS)',
  '/sales': 'Sales Invoices',
  '/sales/returns': 'Sales Returns',
  '/documents': 'Quotations & Orders',
  '/purchases/new': 'New Purchase',
  '/purchases': 'Purchases List',
  '/suppliers': 'Suppliers',
  '/inventory/products': 'Products & Inventory',
  '/inventory/movements': 'Stock Movement',
  '/customers': 'Customers',
  '/financials/payments': 'Payments',
  '/financials/expenses': 'Expenses',
  '/compliance/gst': 'E-Way & E-Invoice',
  '/reports': 'Reports Center',
  '/system/staff': 'Staff & Roles',
  '/settings/business': 'Business Setup',
  '/profile': 'My Profile',
};

const Navbar = ({ onToggleSidebar }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const pageTitle = routeTitles[location.pathname] || 'Medicare ERP';

  const handleLogout = async () => {
    setDropdownOpen(false);
    await logout();
    navigate('/login');
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <header className="bg-white border-b border-gray-200 h-14 lg:h-16 flex items-center justify-between px-3 sm:px-6 shrink-0 z-20 shadow-sm">
      {/* Left — Hamburger (mobile only) + page title */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Hamburger — visible only on mobile/tablet */}
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          aria-label="Open sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h2 className="text-sm font-bold text-gray-800 truncate">{pageTitle}</h2>
          <p className="text-[10px] text-gray-400 hidden sm:block">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })}
          </p>
        </div>
      </div>

      {/* Right — Notifications + User Menu */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Bell */}
        <button className="p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700 rounded-lg transition-colors">
          <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {/* User dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(open => !open)}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xs uppercase shrink-0">
              {user?.name?.charAt(0) || <User className="w-4 h-4" />}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-gray-800 leading-tight truncate max-w-[90px]">
                {user?.name || 'User'}
              </p>
              <p className="text-[10px] text-gray-400 capitalize">{user?.role || 'Staff'}</p>
            </div>
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-100 z-50 overflow-hidden">
              {/* User info header */}
              <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
                <p className="text-xs font-bold text-gray-900 truncate">{user?.name}</p>
                <p className="text-[10px] text-gray-500 truncate mt-0.5">{user?.email}</p>
                <span className="inline-block mt-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-[10px] font-bold rounded capitalize">
                  {user?.role}
                </span>
              </div>

              <Link
                to="/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <Settings className="w-4 h-4 text-gray-400" />
                Profile & Settings
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2.5 w-full px-4 py-2.5 text-xs text-red-600 hover:bg-red-50 transition-colors border-t border-gray-100"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
