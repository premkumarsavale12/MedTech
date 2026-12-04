import mongoose from 'mongoose';
import Product from '../models/Product.js';
import { adjustStock } from '../services/inventoryService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { applyStockChangeAcrossGodowns } from '../services/godownStockService.js';

// Create Product
export const createProduct = async (req, res, next) => {
  const session = await mongoose.startSession();
  let product;
  try {
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business');

    const productData = { ...req.body, businessId, currentStock: 0 };
    const openingStock = Number(productData.openingStock || 0);
    if (!Number.isFinite(openingStock) || openingStock < 0) {
      throw new ApiError(400, 'Opening stock must be a non-negative number');
    }
    await session.withTransaction(async () => {
      const exists = await Product.findOne({ businessId, sku: productData.sku }).session(session);
      if (exists) throw new ApiError(400, 'Product with this SKU already exists');
      [product] = await Product.create([productData], { session });
      if (openingStock > 0) {
        product = await adjustStock({
          productId: product._id,
          businessId,
          godownId: productData.godownId,
          quantityChange: openingStock,
          type: 'OPENING',
          notes: 'Initial opening stock',
          userId: req.user._id,
          session
        });
      }
    });

    res.status(201).json(new ApiResponse(201, { product }, 'Product created successfully'));
  } catch (error) {
    next(error);
  } finally { await session.endSession(); }
};

// Get Products with filtering, search, pagination
export const getProducts = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const {
      page = 1, limit = 10, search, categoryId, stockStatus
    } = req.query;

    const query = { businessId };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { barcode: { $regex: search, $options: 'i' } }
      ];
    }
    if (categoryId) query.categoryId = categoryId;
    if (stockStatus === 'low') query.$expr = { $lte: ['$currentStock', '$minimumStock'] };
    if (stockStatus === 'out') query.currentStock = { $lte: 0 };

    const products = await Product.find(query)
      .populate('categoryId brandId unitId')
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const count = await Product.countDocuments(query);

    res.status(200).json(new ApiResponse(200, {
      products,
      totalPages: Math.ceil(count / limit),
      currentPage: parseInt(page),
      totalProducts: count
    }, 'Products retrieved'));
  } catch (error) {
    next(error);
  }
};

// Update Product and reflect opening-stock changes in current stock.
export const updateProduct = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    const businessId = req.user.businessId;

    const { currentStock, openingStock, ...updateData } = req.body;
    const product = await Product.findOne({ _id: id, businessId }).session(session);

    if (!product) throw new ApiError(404, 'Product not found');

    const oldOpeningStock = Number(product.openingStock) || 0;
    const hasOpeningStock = openingStock !== undefined && openingStock !== null && openingStock !== '';
    const newOpeningStock = hasOpeningStock ? Number(openingStock) : oldOpeningStock;

    if (!Number.isFinite(newOpeningStock) || newOpeningStock < 0) {
      throw new ApiError(400, 'Opening stock must be a non-negative number');
    }

    Object.assign(product, updateData);
    if (hasOpeningStock) product.openingStock = newOpeningStock;
    await product.save({ session });

    const stockChange = hasOpeningStock ? newOpeningStock - oldOpeningStock : 0;
    if (stockChange > 0) {
      const adjusted = await adjustStock({
        productId: product._id,
        businessId,
        godownId: product.godownId,
        quantityChange: stockChange,
        type: 'OPENING',
        notes: 'Opening stock updated from product edit',
        userId: req.user._id,
        session
      });
      product.currentStock = adjusted.currentStock;
    }

    await session.commitTransaction();
    session.endSession();

    res.status(200).json(new ApiResponse(200, { product }, 'Product updated successfully'));
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    next(error);
  }
};

// Delete Product
export const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const product = await Product.findOneAndDelete({ _id: id, businessId });
    if (!product) throw new ApiError(404, 'Product not found');
    res.status(200).json(new ApiResponse(200, {}, 'Product deleted successfully'));
  } catch (error) {
    next(error);
  }
};

// Get Product By ID
export const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;
    const product = await Product.findOne({ _id: id, businessId })
      .populate('categoryId brandId unitId');
    if (!product) throw new ApiError(404, 'Product not found');
    res.status(200).json(new ApiResponse(200, { product }, 'Product retrieved'));
  } catch (error) {
    next(error);
  }
};

// Export to CSV
export const exportProductsCsv = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    const products = await Product.find({ businessId }).lean();
    if (products.length === 0) {
      return res.status(404).send('No products found to export');
    }

    const headers = ['Name', 'SKU', 'Barcode', 'Purchase Price', 'Selling Price', 'Current Stock', 'Min Stock'];
    const rows = products.map(p => [
      `"${p.name || ''}"`,
      `"${p.sku || ''}"`,
      `"${p.barcode || ''}"`,
      p.purchasePrice || 0,
      p.sellingPrice || 0,
      p.currentStock || 0,
      p.minimumStock || 0
    ].join(','));

    const csvContent = [headers.join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=products_export.csv');
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};

// Download Sample Template (CSV or Excel)
export const downloadProductTemplate = async (req, res, next) => {
  try {
    const { format = 'csv' } = req.query;
    const { default: XLSX } = await import('xlsx');

    const sampleRows = [
      {
        'Name': 'Paracetamol 650mg',
        'SKU': 'PARA650',
        'Barcode': '8901234567890',
        'HSN_Code': '300490',
        'GST_Rate': 12,
        'Purchase_Price': 15.50,
        'Selling_Price': 30.00,
        'MRP': 35.00,
        'Opening_Stock': 100,
        'Minimum_Stock': 20,
        'Maximum_Stock': 500,
        'Batch_Number': 'BATCH-A101',
        'Expiry_Date': '2027-12-31',
        'Description': 'Fever and pain relief tablets'
      },
      {
        'Name': 'Amoxicillin 500mg',
        'SKU': 'AMOX500',
        'Barcode': '8901234567891',
        'HSN_Code': '300410',
        'GST_Rate': 12,
        'Purchase_Price': 45.00,
        'Selling_Price': 85.00,
        'MRP': 95.00,
        'Opening_Stock': 50,
        'Minimum_Stock': 15,
        'Maximum_Stock': 300,
        'Batch_Number': 'BATCH-B202',
        'Expiry_Date': '2026-08-31',
        'Description': 'Broad spectrum antibiotic capsules'
      },
      {
        'Name': 'Cough Syrup 100ml',
        'SKU': 'COUGH100',
        'Barcode': '8901234567892',
        'HSN_Code': '300490',
        'GST_Rate': 18,
        'Purchase_Price': 35.00,
        'Selling_Price': 75.00,
        'MRP': 80.00,
        'Opening_Stock': 40,
        'Minimum_Stock': 10,
        'Maximum_Stock': 200,
        'Batch_Number': 'BATCH-C303',
        'Expiry_Date': '2026-11-30',
        'Description': 'Herbal cough syrup for adults'
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Products_Template');

    if (format.toLowerCase() === 'xlsx' || format.toLowerCase() === 'excel') {
      const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=products_template.xlsx');
      return res.status(200).send(buffer);
    }

    const csvData = XLSX.utils.sheet_to_csv(worksheet);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=products_template.csv');
    return res.status(200).send(csvData);
  } catch (error) {
    next(error);
  }
};

// Helper: Safely parse Excel/CSV dates into a valid JavaScript Date or null
const parseExcelDate = (val) => {
  if (!val && val !== 0) return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }

  // Handle Excel numeric serial dates (e.g. 46752)
  if (typeof val === 'number' || (!isNaN(val) && !isNaN(parseFloat(val)) && typeof val === 'string' && /^\d+(\.\d+)?$/.test(val.trim()))) {
    const num = typeof val === 'number' ? val : parseFloat(val);
    if (num > 1000 && num < 100000) {
      // Excel base date 1899-12-30
      const d = new Date(Math.round((num - 25569) * 86400 * 1000));
      return isNaN(d.getTime()) ? null : d;
    }
  }

  const str = String(val).trim();
  if (!str) return null;

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (standard in India/Europe)
  const ddmmyyyy = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (ddmmyyyy) {
    const day = parseInt(ddmmyyyy[1], 10);
    const month = parseInt(ddmmyyyy[2], 10) - 1;
    const year = parseInt(ddmmyyyy[3], 10);
    const d = new Date(Date.UTC(year, month, day));
    return isNaN(d.getTime()) ? null : d;
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const yyyymmdd = str.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (yyyymmdd) {
    const year = parseInt(yyyymmdd[1], 10);
    const month = parseInt(yyyymmdd[2], 10) - 1;
    const day = parseInt(yyyymmdd[3], 10);
    const d = new Date(Date.UTC(year, month, day));
    return isNaN(d.getTime()) ? null : d;
  }

  // MM/YYYY or MM-YYYY (common on medicine strips) -> set to last day of month
  const mmyyyy = str.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (mmyyyy) {
    const month = parseInt(mmyyyy[1], 10);
    const year = parseInt(mmyyyy[2], 10);
    const d = new Date(Date.UTC(year, month, 0));
    return isNaN(d.getTime()) ? null : d;
  }

  // Fallback to standard Date parsing if valid
  const fallback = new Date(str);
  if (!isNaN(fallback.getTime())) {
    return fallback;
  }

  return null;
};

// Helper: Safely parse numbers from Excel, stripping currency symbols and commas
const parseNumber = (val, defaultVal = 0) => {
  if (val === null || val === undefined || val === '') return defaultVal;
  if (typeof val === 'number') return isNaN(val) ? defaultVal : val;
  const cleaned = String(val).replace(/[₹$€£\s,]/g, '').trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? defaultVal : num;
};

const normalizeImportKey = (key = '') => {
  return String(key || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
};

const getRowValue = (row, aliases = []) => {
  for (const alias of aliases) {
    const normalizedAlias = normalizeImportKey(alias);
    const value = row[normalizedAlias];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return value;
    }
  }
  return '';
};

// Import Products from CSV or Excel file (.xlsx, .xls, .xlse, .csv)
export const importProductsCsv = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business');

    if (!req.file || !req.file.buffer) {
      throw new ApiError(400, 'Please upload an Excel (.xlsx, .xls, .xlse) or CSV file');
    }

    const { default: XLSX } = await import('xlsx');
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });

    // Locate first non-empty sheet
    let worksheet = null;
    for (const sheetName of workbook.SheetNames) {
      if (workbook.Sheets[sheetName] && workbook.Sheets[sheetName]['!ref']) {
        worksheet = workbook.Sheets[sheetName];
        break;
      }
    }

    if (!worksheet) {
      throw new ApiError(400, 'Uploaded spreadsheet is empty or has no readable sheets');
    }

    // Convert sheet to 2D array to locate the actual header row
    const rawMatrix = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '', blankrows: false });
    if (!rawMatrix || rawMatrix.length === 0) {
      throw new ApiError(400, 'Uploaded spreadsheet is empty');
    }

    // Keywords used to detect which row contains table headers
    const headerKeywords = [
      'name', 'product', 'item', 'medicine', 'sku', 'code', 'barcode',
      'price', 'rate', 'cost', 'mrp', 'stock', 'qty', 'quantity', 'batch', 'expiry', 'hsn'
    ];

    let headerIndex = 0;
    for (let i = 0; i < Math.min(rawMatrix.length, 10); i++) {
      const row = rawMatrix[i];
      if (!Array.isArray(row)) continue;
      const matchCount = row.filter((cell) => {
        const text = String(cell || '').toLowerCase().replace(/[\s_-]/g, '');
        return headerKeywords.some((kw) => text.includes(kw));
      }).length;

      if (matchCount >= 2) {
        headerIndex = i;
        break;
      }
    }

    const headers = (rawMatrix[headerIndex] || []).map((h) => String(h || '').trim());
    const dataRows = [];

    for (let i = headerIndex + 1; i < rawMatrix.length; i++) {
      const rowArr = rawMatrix[i];
      if (!rowArr || !Array.isArray(rowArr)) continue;
      const hasContent = rowArr.some((c) => c !== null && c !== undefined && String(c).trim() !== '');
      if (!hasContent) continue;

      const rowObj = {};
      headers.forEach((h, idx) => {
        if (h) {
          rowObj[h] = rowArr[idx] !== undefined ? rowArr[idx] : '';
        }
      });
      dataRows.push(rowObj);
    }

    if (dataRows.length === 0) {
      throw new ApiError(400, 'No product rows found in the uploaded file');
    }

    let importedCount = 0;
    let skippedCount = 0;
    const errors = [];
    const validProducts = [];
    const duplicateSkusInFile = new Set();

    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i];
      const rowNum = i + 2 + headerIndex;

      const normalized = {};
      for (const [key, val] of Object.entries(row)) {
        normalized[normalizeImportKey(key)] = typeof val === 'string' ? val.trim() : val;
      }

      const name = getRowValue(normalized, [
        'name', 'productname', 'itemname', 'item', 'medicine', 'medicinename',
        'product', 'title', 'drugname'
      ]);

      let sku = getRowValue(normalized, [
        'sku', 'productcode', 'itemcode', 'code', 'itemno', 'itemnumber',
        'productid', 'skucode'
      ]);

      const barcode = getRowValue(normalized, [
        'barcode', 'barcodeean', 'bar_code', 'ean', 'upc'
      ]);

      const hsnCode = getRowValue(normalized, ['hsncode', 'hsn', 'hsn_code']);

      const gstRate = parseNumber(getRowValue(normalized, ['gstrate', 'gst', 'tax', 'taxrate']) || 0, 0);

      let sellingPrice = parseNumber(
        getRowValue(normalized, ['sellingprice', 'salesprice', 'price', 'saleprice', 'selling', 'rate']) || 0,
        0
      );

      const mrp = parseNumber(
        getRowValue(normalized, ['mrp', 'maximumretailprice', 'retailprice']) || sellingPrice,
        sellingPrice
      );

      if (!sellingPrice && mrp) {
        sellingPrice = mrp;
      }

      let purchasePrice = parseNumber(
        getRowValue(normalized, ['purchaseprice', 'costprice', 'buyprice', 'purchase', 'cost', 'buyingprice']) || 0,
        0
      );

      if (!purchasePrice && sellingPrice) {
        purchasePrice = sellingPrice;
      }

      const openingStock = parseNumber(
        getRowValue(normalized, ['openingstock', 'qty', 'quantity', 'stock', 'initialstock', 'openingqty', 'opstock']) || 0,
        0
      );

      const minimumStock = parseNumber(
        getRowValue(normalized, ['minimumstock', 'minstock', 'minqty', 'reorderlevel']) || 0,
        0
      );

      const maximumStock = parseNumber(
        getRowValue(normalized, ['maximumstock', 'maxstock', 'maxqty']) || 0,
        0
      );

      const batchNumber = getRowValue(normalized, ['batchnumber', 'batch', 'batchno', 'lot', 'lotno']);

      const expiryDateRaw = getRowValue(normalized, ['expirydate', 'expiry', 'expdate', 'exp']) || null;
      const parsedExpiryDate = parseExcelDate(expiryDateRaw);

      const description = getRowValue(normalized, ['description', 'desc', 'details', 'notes']);

      if (!name) {
        errors.push(`Row ${rowNum}: Missing Product Name`);
        skippedCount++;
        continue;
      }
      if (!Number.isFinite(openingStock) || openingStock < 0) {
        errors.push(`Row ${rowNum}: Opening stock must be a non-negative number. Skipped.`);
        skippedCount++;
        continue;
      }

      // Auto-generate fallback unique SKU if not provided
      if (!sku) {
        const cleanName = String(name).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4) || 'ITEM';
        const randomHex = Math.random().toString(36).substring(2, 6).toUpperCase();
        sku = `${cleanName}-${Date.now().toString(36).toUpperCase()}-${randomHex}`;
      } else {
        sku = String(sku).trim();
      }

      const skuKey = sku.toLowerCase();
      if (duplicateSkusInFile.has(skuKey)) {
        errors.push(`Row ${rowNum}: SKU "${sku}" is duplicated within the uploaded file. Skipped.`);
        skippedCount++;
        continue;
      }
      duplicateSkusInFile.add(skuKey);

      validProducts.push({
        businessId,
        name,
        sku,
        barcode,
        hsnCode,
        gstRate,
        purchasePrice,
        sellingPrice,
        mrp,
        openingStock,
        currentStock: 0,
        minimumStock,
        maximumStock,
        description,
        ...(batchNumber ? { batchNumber: [String(batchNumber).trim()] } : {}),
        ...(parsedExpiryDate ? { expiryDate: parsedExpiryDate } : {})
      });
    }

    if (validProducts.length === 0) {
      return res.status(200).json(new ApiResponse(200, {
        totalRows: dataRows.length,
        importedCount: 0,
        skippedCount: dataRows.length,
        errors: errors.slice(0, 50)
      }, 'No valid products were imported.'));
    }

    const existingProducts = await Product.find({
      businessId,
      sku: { $in: validProducts.map((product) => product.sku) }
    }).select('sku name').lean();

    const existingSkuMap = new Map(existingProducts.map((product) => [product.sku.toLowerCase(), product.name]));

    const readyProducts = [];
    for (const product of validProducts) {
      if (existingSkuMap.has(product.sku.toLowerCase())) {
        errors.push(`SKU "${product.sku}" already exists for product "${existingSkuMap.get(product.sku.toLowerCase())}". Skipped.`);
        skippedCount++;
        continue;
      }

      readyProducts.push(product);
    }

    if (readyProducts.length > 0) {
      const createdProducts = await Product.insertMany(readyProducts, { ordered: false });

      for (const product of createdProducts) {
        const openingStock = Number(product.openingStock) || 0;
        if (openingStock <= 0) continue;
        try {
          await applyStockChangeAcrossGodowns({
            businessId,
            userId: req.user._id,
            productId: product._id,
            quantityChange: openingStock,
            type: 'OPENING',
            reference: 'BULK_IMPORT',
            notes: 'Bulk spreadsheet opening stock import'
          });
        } catch (stockError) {
          errors.push(`Opening stock for "${product.name}" could not be applied: ${stockError.message}`);
        }
      }

      importedCount = createdProducts.length;
    }

    res.status(200).json(new ApiResponse(200, {
      totalRows: dataRows.length,
      importedCount,
      skippedCount: skippedCount + (dataRows.length - importedCount - skippedCount),
      errors: errors.slice(0, 50)
    }, `Bulk import complete: ${importedCount} product(s) added successfully, ${skippedCount} skipped.`));
  } catch (error) {
    next(error);
  }
};