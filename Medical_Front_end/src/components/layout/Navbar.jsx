import React, { useState, useRef, useEffect } from 'react';
import { Bell, User, LogOut, Settings, Menu, CheckCheck, ChevronRight } from 'lucide-react';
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
  '/financials/payments': 'Payments',
  '/financials/expenses': 'Expenses',
  '/compliance/gst': 'E-Way & E-Invoice',
  '/reports': 'Reports Center',
  '/system/staff': 'Staff & Roles',
  '/settings/business': 'Business Setup',
  '/profile': 'My Profile',
};

const STORAGE_KEY = 'medical_notifications_read_ids';

const initialNotifications = [
  {
    id: 1,
    title: 'Low stock alert',
    message: 'Paracetamol 500mg is below reorder level.',
    time: '2 min ago',
    unread: true,
    tone: 'warning',
  },
  {
    id: 2,
    title: 'Payment received',
    message: 'Invoice INV-1024 was settled successfully.',
    time: '26 min ago',
    unread: true,
    tone: 'success',
  },
  {
    id: 3,
    title: 'Supplier update',
    message: 'Two pending purchase orders need approval.',
    time: '1 hour ago',
    unread: false,
    tone: 'info',
  },
];

const getReadNotificationIds = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

const saveReadNotificationIds = (ids) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
};

const Navbar = ({ onToggleSidebar }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState(() => {
    const readIds = getReadNotificationIds();
    return initialNotifications.filter((item) => !readIds.includes(item.id));
  });
  const dropdownRef = useRef(null);
  const notificationsRef = useRef(null);

  const pageTitle = routeTitles[location.pathname] || 'Medicare ERP';
  const unreadCount = notifications.filter((item) => item.unread).length;

  const handleLogout = async () => {
    setDropdownOpen(false);
    await logout();
    navigate('/login');
  };

  const markAllAsRead = () => {
    const currentIds = notifications.map((item) => item.id);
    if (currentIds.length === 0) return;

    const mergedReadIds = [...new Set([...getReadNotificationIds(), ...currentIds])];
    saveReadNotificationIds(mergedReadIds);
    setNotifications([]);
  };

  const handleNotificationClick = (id) => {
    setNotifications((prev) => {
      const nextNotifications = prev.filter((item) => item.id !== id);
      const mergedReadIds = [...new Set([...getReadNotificationIds(), id])];
      saveReadNotificationIds(mergedReadIds);
      return nextNotifications;
    });
  };

  const addNotification = (newItem) => {
    setNotifications((prev) => {
      const isAlreadyRead = getReadNotificationIds().includes(newItem.id);
      const alreadyExists = prev.some((item) => item.id === newItem.id);

      if (isAlreadyRead || alreadyExists) {
        return prev;
      }

      return [{ ...newItem, unread: true }, ...prev];
    });
  };

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      addNotification({
        id: 99,
        title: 'New stock update',
        message: 'Inventory sync completed successfully.',
        time: 'Just now',
        unread: true,
        tone: 'info',
      });
    }, 6000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <header className="bg-white border-b border-gray-200 h-14 lg:h-16 flex items-center justify-between px-3 sm:px-6 shrink-0 z-20 shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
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

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="relative" ref={notificationsRef}>
          <button
            onClick={() => setNotificationsOpen((open) => !open)}
            className="relative p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700 rounded-lg transition-colors focus:outline-none"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-gray-50">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">Notifications</h3>
                  <p className="text-[10px] text-gray-500">{unreadCount} unread</p>
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-700"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500">
                    No new notifications.
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <button
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification.id)}
                      className={`flex w-full items-start gap-3 border-b border-gray-100 px-4 py-3 text-left transition-colors ${
                        notification.unread ? 'bg-blue-50/60 hover:bg-blue-50' : 'bg-white hover:bg-gray-50'
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold ${
                          notification.tone === 'warning'
                            ? 'bg-amber-100 text-amber-700'
                            : notification.tone === 'success'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {notification.title.charAt(0)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-gray-900">{notification.title}</p>
                          {notification.unread && (
                            <span className="h-2 w-2 rounded-full bg-blue-500" />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-gray-600">{notification.message}</p>
                        <p className="mt-1 text-[10px] text-gray-400">{notification.time}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-4 py-2.5">
                <span className="text-[10px] font-medium text-gray-500">Today</span>
                <button className="inline-flex items-center gap-1 text-[10px] font-semibold text-gray-700 hover:text-gray-900">
                  View all
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((open) => !open)}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-100 transition-colors focus:outline-none"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xs uppercase shrink-0">
              {user?.name?.charAt(0) || <User className="w-4 h-4" />}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-gray-800 leading-tight truncate max-w-22.5">
                {user?.name || 'User'}
              </p>
              <p className="text-[10px] text-gray-400 capitalize">{user?.role || 'Staff'}</p>
            </div>
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-100 z-50 overflow-hidden">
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
