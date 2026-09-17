import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import SearchFilter from '../../components/ui/SearchFilter';
import { PlusCircle, Eye } from 'lucide-react';

const STATUS_COLORS = {
  paid: 'bg-green-100 text-green-700',
  partial: 'bg-yellow-100 text-yellow-700',
  credit: 'bg-red-100 text-red-700',
  cancelled: 'bg-gray-100 text-gray-500'
};

const PurchaseList = () => {
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await api.get('/purchases', { params: { page, limit: 15, search, status: statusFilter } });
        setPurchases(res.data.purchases || []);
        setTotalPages(res.data.totalPages || 1);
      } catch { } finally { setLoading(false); }
    }, 350);
    return () => clearTimeout(timer);
  }, [search, statusFilter, page]);

  const columns = [
    { header: 'Purchase #', cell: r => <span className="font-mono font-semibold text-blue-600">{r.purchaseNumber}</span> },
    { header: 'Date', cell: r => new Date(r.purchaseDate).toLocaleDateString('en-IN') },
    { header: 'Supplier / Vendor', cell: r => (
      <div>
        <p className="font-semibold text-gray-900">{r.supplierName}</p>
        <p className="text-[11px] text-gray-400">Inv: {r.supplierInvoiceNumber || 'N/A'}</p>
      </div>
    )},
    { header: 'Grand Total', cell: r => <span className="font-bold">₹{r.grandTotal?.toFixed(2)}</span> },
    { header: 'Paid', cell: r => <span className="text-green-600 font-medium">₹{r.amountPaid?.toFixed(2)}</span> },
    { header: 'Due / Payable', cell: r => <span className={r.amountDue > 0 ? 'text-rose-600 font-bold' : ''}>₹{r.amountDue?.toFixed(2)}</span> },
    { header: 'Status', cell: r => (
      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${STATUS_COLORS[r.paymentStatus] || 'bg-gray-100 text-gray-600'}`}>
        {r.paymentStatus}
      </span>
    )}
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Purchase Invoices</h1>
          <p className="text-xs text-gray-500 mt-0.5">Inward stock invoices from vendors and suppliers</p>
        </div>
        <Link
          to="/purchases/new"
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <PlusCircle className="w-3.5 h-3.5" /> Record Purchase
        </Link>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <SearchFilter value={search} onChange={setSearch} placeholder="Search purchase #, supplier, or bill #..." />
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:ring-1 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="credit">Credit</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading purchases...</div>
      ) : (
        <Table columns={columns} data={purchases} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}
    </div>
  );
};

export default PurchaseList;
