import Product from '../models/Product.js';
import { adjustStock } from '../services/inventoryService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

// Create Product
export const createProduct = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business');

    const productData = { ...req.body, businessId, currentStock: 0 };
    
    // Check if SKU exists
    const exists = await Product.findOne({ businessId, sku: productData.sku });
    if (exists) throw new ApiError(400, 'Product with this SKU already exists');

    // Create base product
    const product = await Product.create(productData);

    // If opening stock is provided, use inventory service to add it
    if (productData.openingStock && Number(productData.openingStock) > 0) {
      await adjustStock({
        productId: product._id,
        businessId,
        quantityChange: Number(productData.openingStock),
        type: 'OPENING',
        notes: 'Initial opening stock',
        userId: req.user._id
      });
    }

    res.status(201).json(new ApiResponse(201, { product }, 'Product created successfully'));
  } catch (error) {
    next(error);
  }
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

// Update Product (excluding stock)
export const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const businessId = req.user.businessId;

    // Prevent direct current stock manipulation, but allow opening stock to be updated.
    const { currentStock, ...updateData } = req.body;

    const product = await Product.findOneAndUpdate(
      { _id: id, businessId },
      updateData,
      { new: true, runValidators: true }
    );

    if (!product) throw new ApiError(404, 'Product not found');

    res.status(200).json(new ApiResponse(200, { product }, 'Product updated successfully'));
  } catch (error) {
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

// Import Products from CSV or Excel file
export const importProductsCsv = async (req, res, next) => {
  try {
    const businessId = req.user.businessId;
    if (!businessId) throw new ApiError(400, 'User is not linked to a business');

    if (!req.file || !req.file.buffer) {
      throw new ApiError(400, 'Please upload a CSV or Excel (.xlsx) file');
    }

    const { default: XLSX } = await import('xlsx');
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: true });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new ApiError(400, 'Uploaded spreadsheet is empty');
    }

    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: false, blankrows: false });

    if (rawRows.length === 0) {
      throw new ApiError(400, 'No product rows found in the uploaded file');
    }

    const normalizedRows = rawRows.filter((row) => {
      if (!row || typeof row !== 'object') return false;
      return Object.values(row).some((value) => value !== null && value !== undefined && String(value).trim() !== '');
    });

    if (normalizedRows.length === 0) {
      throw new ApiError(400, 'No valid product rows found in the uploaded file');
    }

    let importedCount = 0;
    let skippedCount = 0;
    const errors = [];
    const validProducts = [];
    const duplicateSkusInFile = new Set();

    for (let i = 0; i < normalizedRows.length; i++) {
      const row = normalizedRows[i];
      const rowNum = i + 2;

      const normalized = {};
      for (const [key, val] of Object.entries(row)) {
        const cleanKey = key.toLowerCase().replace(/[\s_-]/g, '');
        normalized[cleanKey] = typeof val === 'string' ? val.trim() : val;
      }

      const name = normalized['name'] || normalized['productname'];
      const sku = normalized['sku'] || normalized['productcode'] || normalized['code'];
      const barcode = normalized['barcode'] || '';
      const hsnCode = normalized['hsncode'] || normalized['hsn'] || '';
      const gstRate = Number.parseFloat(normalized['gstrate'] || normalized['gst'] || 0) || 0;
      const purchasePrice = Number.parseFloat(normalized['purchaseprice'] || normalized['costprice'] || normalized['buyprice'] || 0) || 0;
      const sellingPrice = Number.parseFloat(normalized['sellingprice'] || normalized['salesprice'] || normalized['price'] || 0) || 0;
      const mrp = Number.parseFloat(normalized['mrp'] || sellingPrice) || sellingPrice;
      const openingStock = Number.parseFloat(normalized['openingstock'] || normalized['qty'] || normalized['quantity'] || 0) || 0;
      const minimumStock = Number.parseFloat(normalized['minimumstock'] || normalized['minstock'] || 0) || 0;
      const maximumStock = Number.parseFloat(normalized['maximumstock'] || normalized['maxstock'] || 0) || 0;
      const batchNumber = normalized['batchnumber'] || normalized['batch'] || '';
      const expiryDate = normalized['expirydate'] || normalized['expiry'] || null;
      const description = normalized['description'] || normalized['desc'] || '';

      if (!name) {
        errors.push(`Row ${rowNum}: Missing Product Name`);
        skippedCount++;
        continue;
      }

      if (!sku) {
        errors.push(`Row ${rowNum} ("${name}"): Missing SKU`);
        skippedCount++;
        continue;
      }

      if (duplicateSkusInFile.has(sku)) {
        errors.push(`Row ${rowNum}: SKU "${sku}" is duplicated within the uploaded file. Skipped.`);
        skippedCount++;
        continue;
      }
      duplicateSkusInFile.add(sku);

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
        ...(batchNumber ? { batchNumber: [String(batchNumber)] } : {}),
        ...(expiryDate ? { expiryDate: new Date(expiryDate) } : {})
      });
    }

    if (validProducts.length === 0) {
      return res.status(200).json(new ApiResponse(200, {
        totalRows: normalizedRows.length,
        importedCount: 0,
        skippedCount: normalizedRows.length,
        errors: errors.slice(0, 50)
      }, 'No valid products were imported.'));
    }

    const existingProducts = await Product.find({
      businessId,
      sku: { $in: validProducts.map((product) => product.sku) }
    }).select('sku name').lean();

    const existingSkuMap = new Map(existingProducts.map((product) => [product.sku, product.name]));

    const readyProducts = [];
    for (const product of validProducts) {
      if (existingSkuMap.has(product.sku)) {
        errors.push(`SKU "${product.sku}" already exists for product "${existingSkuMap.get(product.sku)}". Skipped.`);
        skippedCount++;
        continue;
      }

      readyProducts.push(product);
    }

    if (readyProducts.length > 0) {
      const createdProducts = await Product.insertMany(readyProducts, { ordered: false });

      for (const product of createdProducts) {
        if (product.openingStock > 0) {
          await adjustStock({
            productId: product._id,
            businessId,
            quantityChange: product.openingStock,
            type: 'OPENING',
            notes: 'Bulk CSV/Excel opening stock import',
            userId: req.user._id
          });
        }
      }

      importedCount = createdProducts.length;
    }

    res.status(200).json(new ApiResponse(200, {
      totalRows: normalizedRows.length,
      importedCount,
      skippedCount: skippedCount + (normalizedRows.length - importedCount - skippedCount),
      errors: errors.slice(0, 50)
    }, `Bulk import complete: ${importedCount} product(s) added successfully, ${skippedCount} skipped.`));
  } catch (error) {
    next(error);
  }
};
