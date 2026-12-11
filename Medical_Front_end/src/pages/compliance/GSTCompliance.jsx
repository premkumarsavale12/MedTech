import React, { useState, useEffect } from 'react';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import { Receipt, CheckCircle, Truck } from 'lucide-react';

const GSTCompliance = () => {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedSale, setSelectedSale] = useState(null);
  const [ewayModal, setEwayModal] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [distanceKm, setDistanceKm] = useState(100);
  const [generating, setGenerating] = useState(false);

  const fetchSales = async () => {
    try {
      setLoading(true);
      const res = await api.get('/sales', { params: { limit: 20 } });
      setSales(res.data.sales || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchSales();
  }, []);

  const handleGenerateEInvoice = async (sale) => {
    try {
      const res = await api.post('/compliance/e-invoice', { saleId: sale._id });
      toast.success('E-Invoice IRN & Signed QR generated successfully!');
      fetchSales();
    } catch { }
  };

  const handleGenerateEWayBill = async (e) => {
    e.preventDefault();
    if (!selectedSale) return;
    setGenerating(true);
    try {
      const res = await api.post('/compliance/eway-bill', {
        saleId: selectedSale._id,
        vehicleNumber,
        distanceKm
      });
      toast.success('E-Way Bill generated!');
      setEwayModal(false);
      setVehicleNumber('');
      fetchSales();
    } catch { } finally { setGenerating(false); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">GST Compliance & E-Invoicing</h1>
        <p className="text-xs text-gray-500 mt-0.5">Generate Government-compliant IRN E-Invoices and E-Way Bills</p>
      </div>

      {/* Info Notice */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-3">
        <Receipt className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs text-blue-900">
          <p className="font-bold">Indian GST Compliance Engine Active</p>
          <p className="text-blue-700 mt-0.5">
            E-Invoicing is required for B2B supplies with turnover above threshold. E-Way Bills are mandatory for goods consignments valuing over ₹50,000.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 bg-gray-50/50 flex flex-wrap justify-between items-center gap-2">
          <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider">Eligible Invoices</h2>
          <span className="text-xs text-gray-400">Showing recent 20 invoices</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-xs text-left">
            <thead>
              <tr className="text-gray-400 border-b border-gray-100 bg-gray-50/30">
                <th className="py-2.5 px-4">Invoice #</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3 text-right">Invoice Value</th>
                <th className="py-2.5 px-3 text-center">E-Invoice Status</th>
                <th className="py-2.5 px-3 text-center">E-Way Bill Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-gray-400">Loading invoices...</td></tr>
              ) : sales.length > 0 ? (
                sales.map((s) => (
                  <tr key={s._id} className="hover:bg-gray-50">
                    <td className="py-3 px-4 font-mono font-semibold text-blue-600">{s.invoiceNumber}</td>
                    <td className="py-3 px-3 text-gray-500">{new Date(s.invoiceDate).toLocaleDateString('en-IN')}</td>
                    <td className="py-3 px-3 font-medium text-gray-800">{s.customerName}</td>
                    <td className="py-3 px-3 text-right font-bold text-gray-900">₹{s.grandTotal?.toFixed(2)}</td>

                    {/* E-Invoice Status */}
                    <td className="py-3 px-3 text-center">
                      {s.irn ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full" title={`IRN: ${s.irn}`}>
                          <CheckCircle className="w-3 h-3" /> IRN Active
                        </span>
                      ) : (
                        <span className="text-[10px] text-gray-400">Not Generated</span>
                      )}
                    </td>

                    {/* E-Way Bill Status */}
                    <td className="py-3 px-3 text-center">
                      {s.ewayBillNo ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full" title={s.ewayBillNo}>
                          <Truck className="w-3 h-3" /> {s.ewayBillNo}
                        </span>
                      ) : (
                        <span className="text-[10px] text-gray-400">
                          {s.grandTotal >= 50000 ? 'Required (> ₹50k)' : 'Optional'}
                        </span>
                      )}
                    </td>

                    {/* Action buttons */}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {!s.irn && (
                        <button
                          onClick={() => handleGenerateEInvoice(s)}
                          className="px-2.5 py-1 bg-gray-900 hover:bg-black text-white rounded text-[11px] font-medium"
                        >
                          Generate IRN
                        </button>
                      )}
                      {!s.ewayBillNo && (
                        <button
                          onClick={() => { setSelectedSale(s); setEwayModal(true); }}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded text-[11px] font-medium"
                        >
                          Generate E-Way
                        </button>
                      )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={7} className="py-10 text-center text-gray-400">No invoices available</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* E-Way Bill Modal */}
      {ewayModal && selectedSale && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm font-bold text-gray-900">Generate E-Way Bill</h2>
                <p className="text-xs text-gray-500 truncate">Invoice: {selectedSale.invoiceNumber} (₹{selectedSale.grandTotal})</p>
              </div>
              <button onClick={() => setEwayModal(false)} className="shrink-0">✕</button>
            </div>

            <form onSubmit={handleGenerateEWayBill} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block text-gray-600 font-medium mb-1">Vehicle / Transport Registration # *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MH-12-AB-1234"
                  value={vehicleNumber}
                  onChange={e => setVehicleNumber(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Approx Distance (in KM)</label>
                <input
                  type="number"
                  min="1"
                  value={distanceKm}
                  onChange={e => setDistanceKm(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEwayModal(false)}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  {generating ? 'Generating...' : 'Issue E-Way Bill ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GSTCompliance;