import Document from '../models/Document.js';
import Sequence from '../models/Sequence.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logAudit } from '../utils/auditLogger.js';

const computeDocumentTotals = (items = []) => {
  let subTotal = 0;
  let totalTax = 0;
  const processedItems = items.map((item) => {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const gstRate = Number(item.gstRate) || 0;
    const lineSub = qty * rate;
    const lineTax = (lineSub * gstRate) / 100;
    subTotal += lineSub;
    totalTax += lineTax;
    return {
      ...item,
      quantity: qty,
      rate,
      gstRate,
      totalTax: parseFloat(lineTax.toFixed(2)),
      total: parseFloat((lineSub + lineTax).toFixed(2))
    };
  });

  const grandTotal = parseFloat((subTotal + totalTax).toFixed(2));
  return {
    processedItems,
    subTotal: parseFloat(subTotal.toFixed(2)),
    totalTax: parseFloat(totalTax.toFixed(2)),
    grandTotal
  };
};

export const createDocument = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { type, items = [], ...data } = req.body;

    const prefixMap = {
      QUOTATION: 'QUO-',
      PURCHASE_ORDER: 'PO-',
      DELIVERY_CHALLAN: 'DC-'
    };
    const prefix = prefixMap[type] || 'DOC-';

    const seq = await Sequence.findOneAndUpdate(
      { businessId, sequenceName: type.toLowerCase() },
      { $inc: { currentValue: 1 } },
      { new: true, upsert: true }
    );
    const documentNumber = `${prefix}${seq.currentValue}`;

    const { processedItems, subTotal, totalTax, grandTotal } = computeDocumentTotals(items);

    const document = await Document.create({
      businessId,
      documentNumber,
      type,
      items: processedItems,
      subTotal,
      totalTax,
      grandTotal,
      ...data,
      createdBy: req.user._id
    });

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'CREATE_DOCUMENT',
      module: 'Documents',
      details: `Created ${type} ${documentNumber} for ${document.partyName}`,
      ipAddress: req.ip
    });

    res.status(201).json(new ApiResponse(201, { document }, `${type.replace('_', ' ')} ${documentNumber} created`));
  } catch (error) { next(error); }
};

export const getDocuments = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { type, page = 1, limit = 20 } = req.query;

    const query = { businessId };
    if (type) query.type = type;

    const documents = await Document.find(query)
      .populate({ path: 'createdBy', select: 'name', model: User })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Document.countDocuments(query);

    res.status(200).json(new ApiResponse(200, {
      documents,
      totalPages: Math.ceil(count / limit),
      totalDocuments: count
    }, 'Documents retrieved'));
  } catch (error) { next(error); }
};

export const getDocumentById = async (req, res, next) => {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      businessId: req.user.businessId
    }).populate({ path: 'createdBy', select: 'name', model: User });

    if (!document) throw new ApiError(404, 'Document not found');
    res.status(200).json(new ApiResponse(200, { document }, 'Document retrieved'));
  } catch (error) { next(error); }
};

export const updateDocument = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const { id } = req.params;
    const existing = await Document.findOne({ _id: id, businessId });
    if (!existing) throw new ApiError(404, 'Document not found');

    const { partyName, partyType, partyId, items, notes, validUntil, status } = req.body;
    if (partyName !== undefined) existing.partyName = String(partyName).trim();
    if (partyType !== undefined) existing.partyType = partyType;
    if (partyId !== undefined) existing.partyId = partyId || null;
    if (notes !== undefined) existing.notes = notes;
    if (validUntil !== undefined) existing.validUntil = validUntil || null;
    if (status !== undefined) existing.status = status;

    if (Array.isArray(items)) {
      const { processedItems, subTotal, totalTax, grandTotal } = computeDocumentTotals(items);
      existing.items = processedItems;
      existing.subTotal = subTotal;
      existing.totalTax = totalTax;
      existing.grandTotal = grandTotal;
    }

    await existing.save();

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'UPDATE_DOCUMENT',
      module: 'Documents',
      details: `Updated ${existing.documentNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, { document: existing }, 'Document updated successfully'));
  } catch (error) { next(error); }
};

export const updateDocumentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, convertedToInvoice } = req.body;
    const updatePayload = { status };
    if (convertedToInvoice !== undefined) updatePayload.convertedToInvoice = convertedToInvoice;

    const document = await Document.findOneAndUpdate(
      { _id: id, businessId: req.user.businessId },
      updatePayload,
      { new: true }
    );
    if (!document) throw new ApiError(404, 'Document not found');
    res.status(200).json(new ApiResponse(200, { document }, 'Status updated'));
  } catch (error) { next(error); }
};

export const deleteDocument = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const deleted = await Document.findOneAndDelete({ _id: req.params.id, businessId });
    if (!deleted) throw new ApiError(404, 'Document not found');

    await logAudit({
      businessId,
      userId: req.user._id,
      userName: req.user.name,
      action: 'DELETE_DOCUMENT',
      module: 'Documents',
      details: `Deleted ${deleted.documentNumber}`,
      ipAddress: req.ip
    });

    res.status(200).json(new ApiResponse(200, {}, 'Document deleted successfully'));
  } catch (error) { next(error); }
};
