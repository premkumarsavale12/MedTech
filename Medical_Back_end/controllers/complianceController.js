import Sale from '../models/Sale.js';
import Business from '../models/Business.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';
import {
  getGstPortalStatus,
  requestEInvoice,
  requestCancelEInvoice,
  requestEWayBill,
  requestCancelEWayBill
} from '../services/gstPortalService.js';

export const getComplianceStatus = async (_req, res, next) => {
  try {
    res.status(200).json(new ApiResponse(200, getGstPortalStatus(), 'Compliance portal status retrieved'));
  } catch (error) { next(error); }
};

export const generateEInvoice = async (req, res, next) => {
  try {
    const { saleId } = req.body;
    const businessId = req.user.businessId;

    const sale = await Sale.findOne({ _id: saleId, businessId });
    if (!sale) throw new ApiError(404, 'Sale invoice not found');
    if (sale.status === 'cancelled') throw new ApiError(400, 'Cannot generate E-Invoice for a cancelled sale');

    const business = await Business.findById(businessId);
    const baseUrl = `${req.protocol || 'http'}://${req.get('host') || 'localhost:5173'}`;

    const result = await requestEInvoice({ sale, business, baseUrl });

    sale.irn = result.irn;
    sale.ackNo = result.ackNo;
    sale.ackDate = result.ackDate;
    sale.signedQRCode = result.signedQRCode;
    await sale.save();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'GENERATE_EINVOICE',
      module: 'Compliance',
      details: `Generated IRN (${result.mode}) for ${sale.invoiceNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, result, `E-Invoice generated (${result.mode} mode)`));
  } catch (error) { next(error); }
};

export const cancelEInvoice = async (req, res, next) => {
  try {
    const { saleId, reason } = req.body;
    const businessId = req.user.businessId;
    const sale = await Sale.findOne({ _id: saleId, businessId });
    if (!sale) throw new ApiError(404, 'Sale invoice not found');
    if (!sale.irn) throw new ApiError(400, 'E-Invoice has not been generated for this sale');

    const result = await requestCancelEInvoice({ sale, reason });

    sale.irn = undefined;
    sale.ackNo = undefined;
    sale.ackDate = undefined;
    await sale.save();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CANCEL_EINVOICE',
      module: 'Compliance',
      details: `Cancelled IRN (${result.mode}) for ${sale.invoiceNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { sale, mode: result.mode }, 'E-Invoice IRN cancelled'));
  } catch (error) { next(error); }
};

export const generateEWayBill = async (req, res, next) => {
  try {
    const { saleId, transporterId, transporterName, vehicleNumber, distanceKm } = req.body;
    const businessId = req.user.businessId;

    const sale = await Sale.findOne({ _id: saleId, businessId });
    if (!sale) throw new ApiError(404, 'Sale invoice not found');
    if (sale.status === 'cancelled') throw new ApiError(400, 'Cannot generate E-Way Bill for a cancelled sale');

    const result = await requestEWayBill({
      sale,
      transporterId,
      transporterName,
      vehicleNumber,
      distanceKm
    });

    sale.ewayBillNo = result.ewayBillNo;
    sale.ewayBillDate = result.ewayBillDate;
    sale.vehicleNumber = vehicleNumber || '';
    await sale.save();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'GENERATE_EWAY_BILL',
      module: 'Compliance',
      details: `Generated E-Way Bill ${result.ewayBillNo} (${result.mode}) for ${sale.invoiceNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, {
      ...result,
      transporterId,
      transporterName,
      vehicleNumber
    }, `E-Way Bill generated (${result.mode} mode)`));
  } catch (error) { next(error); }
};

export const cancelEWayBill = async (req, res, next) => {
  try {
    const { saleId, reason } = req.body;
    const businessId = req.user.businessId;
    const sale = await Sale.findOne({ _id: saleId, businessId });
    if (!sale) throw new ApiError(404, 'Sale invoice not found');
    if (!sale.ewayBillNo) throw new ApiError(400, 'No active E-Way Bill found for this sale');

    const oldNo = sale.ewayBillNo;
    const result = await requestCancelEWayBill({ sale, reason });

    sale.ewayBillNo = undefined;
    sale.ewayBillDate = undefined;
    sale.vehicleNumber = undefined;
    await sale.save();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CANCEL_EWAY_BILL',
      module: 'Compliance',
      details: `Cancelled E-Way Bill ${oldNo} (${result.mode}) for ${sale.invoiceNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { sale, mode: result.mode }, 'E-Way Bill cancelled'));
  } catch (error) { next(error); }
};
