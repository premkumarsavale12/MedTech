import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { runWithTenantDatabase } from '../config/tenantModels.js';
import AuditLog from '../models/AuditLog.js';
import Brand from '../models/Brand.js';
import Business from '../models/Business.js';
import Category from '../models/Category.js';
import Document from '../models/Document.js';
import Expense from '../models/Expense.js';
import ExpenseCategory from '../models/ExpenseCategory.js';
import Godown from '../models/Godown.js';
import GodownStock from '../models/GodownStock.js';
import LedgerTransaction from '../models/LedgerTransaction.js';
import Notification from '../models/Notification.js';
import Payment from '../models/Payment.js';
import Product from '../models/Product.js';
import Purchase from '../models/Purchase.js';
import PurchaseReturn from '../models/PurchaseReturn.js';
import Sale from '../models/Sale.js';
import SalesReturn from '../models/SalesReturn.js';
import Sequence from '../models/Sequence.js';
import StockMovement from '../models/StockMovement.js';
import Supplier from '../models/Supplier.js';
import Unit from '../models/Unit.js';
import User from '../models/User.js';

dotenv.config();

const SEED_NOTE = 'Ganeshay demo seed';
const LEGACY_MARKERS = ['DUMMY_2025_2026_SEED', 'DUMMY_2026_SEED'];

const getArgument = (name) => {
  const prefix = `--${name}=`;
  const argument = process.argv.slice(2).find((value) => value.startsWith(prefix));
  return argument ? argument.slice(prefix.length) : undefined;
};

const businessId = getArgument('business-id') || process.env.BUSINESS_ID;
const userId = getArgument('user-id') || process.env.USER_ID;

if (!businessId || !userId) {
  throw new Error('Provide --business-id=<id> and --user-id=<id>, or set BUSINESS_ID and USER_ID.');
}
if (!mongoose.isValidObjectId(businessId) || !mongoose.isValidObjectId(userId)) {
  throw new Error('BUSINESS_ID and USER_ID must be valid MongoDB ObjectIds.');
}

const buildSeedStaff = (businessId) => {
  const businessHash = Number.parseInt(businessId.slice(-8), 16) % 100000000;
  const suffix = businessId.slice(-6);
  const mobile = (index) =>
    `91${String((businessHash + index) % 100000000).padStart(8, '0')}`;

  return [
    {
      name: 'Aarav Patil',
      email: `aarav.patil.${suffix}@ganeshay.com`,
      mobile: mobile(1),
      role: 'manager'
    },
    {
      name: 'Sneha Kulkarni',
      email: `sneha.kulkarni.${suffix}@ganeshay.com`,
      mobile: mobile(2),
      role: 'cashier'
    },
    {
      name: 'Rohan Deshmukh',
      email: `rohan.deshmukh.${suffix}@ganeshay.com`,
      mobile: mobile(3),
      role: 'accountant'
    }
  ];
};

const categoryNames = ['Tablets', 'Capsules', 'Syrups', 'Wellness', 'Medical Supplies'];
const brandNames = ['Cipla', 'Sun Pharma', 'Abbott', 'Himalaya', 'HealthCare'];
const unitNames = [
  { name: 'Pieces', shortName: 'pcs' },
  { name: 'Box', shortName: 'box' },
  { name: 'Bottle', shortName: 'bottle' }
];

const productSeeds = [
  { name: 'Paracetamol 500mg Tablet', sku: 'GS-PARA-500', category: 'Tablets', brand: 'Cipla', purchasePrice: 18, sellingPrice: 28, mrp: 32, gstRate: 12, stock: 180, batch: 'PARA-2026-A' },
  { name: 'Amoxicillin 500mg Capsule', sku: 'GS-AMOX-500', category: 'Capsules', brand: 'Sun Pharma', purchasePrice: 72, sellingPrice: 98, mrp: 110, gstRate: 12, stock: 120, batch: 'AMOX-2026-A' },
  { name: 'Cetirizine 10mg Tablet', sku: 'GS-CET-10', category: 'Tablets', brand: 'Cipla', purchasePrice: 20, sellingPrice: 34, mrp: 38, gstRate: 12, stock: 150, batch: 'CET-2026-A' },
  { name: 'Azithromycin 500mg Tablet', sku: 'GS-AZI-500', category: 'Tablets', brand: 'Sun Pharma', purchasePrice: 85, sellingPrice: 118, mrp: 130, gstRate: 12, stock: 90, batch: 'AZI-2026-A' },
  { name: 'ORS Powder Sachet', sku: 'GS-ORS-20', category: 'Wellness', brand: 'Abbott', purchasePrice: 14, sellingPrice: 22, mrp: 25, gstRate: 12, stock: 210, batch: 'ORS-2026-A' },
  { name: 'Cough Relief Syrup 100ml', sku: 'GS-COUGH-100', category: 'Syrups', brand: 'Himalaya', purchasePrice: 68, sellingPrice: 92, mrp: 105, gstRate: 12, stock: 80, batch: 'COUGH-2026-A' },
  { name: 'Vitamin C 500mg Tablet', sku: 'GS-VITC-500', category: 'Wellness', brand: 'Abbott', purchasePrice: 42, sellingPrice: 65, mrp: 75, gstRate: 12, stock: 140, batch: 'VITC-2026-A' },
  { name: 'Digital Thermometer', sku: 'GS-THERMO-01', category: 'Medical Supplies', brand: 'HealthCare', purchasePrice: 160, sellingPrice: 240, mrp: 275, gstRate: 18, stock: 45, batch: 'THERMO-2026-A' },
  { name: 'N95 Face Mask', sku: 'GS-N95-01', category: 'Medical Supplies', brand: 'HealthCare', purchasePrice: 35, sellingPrice: 55, mrp: 65, gstRate: 12, stock: 260, batch: 'MASK-2026-A' },
  { name: 'Blood Pressure Monitor', sku: 'GS-BPM-01', category: 'Medical Supplies', brand: 'HealthCare', purchasePrice: 850, sellingPrice: 1190, mrp: 1299, gstRate: 18, stock: 30, batch: 'BPM-2026-A' },
  { name: 'Antiseptic Liquid 100ml', sku: 'GS-ANTISEPTIC-100', category: 'Wellness', brand: 'Cipla', purchasePrice: 52, sellingPrice: 78, mrp: 88, gstRate: 18, stock: 95, batch: 'ANTI-2026-A' },
  { name: 'Protein Supplement Powder 200g', sku: 'GS-PROTEIN-200', category: 'Wellness', brand: 'Himalaya', purchasePrice: 280, sellingPrice: 390, mrp: 425, gstRate: 18, stock: 55, batch: 'PRO-2026-A' }
];

const supplierSeeds = [
  { name: 'Medlife Distributors', code: 'GS-SUP-001', company: 'Medlife Distributors Pvt Ltd', mobile: '9876501001', city: 'Pune', outstanding: 18000 },
  { name: 'Wellness Pharma Supply', code: 'GS-SUP-002', company: 'Wellness Pharma Supply LLP', mobile: '9876501002', city: 'Mumbai', outstanding: 12500 },
  { name: 'HealthCare Traders', code: 'GS-SUP-003', company: 'HealthCare Traders', mobile: '9876501003', city: 'Nashik', outstanding: 7800 }
];

const customerNames = [
  'Anita Sharma', 'Rajesh Patil', 'Meera Joshi', 'Vikas Mane',
  'Pooja Desai', 'Sanjay Kumar', 'Neha Shah', 'Amit Jadhav',
  'Kavita More', 'Rahul Gupta', 'Isha Pawar', 'Nilesh Sawant'
];

const monthlySales = {
  2026: [32000, 38000, 45000, 42000, 51000, 47000, 56000, 62000, 59000, 68000, 73000, 81000]
};

const upsert = async (model, filter, update) =>
  model.findOneAndUpdate(filter, update, {
    new: true,
    upsert: true,
    runValidators: true,
    setDefaultsOnInsert: true
  });

const buildSale = (businessObjectId, creatorId, amount, month, year, customerName) => {
  const now = new Date();
  const isCurrentMonth =
    year === now.getUTCFullYear() && month - 1 === now.getUTCMonth();
  const invoiceDay = isCurrentMonth ? now.getUTCDate() : 15;
  const invoiceDate = new Date(Date.UTC(year, month - 1, invoiceDay, 10, 0, 0));
  const itemId = new mongoose.Types.ObjectId();
  return {
    businessId: businessObjectId,
    invoiceNumber: `GSINV-${year}-${String(month).padStart(2, '0')}`,
    invoiceDate,
    invoiceType: 'B2C',
    customerId: new mongoose.Types.ObjectId(),
    customerName,
    customerMobile: `987650${String(month).padStart(4, '0')}`,
    doctorName: month % 2 === 0 ? 'Dr. Nitin Rao' : 'Dr. Kavita Mehta',
    items: [{
      productId: itemId,
      name: 'Pharmacy Monthly Sale',
      sku: 'GS-MONTHLY-SALE',
      hsnCode: '3004',
      quantity: 1,
      unit: 'pcs',
      mrp: amount,
      rate: amount,
      discount: 0,
      discountAmount: 0,
      taxableAmount: amount,
      gstRate: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      cess: 0,
      totalTax: 0,
      total: amount
    }],
    subTotal: amount,
    totalDiscount: 0,
    invoiceDiscount: 0,
    invoiceDiscountPercent: 0,
    taxableAmount: amount,
    totalCgst: 0,
    totalSgst: 0,
    totalIgst: 0,
    totalCess: 0,
    totalTax: 0,
    roundOff: 0,
    grandTotal: amount,
    amountPaid: amount,
    amountDue: 0,
    paymentStatus: 'paid',
    payments: [{ mode: 'cash', amount }],
    notes: SEED_NOTE,
    status: 'active',
    createdBy: creatorId
  };
};

const seedDemoData = async () => {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured.');

  await mongoose.connect(process.env.MONGO_URI);

  const business = await Business.findById(businessId)
    .select('_id businessName ownerId databaseName')
    .lean();
  if (!business) throw new Error(`Business ${businessId} was not found.`);

  const owner = await User.findById(userId).select('_id name businessId').lean();
  if (!owner) throw new Error(`User ${userId} was not found.`);
  if (String(owner.businessId) !== String(businessId)) {
    throw new Error(`User ${userId} does not belong to business ${businessId}.`);
  }
  if (!business.databaseName) {
    throw new Error(`Business ${businessId} does not have a tenant database.`);
  }

  await runWithTenantDatabase(business.databaseName, async () => {
    const staff = [];
    for (const seedUser of buildSeedStaff(businessId)) {
      let current = await User.findOne({ email: seedUser.email });
      if (!current) {
        current = await User.create({
          ...seedUser,
          password: 'Ganeshay@123',
          businessId,
          status: 'active'
        });
      } else {
        current.name = seedUser.name;
        current.mobile = seedUser.mobile;
        current.role = seedUser.role;
        current.businessId = business._id;
        current.status = 'active';
        await current.save({ validateBeforeSave: false });
      }
      staff.push(current);
    }

  const categories = new Map();
  for (const name of categoryNames) {
    const category = await upsert(Category, { businessId, name }, { businessId, name });
    categories.set(name, category);
  }

  const brands = new Map();
  for (const name of brandNames) {
    const brand = await upsert(Brand, { businessId, name }, { businessId, name });
    brands.set(name, brand);
  }

  const units = new Map();
  for (const unit of unitNames) {
    const saved = await upsert(
      Unit,
      { businessId, shortName: unit.shortName },
      { businessId, ...unit }
    );
    units.set(unit.shortName, saved);
  }

  const mainGodown = await upsert(
    Godown,
    { businessId, name: 'Main Pharmacy Store' },
    {
      businessId,
      name: 'Main Pharmacy Store',
      location: 'Ganeshay Pharmacy, Pune',
      managerName: 'Aarav Patil',
      contactNumber: '9000000101',
      isDefault: true
    }
  );
  const counterGodown = await upsert(
    Godown,
    { businessId, name: 'Retail Counter' },
    {
      businessId,
      name: 'Retail Counter',
      location: 'Ground Floor Counter',
      managerName: 'Sneha Kulkarni',
      contactNumber: '9000000102',
      isDefault: false
    }
  );

  const suppliers = [];
  for (const supplierSeed of supplierSeeds) {
    const supplier = await upsert(
      Supplier,
      { businessId, name: supplierSeed.name },
      {
        businessId,
        name: supplierSeed.name,
        supplierCode: supplierSeed.code,
        companyName: supplierSeed.company,
        mobile: supplierSeed.mobile,
        email: `${supplierSeed.name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.+|\.+$/g, '')}@ganeshay.com`,
        address: 'Commercial Area',
        city: supplierSeed.city,
        state: 'Maharashtra',
        pincode: '411001',
        gstin: '27AAAAA0000A1Z5',
        pan: 'AAAAA0000A',
        outstandingBalance: supplierSeed.outstanding,
        status: 'active'
      }
    );
    suppliers.push(supplier);
  }

  const products = [];
  for (const productSeed of productSeeds) {
    const product = await upsert(
      Product,
      { businessId, sku: productSeed.sku },
      {
        businessId,
        name: productSeed.name,
        sku: productSeed.sku,
        barcode: `890${productSeed.sku.replace(/[^0-9]/g, '').padEnd(10, '0').slice(0, 10)}`,
        categoryId: categories.get(productSeed.category)._id,
        brandId: brands.get(productSeed.brand)._id,
        unitId: units.get('pcs')._id,
        hsnCode: '3004',
        gstRate: productSeed.gstRate,
        purchasePrice: productSeed.purchasePrice,
        sellingPrice: productSeed.sellingPrice,
        wholesalePrice: productSeed.sellingPrice - 4,
        mrp: productSeed.mrp,
        openingStock: productSeed.stock,
        currentStock: productSeed.stock,
        minimumStock: 20,
        maximumStock: 300,
        godownId: mainGodown._id,
        batchNumber: [productSeed.batch],
        expiryDate: new Date(Date.UTC(2028, 5, 30))
      }
    );
    products.push(product);
  }

  await GodownStock.deleteMany({
    businessId,
    productId: { $in: products.map((product) => product._id) }
  });
  const stockRows = products.flatMap((product, index) => [
    {
      businessId,
      productId: product._id,
      godownId: mainGodown._id,
      quantity: product.currentStock - (index % 3)
    },
    {
      businessId,
      productId: product._id,
      godownId: counterGodown._id,
      quantity: index % 3
    }
  ]);
  await GodownStock.insertMany(stockRows);

  await StockMovement.deleteMany({
    businessId,
    notes: { $regex: '^Ganeshay demo seed:' }
  });
  await StockMovement.insertMany(products.map((product, index) => ({
    businessId,
    productId: product._id,
    type: 'OPENING',
    quantity: product.currentStock,
    previousStock: 0,
    newStock: product.currentStock,
    reference: `GS-OPEN-${String(index + 1).padStart(2, '0')}`,
    notes: `Ganeshay demo seed: Opening stock for ${product.name}`,
    sourceGodownId: mainGodown._id,
    previousLocationStock: 0,
    newLocationStock: product.currentStock,
    performedBy: owner._id
  })));

  const purchaseIndexes = await Purchase.collection.indexes();
  if (purchaseIndexes.some((index) => index.name === 'invoiceNumber_1')) {
    await Purchase.collection.dropIndex('invoiceNumber_1');
  }

  await Purchase.deleteMany({ businessId, notes: SEED_NOTE });
  const purchaseRows = products.slice(0, 12).map((product, index) => {
    const amount = product.purchasePrice * 25;
    const purchaseDate = new Date(Date.UTC(2026, index, 10, 10, 0, 0));
    const supplier = suppliers[index % suppliers.length];
    return {
      businessId,
      purchaseNumber: `GSPUR-2026-${String(index + 1).padStart(2, '0')}`,
      supplierInvoiceNumber: `SUP-${2026}-${String(index + 1).padStart(3, '0')}`,
      purchaseDate,
      supplierId: supplier._id,
      supplierName: supplier.name,
      supplierGstin: supplier.gstin,
      items: [{
        productId: product._id,
        name: product.name,
        sku: product.sku,
        batchNumber: product.batchNumber[0],
        manufacturingDate: new Date(Date.UTC(2025, 11, 1)),
        expiryDate: new Date(Date.UTC(2028, 5, 30)),
        quantity: 25,
        unit: 'pcs',
        purchasePrice: product.purchasePrice,
        sellingPrice: product.sellingPrice,
        mrp: product.mrp,
        discount: 0,
        discountAmount: 0,
        taxableAmount: amount,
        gstRate: product.gstRate,
        cgst: amount * product.gstRate / 200,
        sgst: amount * product.gstRate / 200,
        igst: 0,
        totalTax: amount * product.gstRate / 100,
        total: amount * (1 + product.gstRate / 100),
        stockAllocations: [{ godownId: mainGodown._id, quantity: 25 }]
      }],
      subTotal: amount,
      totalDiscount: 0,
      taxableAmount: amount,
      totalCgst: amount * product.gstRate / 200,
      totalSgst: amount * product.gstRate / 200,
      totalIgst: 0,
      totalTax: amount * product.gstRate / 100,
      roundOff: 0,
      grandTotal: amount * (1 + product.gstRate / 100),
      amountPaid: amount * (1 + product.gstRate / 100),
      amountDue: 0,
      paymentStatus: 'paid',
      payments: [{ mode: 'bank', amount: amount * (1 + product.gstRate / 100), reference: `NEFT-GS-${index + 1}` }],
      notes: SEED_NOTE,
      status: 'active',
      createdBy: owner._id
    };
  });
  const purchases = await Purchase.insertMany(purchaseRows);

  await Sale.deleteMany({
    businessId,
    notes: { $in: [SEED_NOTE, ...LEGACY_MARKERS] }
  });
  const saleRows = Object.entries(monthlySales).flatMap(([year, amounts]) =>
    amounts.map((amount, index) =>
      buildSale(business._id, owner._id, amount, index + 1, Number(year), customerNames[index])
    )
  );
  const sales = await Sale.insertMany(saleRows);

  await SalesReturn.deleteMany({ businessId, returnNumber: /^GSRET-/ });
  await SalesReturn.insertMany([
    {
      businessId,
      returnNumber: 'GSRET-2026-001',
      saleId: sales[1]._id,
      invoiceNumber: sales[1].invoiceNumber,
      returnDate: new Date(Date.UTC(2026, 1, 20)),
      customerId: sales[1].customerId,
      customerName: sales[1].customerName,
      items: [{
        productId: products[0]._id,
        name: 'Paracetamol 500mg Tablet',
        sku: 'GS-PARA-500',
        quantity: 2,
        rate: 28,
        gstRate: 12,
        totalTax: 6.72,
        total: 62.72,
        stockAllocations: [{ godownId: mainGodown._id, quantity: 2 }]
      }],
      grandTotal: 62.72,
      refundAmount: 62.72,
      refundMode: 'upi',
      reason: 'Customer returned damaged packaging',
      createdBy: owner._id
    }
  ]);

  await PurchaseReturn.deleteMany({ businessId, returnNumber: /^GSPRET-/ });
  await PurchaseReturn.insertMany([
    {
      businessId,
      returnNumber: 'GSPRET-2026-001',
      purchaseId: purchases[0]._id,
      purchaseNumber: purchases[0].purchaseNumber,
      returnDate: new Date(Date.UTC(2026, 1, 25)),
      supplierId: suppliers[0]._id,
      supplierName: suppliers[0].name,
      items: [{
        productId: products[0]._id,
        name: products[0].name,
        sku: products[0].sku,
        quantity: 2,
        purchasePrice: products[0].purchasePrice,
        gstRate: products[0].gstRate,
        totalTax: 4.32,
        total: 40.32,
        stockAllocations: [{ godownId: mainGodown._id, quantity: 2 }]
      }],
      grandTotal: 40.32,
      reason: 'Expired batch returned to supplier',
      createdBy: owner._id
    }
  ]);

  const expenseCategorySeeds = [
    { name: 'Rent', description: 'Monthly pharmacy premises rent' },
    { name: 'Utilities', description: 'Electricity, water and internet' },
    { name: 'Transport', description: 'Local delivery and courier costs' },
    { name: 'Marketing', description: 'Local outreach and campaigns' },
    { name: 'Office Supplies', description: 'Stationery and operational supplies' }
  ];
  const expenseCategories = [];
  for (const categorySeed of expenseCategorySeeds) {
    expenseCategories.push(await upsert(
      ExpenseCategory,
      { businessId, name: categorySeed.name },
      { businessId, ...categorySeed }
    ));
  }

  await Expense.deleteMany({ businessId, expenseNumber: /^GSEXP-/ });
  await Expense.insertMany(expenseCategories.map((category, index) => ({
    businessId,
    expenseNumber: `GSEXP-2026-${String(index + 1).padStart(2, '0')}`,
    categoryId: category._id,
    categoryName: category.name,
    amount: [18000, 5200, 3200, 7500, 2800][index],
    paymentMode: index % 2 === 0 ? 'bank' : 'upi',
    referenceNumber: `EXP-REF-${index + 1}`,
    notes: SEED_NOTE,
    date: new Date(Date.UTC(2026, index, 5)),
    createdBy: owner._id
  })));

  await Payment.deleteMany({ businessId, paymentNumber: /^GSPAY-/ });
  await Payment.insertMany([
    {
      businessId,
      paymentNumber: 'GSPAY-2026-001',
      type: 'RECEIPT',
      partyType: 'Customer',
      partyId: sales[0].customerId,
      partyName: sales[0].customerName,
      amount: 15000,
      paymentMode: 'upi',
      referenceNumber: 'UPI-GS-001',
      notes: SEED_NOTE,
      date: new Date(Date.UTC(2026, 1, 16)),
      createdBy: owner._id
    },
    {
      businessId,
      paymentNumber: 'GSPAY-2026-002',
      type: 'PAYMENT',
      partyType: 'Supplier',
      partyId: suppliers[0]._id,
      partyName: suppliers[0].name,
      amount: 22000,
      paymentMode: 'bank',
      referenceNumber: 'NEFT-GS-002',
      notes: SEED_NOTE,
      date: new Date(Date.UTC(2026, 2, 12)),
      createdBy: owner._id
    }
  ]);

  await Document.deleteMany({ businessId, documentNumber: /^GSDOC-/ });
  await Document.insertMany([
    {
      businessId,
      documentNumber: 'GSDOC-QUOT-001',
      type: 'QUOTATION',
      date: new Date(Date.UTC(2026, 4, 10)),
      validUntil: new Date(Date.UTC(2026, 5, 10)),
      partyType: 'Customer',
      partyId: sales[4].customerId,
      partyName: sales[4].customerName,
      items: [{
        productId: products[0]._id,
        name: products[0].name,
        sku: products[0].sku,
        quantity: 10,
        rate: products[0].sellingPrice,
        discount: 0,
        gstRate: products[0].gstRate,
        totalTax: 33.6,
        total: 313.6
      }],
      subTotal: 280,
      totalDiscount: 0,
      totalTax: 33.6,
      grandTotal: 313.6,
      status: 'sent',
      notes: SEED_NOTE,
      createdBy: owner._id
    },
    {
      businessId,
      documentNumber: 'GSDOC-PO-001',
      type: 'PURCHASE_ORDER',
      date: new Date(Date.UTC(2026, 5, 12)),
      partyType: 'Supplier',
      partyId: suppliers[1]._id,
      partyName: suppliers[1].name,
      items: [{
        productId: products[5]._id,
        name: products[5].name,
        sku: products[5].sku,
        quantity: 50,
        rate: products[5].purchasePrice,
        discount: 0,
        gstRate: products[5].gstRate,
        totalTax: 408,
        total: 3808
      }],
      subTotal: 3400,
      totalDiscount: 0,
      totalTax: 408,
      grandTotal: 3808,
      status: 'accepted',
      notes: SEED_NOTE,
      createdBy: owner._id
    },
    {
      businessId,
      documentNumber: 'GSDOC-DC-001',
      type: 'DELIVERY_CHALLAN',
      date: new Date(Date.UTC(2026, 6, 8)),
      partyType: 'Customer',
      partyId: sales[6].customerId,
      partyName: sales[6].customerName,
      items: [{
        productId: products[7]._id,
        name: products[7].name,
        sku: products[7].sku,
        quantity: 5,
        rate: products[7].sellingPrice,
        discount: 0,
        gstRate: products[7].gstRate,
        totalTax: 216,
        total: 1416
      }],
      subTotal: 1200,
      totalDiscount: 0,
      totalTax: 216,
      grandTotal: 1416,
      status: 'sent',
      notes: SEED_NOTE,
      createdBy: owner._id
    }
  ]);

  await Notification.deleteMany({
    businessId,
    notificationKey: /^ganeshay-demo-/
  });
  await Notification.insertMany([
    {
      businessId,
      userId: owner._id,
      notificationKey: 'ganeshay-demo-expiry',
      type: 'expiry',
      title: 'Products nearing expiry',
      message: 'Several products require expiry review before the next stock cycle.',
      link: '/inventory/products',
      isRead: false
    },
    {
      businessId,
      userId: owner._id,
      notificationKey: 'ganeshay-demo-receivable',
      type: 'receivable',
      title: 'Customer receivables',
      message: 'Customer payment follow-ups are pending.',
      link: '/reports/payments',
      isRead: false
    },
    {
      businessId,
      userId: owner._id,
      notificationKey: 'ganeshay-demo-supplier',
      type: 'supplier_payment',
      title: 'Supplier payment due',
      message: 'A supplier payment is due for the latest purchase cycle.',
      link: '/purchases',
      isRead: false
    }
  ]);

  await AuditLog.deleteMany({
    businessId,
    details: { $regex: '^Ganeshay demo seed:' }
  });
  await AuditLog.insertMany([
    { businessId, userId: owner._id, userName: owner.name, action: 'CREATE_SALE', module: 'Sales', details: 'Ganeshay demo seed: Monthly sales invoice created', ipAddress: '127.0.0.1' },
    { businessId, userId: owner._id, userName: owner.name, action: 'CREATE_PURCHASE', module: 'Purchases', details: 'Ganeshay demo seed: Supplier purchase created', ipAddress: '127.0.0.1' },
    { businessId, userId: owner._id, userName: owner.name, action: 'STOCK_OPENING', module: 'Inventory', details: 'Ganeshay demo seed: Opening stock recorded', ipAddress: '127.0.0.1' },
    { businessId, userId: owner._id, userName: owner.name, action: 'CREATE_PAYMENT', module: 'Payments', details: 'Ganeshay demo seed: Payment transaction recorded', ipAddress: '127.0.0.1' },
    { businessId, userId: owner._id, userName: owner.name, action: 'CREATE_DOCUMENT', module: 'Documents', details: 'Ganeshay demo seed: Business document created', ipAddress: '127.0.0.1' }
  ]);

  await LedgerTransaction.deleteMany({
    businessId,
    notes: { $regex: '^Ganeshay demo seed:' }
  });
  await LedgerTransaction.insertMany([
    {
      businessId,
      partyType: 'Customer',
      partyId: sales[0].customerId,
      customerId: sales[0].customerId,
      type: 'INVOICE',
      debit: sales[0].grandTotal,
      credit: 0,
      balance: sales[0].grandTotal,
      referenceId: sales[0]._id,
      referenceType: 'Sale',
      referenceNumber: sales[0].invoiceNumber,
      notes: 'Ganeshay demo seed: Customer invoice',
      createdBy: owner._id
    },
    {
      businessId,
      partyType: 'Customer',
      partyId: sales[0].customerId,
      customerId: sales[0].customerId,
      type: 'RECEIPT',
      debit: 0,
      credit: sales[0].grandTotal,
      balance: 0,
      referenceType: 'Payment',
      referenceNumber: 'GSPAY-2026-001',
      notes: 'Ganeshay demo seed: Customer receipt',
      createdBy: owner._id
    },
    {
      businessId,
      partyType: 'Supplier',
      partyId: suppliers[0]._id,
      supplierId: suppliers[0]._id,
      type: 'PURCHASE',
      debit: 0,
      credit: purchases[0].grandTotal,
      balance: purchases[0].grandTotal,
      referenceId: purchases[0]._id,
      referenceType: 'Purchase',
      referenceNumber: purchases[0].purchaseNumber,
      notes: 'Ganeshay demo seed: Supplier purchase',
      createdBy: owner._id
    }
  ]);

  const sequenceRows = [
    ['invoice', 24],
    ['purchase', 12],
    ['expense', 5],
    ['payment', 2],
    ['sales_return', 1],
    ['purchase_return', 1],
    ['quotation', 1],
    ['purchase_order', 1],
    ['delivery_challan', 1]
  ];
  for (const [sequenceName, currentValue] of sequenceRows) {
    await upsert(
      Sequence,
      { businessId, sequenceName },
      { businessId, sequenceName, currentValue }
    );
  }

    console.log(`Seeded realistic demo data for "${business.businessName}".`);
    console.log(`Staff users: ${staff.map((member) => member.name).join(', ')}`);
    console.log(`Products: ${products.length}, suppliers: ${suppliers.length}, sales: ${sales.length}`);
  });
};

seedDemoData()
  .catch((error) => {
    console.error('Demo data seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
