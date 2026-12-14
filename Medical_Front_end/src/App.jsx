import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';

// Core Pages
import Dashboard from './pages/Dashboard';
import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import Profile from './pages/Profile';
import BusinessSetup from './pages/business/BusinessSetup';
import NotFound from './pages/NotFound';
import SmartAssistant from './pages/assistant/SmartAssistant';

// Inventory Pages
import ProductList from './pages/inventory/ProductList';
import ProductForm from './pages/inventory/ProductForm';
import StockHistory from './pages/inventory/StockHistory';
import Godowns from './pages/inventory/Godowns';

// Sales Pages
import POS from './pages/sales/POS';
import SalesHistory from './pages/sales/SalesHistory';
import InvoiceView from './pages/sales/InvoiceView';
import SalesReturnList from './pages/sales/SalesReturnList';

// Purchase Pages
import PurchaseList from './pages/purchases/PurchaseList';
import PurchaseForm from './pages/purchases/PurchaseForm';
import PurchaseView from './pages/purchases/PurchaseView';
import SuppliersList from './pages/purchases/SuppliersList';
import PurchaseReturnList from './pages/purchases/PurchaseReturnList';

// Financial Pages
import PaymentsList from './pages/financials/PaymentsList';
import ExpenseList from './pages/financials/ExpenseList';

// Documents (Quotations, Orders, Challans)
import QuotationList from './pages/documents/QuotationList';

// Compliance (E-Way, E-Invoice)
import GSTCompliance from './pages/compliance/GSTCompliance';

// System (Staff, Roles)
import StaffList from './pages/system/StaffList';

// Reports Pages
import ReportsCenter from './pages/reports/ReportsCenter';
import SalesReports from './pages/reports/SalesReports';
import InventoryReports from './pages/reports/InventoryReports';
import PaymentReports from './pages/reports/PaymentReports';
import GSTReports from './pages/reports/GSTReports';
import PurchaseReports from './pages/reports/PurchaseReports';
import ExpenseReports from './pages/reports/ExpenseReports';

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
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<AuthRoute><Login /></AuthRoute>} />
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
          <Route path="/documents" element={<QuotationList />} />

          {/* Purchases & Suppliers */}
          <Route path="/purchases/new" element={<PurchaseForm />} />
          <Route path="/purchases" element={<PurchaseList />} />
          <Route path="/purchases/returns" element={<PurchaseReturnList />} />
          <Route path="/purchases/:id" element={<PurchaseView />} />
          <Route path="/suppliers" element={<SuppliersList />} />

          {/* Inventory */}
          <Route path="/inventory/products" element={<ProductList />} />
          <Route path="/inventory/products/new" element={<ProductForm />} />
          <Route path="/inventory/products/:id" element={<ProductForm />} />
          <Route path="/inventory/movements" element={<StockHistory />} />
          <Route path="/inventory/movements/:id" element={<StockHistory />} />
          <Route path="/inventory/godowns" element={<Godowns />} />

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