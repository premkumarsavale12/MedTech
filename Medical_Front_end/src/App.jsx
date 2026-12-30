import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';

// Core Pages
import Dashboard from './pages/Dashboard';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import Profile from './pages/Profile';
import BusinessSetup from './pages/business/BusinessSetup';
import NotFound from './pages/NotFound';
import SmartAssistant from './pages/assistant/SmartAssistant';

// Inventory Pages
const ProductList = lazy(() => import('./pages/inventory/ProductList'));
const ProductForm = lazy(() => import('./pages/inventory/ProductForm'));
const StockHistory = lazy(() => import('./pages/inventory/StockHistory'));
const Godowns = lazy(() => import('./pages/inventory/Godowns'));
const CatalogMasters = lazy(() => import('./pages/inventory/CatalogMasters'));

// Sales Pages
const POS = lazy(() => import('./pages/sales/POS'));
const SalesHistory = lazy(() => import('./pages/sales/SalesHistory'));
const InvoiceView = lazy(() => import('./pages/sales/InvoiceView'));
const SalesReturnList = lazy(() => import('./pages/sales/SalesReturnList'));
const CustomersList = lazy(() => import('./pages/sales/CustomersList'));

// Purchase Pages
const PurchaseList = lazy(() => import('./pages/purchases/PurchaseList'));
const PurchaseForm = lazy(() => import('./pages/purchases/PurchaseForm'));
const PurchaseView = lazy(() => import('./pages/purchases/PurchaseView'));
const SuppliersList = lazy(() => import('./pages/purchases/SuppliersList'));
const PurchaseReturnList = lazy(() => import('./pages/purchases/PurchaseReturnList'));

// Financial Pages
const PaymentsList = lazy(() => import('./pages/financials/PaymentsList'));
const ExpenseList = lazy(() => import('./pages/financials/ExpenseList'));

// Documents (Quotations, Orders, Challans)
const QuotationList = lazy(() => import('./pages/documents/QuotationList'));

// Compliance (E-Way, E-Invoice)
const GSTCompliance = lazy(() => import('./pages/compliance/GSTCompliance'));

// System (Staff, Roles)
const StaffList = lazy(() => import('./pages/system/StaffList'));

// Reports Pages
const ReportsCenter = lazy(() => import('./pages/reports/ReportsCenter'));
const SalesReports = lazy(() => import('./pages/reports/SalesReports'));
const InventoryReports = lazy(() => import('./pages/reports/InventoryReports'));
const PaymentReports = lazy(() => import('./pages/reports/PaymentReports'));
const GSTReports = lazy(() => import('./pages/reports/GSTReports'));
const PurchaseReports = lazy(() => import('./pages/reports/PurchaseReports'));
const ExpenseReports = lazy(() => import('./pages/reports/ExpenseReports'));

// Helper to redirect authenticated users away from auth pages
const AuthRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;
  if (user) {
    const fallback = location.state?.from?.pathname
      || (user.role === 'superAdmin' ? '/settings/business' : '/');
    return <Navigate to={fallback} replace />;
  }

  return children;
};

const AppFallback = () => {
  const { user, loading } = useAuth();

  if (loading) return null;
  return <Navigate to={user ? '/' : '/login'} replace />;
};

function AppRoutes() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading...</div>}>
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<AuthRoute><Login /></AuthRoute>} />
      <Route path="/register" element={<AuthRoute><Register /></AuthRoute>} />
      <Route path="/forgot-password" element={<AuthRoute><ForgotPassword /></AuthRoute>} />
      <Route path="/reset-password/:resettoken" element={<AuthRoute><ResetPassword /></AuthRoute>} />
      <Route path="/public/sales/:id" element={<InvoiceView publicView />} />
      <Route path="/unauthorized" element={<NotFound />} />

      {/* Protected Enterprise Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          {/* Overview */}
          <Route path="/" element={<Dashboard />} />
          <Route path="/assistant" element={<SmartAssistant />} />
          <Route path="/profile" element={<Profile />} />

          <Route element={<ProtectedRoute allowedRoles={['admin', 'superAdmin']} />}>
            <Route path="/settings/business" element={<BusinessSetup />} />
          </Route>

          {/* Sales & Billing */}
          <Route path="/sales/new" element={<POS />} />
          <Route path="/sales" element={<SalesHistory />} />
          <Route path="/sales/:id/edit" element={<POS />} />
          <Route path="/sales/:id" element={<InvoiceView />} />
          <Route path="/sales/returns" element={<SalesReturnList />} />
          <Route path="/customers" element={<CustomersList />} />
          <Route path="/documents" element={<QuotationList />} />

          {/* Purchases & Suppliers */}
          <Route path="/purchases/new" element={<PurchaseForm />} />
          <Route path="/purchases" element={<PurchaseList />} />
          <Route path="/purchases/returns" element={<PurchaseReturnList />} />
          <Route path="/purchases/:id/edit" element={<PurchaseForm />} />
          <Route path="/purchases/:id" element={<PurchaseView />} />
          <Route path="/suppliers" element={<SuppliersList />} />

          {/* Inventory */}
          <Route path="/inventory/products" element={<ProductList />} />
          <Route path="/inventory/products/new" element={<ProductForm />} />
          <Route path="/inventory/products/:id" element={<ProductForm />} />
          <Route path="/inventory/movements" element={<StockHistory />} />
          <Route path="/inventory/movements/:id" element={<StockHistory />} />
          <Route path="/inventory/godowns" element={<Godowns />} />
          <Route path="/inventory/masters" element={<CatalogMasters />} />

          {/* Financials */}
          <Route path="/financials/payments" element={<PaymentsList />} />
          <Route path="/financials/expenses" element={<ExpenseList />} />

          {/* Compliance & GST */}
          <Route path="/compliance/gst" element={<GSTCompliance />} />

          {/* System & Roles */}
          <Route path="/system/staff" element={<StaffList />} />

          {/* Reports */}
          <Route path="/reports" element={<ReportsCenter />} />
          <Route path="/reports/sales" element={<SalesReports />} />
          <Route path="/reports/inventory" element={<InventoryReports />} />
          <Route path="/reports/payments" element={<PaymentReports />} />
          <Route path="/reports/gst" element={<GSTReports />} />
          <Route path="/reports/purchase" element={<PurchaseReports />} />
          <Route path="/reports/expense" element={<ExpenseReports />} />

          {/* Catch-all route for unknown frontend paths */}
          <Route path="*" element={<AppFallback />} />
        </Route>
      </Route>

      {/* Catch-all outside protected area */}
      <Route path="*" element={<AppFallback />} />
    </Routes>
    </Suspense>
  );
}

function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
export default App;