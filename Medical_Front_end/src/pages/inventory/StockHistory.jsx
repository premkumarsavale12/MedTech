import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from '../../utils/axios';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';

const StockHistory = () => {
  const { id } = useParams();
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        setLoading(true);
        const res = await axios.get('/inventory/history', {
          params: { productId: id, page, limit: 15 }
        });
        setMovements(res.data.movements);
        setTotalPages(res.data.totalPages);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [id, page]);

  const columns = [
    {
      header: 'Medicine Name',
      cell: (row) => {
        const product = row.productId;
        if (!product) return '-';
        return (
          <div className="flex flex-col">
            <span className="font-medium text-gray-800">{product.name || '-'}</span>
            {product.sku && <span className="text-xs text-gray-500">SKU: {product.sku}</span>}
          </div>
        );
      }
    },
    { header: 'Date', cell: (row) => new Date(row.createdAt).toLocaleString() },
    {
      header: 'Type', cell: (row) => {
        let color = 'text-gray-600';
        if (row.type === 'IN' || row.type === 'OPENING' || row.type === 'ADJUSTMENT_ADD') color = 'text-green-600';
        if (row.type === 'OUT' || row.type === 'SALE' || row.type === 'ADJUSTMENT_SUBTRACT') color = 'text-red-600';
        return <span className={`font-semibold ${color}`}>{row.type}</span>;
      }
    },
    { header: 'Quantity', cell: (row) => row.quantity },
    { header: 'Before', cell: (row) => row.previousStock },
    { header: 'After', cell: (row) => row.newStock },
    { header: 'Notes', cell: (row) => row.notes || '-' },
    { header: 'User', cell: (row) => row.performedBy?.name || '-' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-800">Stock Movement History</h1>
        <Link to="/inventory/products" className="text-sm text-blue-600 hover:text-blue-800">
          Back to Products
        </Link>
      </div>

      <div className="bg-white shadow-sm border border-gray-100 rounded-lg">
        {loading ? (
          <div className="p-10 text-center text-gray-500">Loading history...</div>
        ) : (
          <Table columns={columns} data={movements} />
        )}
      </div>

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}
    </div>
  );
};
export default StockHistory;