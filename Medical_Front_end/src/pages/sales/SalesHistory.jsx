import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import SearchFilter from '../../components/ui/SearchFilter';
import { Eye, Plus, Pencil, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_COLORS = {
  paid: 'bg-green-100 text-green-700',
  partial: 'bg-yellow-100 text-yellow-700',
  credit: 'bg-red-100 text-red-700',
  cancelled: 'bg-gray-100 text-gray-500',
  returned: 'bg-violet-100 text-violet-700'
};

const SalesHistory = () => {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await api.get('/sales', { params: { page, limit: 15, search, status: statusFilter } });
        setSales(res.data.sales);
        setTotalPages(res.data.totalPages);
      } catch { } finally { setLoading(false); }
    }, 400);
    return () => clearTimeout(timer);
  }, [search, statusFilter, page]);

  const cancelSale = async (sale) => {
    const reason = window.prompt('Enter cancellation reason:');
    if (reason === null) return;
    try {
      const res = await api.put(`/sales/${sale._id}/cancel`, { cancelReason: reason });
      toast.success(res.message);
      setSales(current => current.map(item => item._id === sale._id ? res.data.sale : item));
    } catch { }
  };

  const columns = [
    { header: 'Invoice #', cell: r => <span className="font-mono font-semibold text-blue-600">{r.invoiceNumber}</span> },
    { header: 'Date', cell: r => new Date(r.invoiceDate).toLocaleDateString('en-IN') },
    { header: 'Customer', cell: r => <div><p className="font-medium">{r.customerName}</p></div> },
    { header: 'Amount', cell: r => <span className="font-bold">₹{r.grandTotal?.toFixed(2)}</span> },
    { header: 'Paid', cell: r => <span className="text-green-600">₹{r.amountPaid?.toFixed(2)}</span> },
    { header: 'Due', cell: r => <span className={r.amountDue > 0 ? 'text-red-600 font-semibold' : ''}>₹{r.amountDue?.toFixed(2)}</span> },
    { header: 'Status', cell: r => (
      <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${STATUS_COLORS[r.paymentStatus] || 'bg-gray-100 text-gray-600'}`}>
        {r.paymentStatus}
      </span>
    )},
    { header: 'Actions', cell: r => (
      <div className="flex items-center gap-3">
        <Link to={`/sales/${r._id}`} className="text-blue-600 hover:text-blue-800" title="View invoice">
          <Eye className="w-4 h-4" />
        </Link>
        {r.status === 'active' && <>
          <Link to={`/sales/${r._id}/edit`} className="text-amber-600 hover:text-amber-800" title="Edit invoice">
            <Pencil className="w-4 h-4" />
          </Link>
          <button onClick={() => cancelSale(r)} className="text-red-500 hover:text-red-700" title="Cancel invoice">
            <Trash2 className="w-4 h-4" />
          </button>
        </>}
      </div>
    )}
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <h1 className="text-2xl font-bold text-gray-800">Sales History</h1>
        <Link to="/sales/new" className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm">
          <Plus className="w-4 h-4 mr-2" /> New Sale
        </Link>
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 flex flex-col sm:flex-row gap-4">
        <div className="w-full sm:w-1/3">
          <SearchFilter value={search} onChange={setSearch} placeholder="Search invoice # or customer..." />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white focus:ring-blue-500 focus:border-blue-500">
          <option value="">All Statuses</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="credit">Credit</option>
          <option value="cancelled">Cancelled</option>
          <option value="returned">Returned</option>
        </select>
      </div>

      {loading ? <div className="py-10 text-center text-gray-400">Loading...</div> : (
        <Table columns={columns} data={sales} />
      )}
      {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
    </div>
  );
};
export default SalesHistory;