import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Bell, User, LogOut, Settings, Menu, CheckCheck, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import api from '../../utils/axios';

const routeTitles = {
  '/': 'Dashboard',
  '/assistant': 'Smart AI Assistant',
  '/sales/new': 'New Sale (POS)',
  '/sales': 'Sales Invoices',
  '/sales/returns': 'Sales Returns',
  '/customers': 'Customers & Ledger',
  '/documents': 'Quotations & Orders',
  '/purchases/new': 'New Purchase',
  '/purchases': 'Purchases List',
  '/purchases/returns': 'Purchase Returns',
  '/suppliers': 'Suppliers',
  '/inventory/products': 'Products & Inventory',
  '/inventory/movements': 'Stock Movement',
  '/inventory/godowns': 'Godowns & Transfers',
  '/inventory/masters': 'Categories, Brands & Units',
  '/financials/payments': 'Payments',
  '/financials/expenses': 'Expenses',
  '/compliance/gst': 'E-Way & E-Invoice',
  '/reports': 'Reports Center',
  '/system/staff': 'Staff & Roles',
  '/settings/business': 'Business Setup',
  '/profile': 'My Profile',
};

const Navbar = ({ onToggleSidebar }) => {
  const { user, logout, switchBusiness } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [businesses, setBusinesses] = useState([]);
  const dropdownRef = useRef(null);
  const notificationsRef = useRef(null);

  const pageTitle = routeTitles[location.pathname] || 'Medicare ERP';

  const handleBusinessChange = async (businessId) => {
    if (!businessId) return;
    const business = await switchBusiness(businessId);
    if (business) {
      navigate('/');
    }
  };

  const loadNotifications = useCallback(async () => {
    if (user?.role === 'superAdmin' && !user.activeBusinessId) {
      setNotifications([]);
      setUnreadCount(0);
      setNotificationError('');
      return;
    }

    try {
      const response = await api.get('/notifications', { params: { limit: 20 } });
      setNotifications(response.data.notifications || []);
      setUnreadCount(response.data.unreadCount || 0);
      setNotificationError('');
    } catch {
      setNotificationError('Notifications could not be loaded.');
    }
  }, [user?.role, user?.activeBusinessId]);

  const handleLogout = async () => {
    setDropdownOpen(false);
    await logout();
    navigate('/login');
  };

  const markAllAsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch {
      setNotificationError('Notifications could not be marked as read.');
    }
  };

  const handleNotificationClick = async (notification) => {
    if (notification.isRead) return;
    try {
      await api.patch(`/notifications/${notification._id}/read`);
      setNotifications((current) => current.map((item) =>
        item._id === notification._id ? { ...item, isRead: true } : item
      ));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch {
      setNotificationError('Notification could not be marked as read.');
    }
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
    if (!user) return undefined;
    if (user.role === 'superAdmin' && !user.activeBusinessId) {
      setNotifications([]);
      setUnreadCount(0);
      setNotificationError('');
      return undefined;
    }
    void loadNotifications();
    const timer = setInterval(() => void loadNotifications(), 60 * 1000);
    return () => clearInterval(timer);
  }, [loadNotifications, user]);

  useEffect(() => {
    if (user?.role !== 'superAdmin') return;

    const loadBusinesses = async () => {
      try {
        const response = await api.get('/business/list');
        setBusinesses(response.data.businesses || []);
      } catch {
        setBusinesses([]);
      }
    };

    void loadBusinesses();
  }, [user?.role, user?.activeBusinessId]);

  return (
    <header className="bg-white border-b border-gray-200 h-14 lg:h-16 flex items-center justify-between px-3 sm:px-6 shrink-0 z-20 shadow-sm print:hidden">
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
        {user?.role === 'superAdmin' && (
          <select
            value={user.activeBusinessId || ''}
            onChange={(event) => void handleBusinessChange(event.target.value)}
            aria-label="Active business"
            className="w-32 max-w-52 rounded-lg border border-gray-300 bg-white px-2 py-2 text-xs font-medium text-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 sm:w-auto sm:px-3"
          >
            <option value="">Select business</option>
            {businesses.map((business) => (
              <option key={business._id} value={business._id}>
                {business.medicalName || business.businessName}
              </option>
            ))}
          </select>
        )}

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
            <div className="fixed inset-x-3 top-14 sm:inset-x-auto sm:absolute sm:right-0 sm:top-full mt-2 sm:w-80 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden">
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
                {notificationError && (
                  <p className="px-4 py-2 text-xs text-red-600" role="alert">{notificationError}</p>
                )}
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-gray-500">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <button
                      key={notification._id}
                      onClick={() => {
                        void handleNotificationClick(notification);
                        if (notification.link) navigate(notification.link);
                      }}
                      className={`flex w-full items-start gap-3 border-b border-gray-100 px-4 py-3 text-left transition-colors ${
                        !notification.isRead ? 'bg-blue-50/60 hover:bg-blue-50' : 'bg-white hover:bg-gray-50'
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold ${
                          notification.type === 'expiry'
                            ? 'bg-amber-100 text-amber-700'
                            : notification.type === 'supplier_payment' || notification.type === 'receivable'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {notification.title.charAt(0)}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-gray-900">{notification.title}</p>
                          {!notification.isRead && (
                            <span className="h-2 w-2 rounded-full bg-blue-500" />
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-gray-600">{notification.message}</p>
                        <p className="mt-1 text-[10px] text-gray-400">
                          {new Date(notification.createdAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-4 py-2.5">
                <span className="text-[10px] font-medium text-gray-500">Daily expiry and payment alerts</span>
                <button
                  onClick={() => void loadNotifications()}
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-gray-700 hover:text-gray-900"
                >
                  Refresh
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