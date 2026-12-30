import React, { useEffect, useState, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import SearchFilter from '../../components/ui/SearchFilter';
import { showSuccess } from '../../utils/swal';
import { Plus, Edit, Trash2, Activity, Upload, Download, FileSpreadsheet, X, CheckCircle, AlertTriangle, SlidersHorizontal } from 'lucide-react';

const defaultApiUrl = typeof window !== 'undefined' && window.location.hostname === 'localhost'
  ? 'http://localhost:5000'
  : 'https://med-soft-backend.onrender.com';

const API_BASE_URL = (import.meta.env.VITE_API_URL || defaultApiUrl).replace(/\/$/, '');

const ProductList = () => {
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState([]);
  const [stockStatus, setStockStatus] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    axios.get('/catalog/categories')
      .then((res) => setCategories(res.data?.categories || []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const statusFromUrl = params.get('stockStatus') || '';
    setStockStatus(statusFromUrl);
    setPage(1);
  }, [location.search]);

  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const fileInputRef = useRef(null);

  const [adjustProduct, setAdjustProduct] = useState(null);
  const [adjustType, setAdjustType] = useState('ADJUSTMENT_ADD');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustNotes, setAdjustNotes] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await axios.get('/products', {
        params: { page, limit: 10, search, categoryId, stockStatus }
      });
      setProducts(res.data.products);
      setTotalPages(res.data.totalPages);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchProducts();
    }, 500);
    return () => clearTimeout(delayDebounce);
  }, [search, categoryId, stockStatus, page]);

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        const res = await axios.delete(`/products/${id}`);
        toast.success(res.message);
        fetchProducts();
      } catch (error) { }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setImportResult(null);
    }
  };

  const handleUploadImport = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Please choose a CSV or Excel file to upload');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);

    setImporting(true);
    setImportResult(null);

    try {
      const res = await axios.post('/products/import/csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setImportResult(res.data || res);
      showSuccess(
        'Products imported successfully',
        res.message || 'The Excel file was uploaded and products were imported.'
      );
      fetchProducts();
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Bulk product import failed.';
      toast.error(message);
      console.error(err);
    } finally {
      setImporting(false);
    }
  };

  const downloadTemplate = async (format = 'xlsx') => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/products/template/csv?format=${format}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to download template');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `products_template.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Error downloading template');
    }
  };

  const exportProducts = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_BASE_URL}/api/products/export/csv`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to export products');

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'products.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Error exporting products');
    }
  };

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    const qty = Number(adjustQty);
    if (!adjustProduct || !Number.isFinite(qty) || qty <= 0) {
      toast.error('Enter a valid quantity greater than 0');
      return;
    }
    setAdjusting(true);
    try {
      const res = await axios.post('/inventory/adjust', {
        productId: adjustProduct._id,
        type: adjustType,
        quantity: qty,
        notes: adjustNotes.trim() || 'Manual adjustment'
      });
      toast.success(res.message || 'Stock adjusted');
      setAdjustProduct(null);
      setAdjustQty('');
      setAdjustNotes('');
      fetchProducts();
    } catch {
      // Handled by interceptor
    } finally {
      setAdjusting(false);
    }
  };

  const columns = [
    {
      header: 'Product', cell: (row) => (
        <div>
          <p className="font-medium text-gray-900">{row.name}</p>
          <p className="text-xs text-gray-500">SKU: {row.sku} {row.barcode && `| ${row.barcode}`}</p>
          {(row.categoryId?.name || row.brandId?.name || row.unitId?.shortName) && (
            <div className="flex flex-wrap gap-1 mt-1">
              {row.categoryId?.name && (
                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium">
                  {row.categoryId.name}
                </span>
              )}
              {row.brandId?.name && (
                <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 text-[10px] font-medium">
                  {row.brandId.name}
                </span>
              )}
              {row.unitId?.shortName && (
                <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-medium">
                  {row.unitId.shortName}
                </span>
              )}
            </div>
          )}
        </div>
      )
    },
    {
      header: 'Pricing', cell: (row) => (
        <div>
          <p className="text-sm">Buy: ₹{row.purchasePrice}</p>
          <p className="text-sm">Sell: ₹{row.sellingPrice}</p>
        </div>
      )
    },
    {
      header: 'Stock', cell: (row) => {
        let colorClass = 'text-green-600 font-medium';
        if (row.currentStock <= 0) colorClass = 'text-red-600 font-bold';
        else if (row.currentStock <= row.minimumStock) colorClass = 'text-yellow-600 font-bold';

        return <span className={colorClass}>{row.currentStock}</span>;
      }
    },
    {
      header: 'Actions', cell: (row) => (
        <div className="flex space-x-2">
          <Link to={`/inventory/products/${row._id}`} className="text-blue-600 hover:text-blue-800 p-1">
            <Edit className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => {
              setAdjustProduct(row);
              setAdjustType('ADJUSTMENT_ADD');
              setAdjustQty('');
              setAdjustNotes('');
            }}
            className="text-emerald-600 hover:text-emerald-800 p-1"
            title="Adjust Stock"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <Link to={`/inventory/movements/${row._id}`} className="text-purple-600 hover:text-purple-800 p-1" title="Stock History">
            <Activity className="w-4 h-4" />
          </Link>
          <button onClick={() => handleDelete(row._id)} className="text-red-600 hover:text-red-800 p-1">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Products & Inventory</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage catalogue, pricing, barcodes, and bulk spreadsheet imports</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Download Template button */}
          <button
            onClick={() => downloadTemplate('xlsx')}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold shadow-sm transition-colors"
            title="Download Excel spreadsheet template"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> Download Excel Format
          </button>

          {/* Import CSV / Excel Modal trigger */}
          <button
            onClick={() => { setShowImportModal(true); setImportResult(null); setSelectedFile(null); }}
            className="flex items-center gap-1.5 px-3 py-2 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <Upload className="w-4 h-4 text-indigo-600" /> Import CSV / Excel
          </button>

          <button
            onClick={exportProducts}
            className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg text-xs font-semibold transition-colors"
          >
            <Download className="w-4 h-4 text-gray-500" /> Export CSV
          </button>

          <Link
            to="/inventory/products/new"
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Product
          </Link>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col sm:flex-row gap-4">
        <div className="w-full sm:w-1/3">
          <SearchFilter value={search} onChange={setSearch} placeholder="Search by Name, SKU, Barcode..." />
        </div>
        <div className="w-full sm:w-1/4">
          <select
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-white text-xs"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>{cat.name}</option>
            ))}
          </select>
        </div>
        <div className="w-full sm:w-1/4">
          <select
            value={stockStatus}
            onChange={(e) => setStockStatus(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 bg-white text-xs"
          >
            <option value="">All Stock Status</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>
        </div>
      </div>

      {loading && products.length === 0 ? (
        <div className="py-10 text-center text-xs text-gray-400">Loading products...</div>
      ) : (
        <Table columns={columns} data={products} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Quick Stock Adjustment Modal */}
      {adjustProduct && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-gray-100 bg-gray-50">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Adjust Stock</h3>
                <p className="text-xs text-gray-500">{adjustProduct.name} (Current: {adjustProduct.currentStock})</p>
              </div>
              <button type="button" onClick={() => setAdjustProduct(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleAdjustStock} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Type</label>
                  <select
                    value={adjustType}
                    onChange={(e) => setAdjustType(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="ADJUSTMENT_ADD">Add (+)</option>
                    <option value="ADJUSTMENT_SUBTRACT">Reduce (-)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-gray-600 font-medium mb-1">Notes</label>
                <input
                  type="text"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="Reason for adjustment"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustProduct(null)}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjusting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {adjusting ? 'Saving...' : 'Apply'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import CSV / Excel Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FileSpreadsheet className="w-5 h-5 text-indigo-600 shrink-0" />
                <h2 className="text-sm font-bold text-gray-900 truncate">Bulk Import Products (CSV / Excel)</h2>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="text-gray-400 hover:text-gray-600 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Template Download Prompt */}
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <p className="font-bold text-emerald-900">Need the exact spreadsheet format?</p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">
                    Download our ready-to-use template with headers and sample medicines.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => downloadTemplate('xlsx')}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg shadow-sm flex items-center gap-1 text-[11px]"
                  >
                    <Download className="w-3.5 h-3.5" /> Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadTemplate('csv')}
                    className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-semibold rounded-lg flex items-center gap-1 text-[11px]"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV (.csv)
                  </button>
                </div>
              </div>

              {/* Upload Form */}
              <form onSubmit={handleUploadImport} className="space-y-4">
                <div>
                  <label className="block text-gray-700 font-semibold mb-1">
                    Select File (.xlsx, .xls, .xlse, or .csv) *
                  </label>
                  <div className="border-2 border-dashed border-gray-200 hover:border-indigo-400 rounded-xl p-6 text-center cursor-pointer bg-gray-50/50 transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
                    <p className="font-semibold text-gray-700">
                      {selectedFile ? selectedFile.name : 'Click to browse or drag file here'}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-1">
                      Supports Excel spreadsheet (.xlsx, .xls, .xlse) and Comma-Separated Values (.csv) up to 10MB
                    </p>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      accept=".xlsx, .xls, .xlse, .xlsm, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
                      className="hidden"
                    />
                  </div>
                </div>

                <div className="border border-gray-100 rounded-xl p-3 bg-gray-50/70 text-[11px] text-gray-600">
                  <p className="font-bold text-gray-800 mb-1">Spreadsheet Column Guide:</p>
                  <div className="grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 gap-1.5">
                    <div><span className="font-semibold text-gray-900">Name*</span>: Product name</div>
                    <div><span className="font-semibold text-gray-900">SKU*</span>: Unique item code</div>
                    <div><span className="font-semibold">Category</span>: Product category</div>
                    <div><span className="font-semibold">Brand</span>: Manufacturer/Brand</div>
                    <div><span className="font-semibold">Unit</span>: strip, btl, box, tab</div>
                    <div><span className="font-semibold">Barcode</span>: EAN/UPC barcode</div>
                    <div><span className="font-semibold">HSN_Code</span>: Tax HSN code</div>
                    <div><span className="font-semibold">GST_Rate</span>: 0, 5, 12, 18, 28</div>
                    <div><span className="font-semibold">Purchase_Price*</span>: Cost ₹</div>
                    <div><span className="font-semibold">Selling_Price*</span>: Sales ₹</div>
                    <div><span className="font-semibold">MRP</span>: Max retail price</div>
                    <div><span className="font-semibold">Opening_Stock</span>: Initial qty</div>
                    <div><span className="font-semibold">Minimum_Stock</span>: Reorder alert</div>
                    <div><span className="font-semibold">Batch_Number</span>: Lot/Batch</div>
                    <div><span className="font-semibold">Expiry_Date</span>: YYYY-MM-DD</div>
                  </div>
                </div>

                {importResult && (
                  <div className="p-3.5 rounded-xl border border-gray-200 bg-white space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5 text-green-700 font-bold">
                        <CheckCircle className="w-4 h-4" />
                        {importResult.importedCount} Imported
                      </div>
                      {importResult.skippedCount > 0 && (
                        <div className="flex items-center gap-1.5 text-amber-700 font-bold">
                          <AlertTriangle className="w-4 h-4" />
                          {importResult.skippedCount} Skipped
                        </div>
                      )}
                    </div>

                    {importResult.errors && importResult.errors.length > 0 && (
                      <div className="mt-2 text-[10px] text-red-600 bg-red-50 p-2 rounded-lg max-h-28 overflow-y-auto space-y-0.5">
                        {importResult.errors.map((err, idx) => (
                          <p key={idx}>• {err}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-gray-100 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowImportModal(false)}
                    className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={importing || !selectedFile}
                    className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {importing ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Importing Products...
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" /> Upload & Import Products
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default ProductList;