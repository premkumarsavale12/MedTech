import Document from '../models/Document.js';
import Sequence from '../models/Sequence.js';
import User from '../models/User.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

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

    let subTotal = 0;
    let totalTax = 0;
    const processedItems = items.map(item => {
      const lineSub = item.quantity * item.rate;
      const lineTax = (lineSub * (item.gstRate || 0)) / 100;
      subTotal += lineSub;
      totalTax += lineTax;
      return {
        ...item,
        totalTax: parseFloat(lineTax.toFixed(2)),
        total: parseFloat((lineSub + lineTax).toFixed(2))
      };
    });

    const grandTotal = parseFloat((subTotal + totalTax).toFixed(2));

    const document = await Document.create({
      businessId,
      documentNumber,
      type,
      items: processedItems,
      subTotal: parseFloat(subTotal.toFixed(2)),
      totalTax: parseFloat(totalTax.toFixed(2)),
      grandTotal,
      ...data,
      createdBy: req.user._id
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

export const updateDocumentStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, convertedToInvoice } = req.body;
    const document = await Document.findOneAndUpdate(
      { _id: id, businessId: req.user.businessId },
      { status, convertedToInvoice },
      { new: true }
    );
    if (!document) throw new ApiError(404, 'Document not found');
    res.status(200).json(new ApiResponse(200, { document }, 'Status updated'));
  } catch (error) { next(error); }
};