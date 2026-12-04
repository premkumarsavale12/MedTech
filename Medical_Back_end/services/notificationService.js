import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import Supplier from '../models/Supplier.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { getDailyAlertWindow, getDailyNotificationKey } from './notificationRules.js';

export const collectDailyAlertCandidates = ({ products, sales, suppliers, now = new Date() }) => {
  const { expiryLimit, paymentDueBefore } = getDailyAlertWindow(now);

  const candidates = [];
  for (const product of products) {
    if (!product.expiryDate) continue;
    candidates.push({
      notificationKey: getDailyNotificationKey('expiry', product._id, now),
      type: 'expiry',
      title: 'Product expiry approaching',
      message: `${product.name} (${product.sku}) expires on ${new Date(product.expiryDate).toLocaleDateString('en-IN')}.`,
      link: '/inventory/products',
    });
  }
  for (const sale of sales) {
    candidates.push({
      notificationKey: getDailyNotificationKey('receivable', sale._id, now),
      type: 'receivable',
      title: 'Overdue customer payment',
      message: `Invoice ${sale.invoiceNumber} has an outstanding balance of ₹${Number(sale.amountDue).toFixed(2)}.`,
      link: '/sales',
    });
  }
  for (const supplier of suppliers) {
    candidates.push({
      notificationKey: getDailyNotificationKey('supplier-payment', supplier._id, now),
      type: 'supplier_payment',
      title: 'Supplier payment due',
      message: `${supplier.name} has an outstanding payable of ₹${Number(supplier.outstandingBalance).toFixed(2)}.`,
      link: '/suppliers',
    });
  }

  return {
    candidates,
    expiryLimit,
    paymentDueBefore,
  };
};

export const runDailyNotificationChecks = async (now = new Date()) => {
  const businessUsers = await User.find({
    status: 'active',
    businessId: { $exists: true, $ne: null },
  }).select('_id businessId').lean();
  const businessIds = [...new Set(businessUsers.map(({ businessId }) => String(businessId)))];
  let insertedCount = 0;

  for (const businessId of businessIds) {
    const businessUserIds = businessUsers
      .filter((user) => String(user.businessId) === businessId)
      .map((user) => user._id);
    const { expiryLimit, paymentDueBefore } = getDailyAlertWindow(now);
    const [products, sales, suppliers] = await Promise.all([
      Product.find({
        businessId,
        expiryDate: { $gte: now, $lte: expiryLimit },
        currentStock: { $gt: 0 },
      }).select('_id name sku expiryDate').lean(),
      Sale.find({
        businessId,
        status: 'active',
        amountDue: { $gt: 0 },
        invoiceDate: { $lte: paymentDueBefore },
      }).select('_id invoiceNumber amountDue').lean(),
      Supplier.find({
        businessId,
        status: 'active',
        outstandingBalance: { $gt: 0 },
      }).select('_id name outstandingBalance').lean(),
    ]);
    const { candidates } = collectDailyAlertCandidates({ products, sales, suppliers, now });
    if (!candidates.length || !businessUserIds.length) continue;

    const operations = businessUserIds.flatMap((userId) => candidates.map((candidate) => ({
      updateOne: {
        filter: { userId, notificationKey: candidate.notificationKey },
        update: {
          $setOnInsert: { ...candidate, businessId, userId, isRead: false },
        },
        upsert: true,
      },
    })));
    const result = await Notification.bulkWrite(operations, { ordered: false });
    insertedCount += result.upsertedCount || 0;
  }

  return insertedCount;
};
