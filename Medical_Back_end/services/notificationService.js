import Product from '../models/Product.js';
import Sale from '../models/Sale.js';
import Supplier from '../models/Supplier.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import Business from '../models/Business.js';
import { getDailyAlertWindow, getNotificationKey } from './notificationRules.js';
import { runWithTenantDatabase } from '../config/tenantModels.js';

export const collectDailyAlertCandidates = ({ products, sales, suppliers, now = new Date() }) => {
  const { expiryLimit, paymentDueBefore } = getDailyAlertWindow(now);

  const candidates = [];
  for (const product of products) {
    if (!product.expiryDate) continue;
    candidates.push({
      notificationKey: getNotificationKey('expiry', product._id),
      type: 'expiry',
      title: 'Product expiry approaching',
      message: `${product.name} (${product.sku}) expires on ${new Date(product.expiryDate).toLocaleDateString('en-IN')}.`,
      link: '/inventory/products',
    });
  }
  for (const sale of sales) {
    candidates.push({
      notificationKey: getNotificationKey('receivable', sale._id),
      type: 'receivable',
      title: 'Overdue customer payment',
      message: `Invoice ${sale.invoiceNumber} has an outstanding balance of ₹${Number(sale.amountDue).toFixed(2)}.`,
      link: '/sales',
    });
  }
  for (const supplier of suppliers) {
    candidates.push({
      notificationKey: getNotificationKey('supplier-payment', supplier._id),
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
  const businesses = await Business.find({
    _id: { $in: businessIds },
  }).select('_id databaseName').lean();
  const businessDatabaseNames = new Map(
    businesses.map((business) => [String(business._id), business.databaseName])
  );
  let insertedCount = 0;

  for (const businessId of businessIds) {
    const databaseName = businessDatabaseNames.get(businessId);
    if (!databaseName) {
      throw new Error(`Tenant database is not configured for business ${businessId}`);
    }

    const businessUserIds = businessUsers
      .filter((user) => String(user.businessId) === businessId)
      .map((user) => user._id);
    insertedCount += await runWithTenantDatabase(databaseName, async () => {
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
      if (!candidates.length || !businessUserIds.length) return 0;

      const operations = businessUserIds.flatMap((userId) => candidates.map((candidate) => {
        const escapedKey = candidate.notificationKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return {
          updateOne: {
            filter: {
              userId,
              notificationKey: { $regex: `^${escapedKey}(?::\\d{4}-\\d{2}-\\d{2})?$` },
            },
            update: {
              $setOnInsert: { ...candidate, businessId, userId, isRead: false },
            },
            upsert: true,
          },
        };
      }));
      const result = await Notification.bulkWrite(operations, { ordered: false });
      return result.upsertedCount || 0;
    });
  }

  return insertedCount;
};
