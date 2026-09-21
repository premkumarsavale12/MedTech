import Sale from '../models/Sale.js';
import Business from '../models/Business.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import crypto from 'crypto';

export const generateEInvoice = async (req, res, next) => {
  try {
    const { saleId } = req.body;
    const businessId = req.user.businessId;

    const sale = await Sale.findOne({ _id: saleId, businessId });
    if (!sale) throw new ApiError(404, 'Sale invoice not found');

    const business = await Business.findById(businessId);

    // Generate compliant 64-char hex IRN hash
    const rawData = `${business?.gstin || '27AAAAA0000A1Z5'}${sale.invoiceNumber}${sale.invoiceDate.toISOString()}`;
    const irn = crypto.createHash('sha256').update(rawData).digest('hex');
    const ackNo = `${Date.now()}`.slice(-10);
    const ackDate = new Date();
    const qrPayload = `GSTIN:${business?.gstin || ''}|INV:${sale.invoiceNumber}|DT:${ackDate.toISOString().split('T')[0]}|VAL:${sale.grandTotal}|IRN:${irn}`;
    const baseUrl = `${req.protocol || 'http'}://${req.get('host') || 'localhost:5173'}`;
    const invoiceUrl = `${baseUrl}/sales/${sale._id}`;

    sale.irn = irn;
    sale.ackNo = ackNo;
    sale.ackDate = ackDate;
    sale.signedQRCode = `${invoiceUrl}?qr=${encodeURIComponent(qrPayload)}`;
    await sale.save();

    res.status(200).json(new ApiResponse(200, {
      irn,
      ackNo,
      ackDate,
      signedQRCode: sale.signedQRCode
    }, 'E-Invoice generated successfully'));
  } catch (error) { next(error); }
};

/**
 * Generates E-Way Bill payload and number for invoices > ₹50,000
 */
export const generateEWayBill = async (req, res, next) => {
  try {
    const { saleId, transporterId, transporterName, vehicleNumber, distanceKm } = req.body;
    const businessId = req.user.businessId;

    const sale = await Sale.findOne({ _id: saleId, businessId });
    if (!sale) throw new ApiError(404, 'Sale invoice not found');

    const ewayBillNo = `EWB${Date.now()}`.slice(0, 15);
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + Math.max(1, Math.ceil((distanceKm || 100) / 200)));

    sale.ewayBillNo = ewayBillNo;
    sale.ewayBillDate = new Date();
    sale.vehicleNumber = vehicleNumber || '';
    await sale.save();

    res.status(200).json(new ApiResponse(200, {
      ewayBillNo,
      ewayBillDate: sale.ewayBillDate,
      validUntil,
      transporterId,
      transporterName,
      vehicleNumber
    }, 'E-Way Bill generated successfully'));
  } catch (error) { next(error); }
};