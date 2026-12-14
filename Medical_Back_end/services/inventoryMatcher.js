import mongoose from 'mongoose';
import Product from '../models/Product.js';

const DOSAGE_FORM_ALIASES = {
  tab: 'tablet',
  tabs: 'tablet',
  tablet: 'tablet',
  tablets: 'tablet',
  cap: 'capsule',
  caps: 'capsule',
  capsule: 'capsule',
  capsules: 'capsule',
  syp: 'syrup',
  syrup: 'syrup',
  syrups: 'syrup',
  susp: 'suspension',
  suspension: 'suspension',
  inj: 'injection',
  injection: 'injection',
  injections: 'injection',
  cream: 'cream',
  ointment: 'ointment',
  gel: 'gel',
  drop: 'drops',
  drops: 'drops',
  inhaler: 'inhaler',
  spray: 'spray',
  powder: 'powder',
  sachet: 'sachet',
  sachets: 'sachet',
  solution: 'solution',
  lotion: 'lotion'
};

const QUERY_STOP_WORDS = new Set([
  'what', 'which', 'when', 'where', 'why', 'how', 'is', 'are', 'was', 'were', 'do', 'does', 'did',
  'have', 'has', 'the', 'a', 'an', 'of', 'in', 'on', 'for', 'to', 'my', 'our', 'your', 'this',
  'that', 'it', 'its', 'shop', 'store', 'pharmacy', 'medical', 'inventory', 'stock', 'available',
  'availability', 'price', 'selling', 'mrp', 'rate', 'cost', 'expiry', 'expire', 'expires',
  'expired', 'date', 'batch', 'number', 'no', 'details', 'detail', 'medicine', 'drug', 'product',
  'units', 'unit', 'much', 'many', 'tell', 'me', 'show', 'check', 'give', 'please', 'currently',
  'ka', 'ki', 'ke', 'kya', 'hai', 'kitna', 'kitni', 'dukan', 'mein', 'me', 'bhav', 'kimat',
  'rate', 'chi', 'che', 'ahe', 'kiti', 'dukanat', 'shillak', 'bhav', 'maari', 'dukaan', 'ma',
  'chhe', 'ketlu', 'en', 'kadaiyil', 'vilai', 'irukka'
]);

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeSpaces = (value = '') => String(value).replace(/\s+/g, ' ').trim();

export const parseProductAttributes = (rawText = '') => {
  const normalized = normalizeSpaces(rawText.toLowerCase());

  // Extract explicit unit-based strengths like "500 mg" -> "500mg"
  const unitStrengthRegex = /\b(\d+(?:\.\d+)?)\s*(mg|mcg|g|gm|ml|l|iu|%)(?:\/(\d+(?:\.\d+)?)\s*(mg|mcg|g|gm|ml))?\b/gi;
  const strengths = [];
  const strengthNumbers = [];

  let match;
  while ((match = unitStrengthRegex.exec(normalized)) !== null) {
    const primary = `${match[1]}${match[2].toLowerCase()}`;
    const full = match[3] && match[4] ? `${primary}/${match[3]}${match[4].toLowerCase()}` : primary;
    strengths.push(full);
    strengthNumbers.push(match[1]);
  }

  // Split tokens and detect dosage form + standalone numeric strengths (e.g. "Dolo 650")
  const rawTokens = normalized.split(/[\s,?.!;:()[\]{}"'/\\+-]+/).filter(Boolean);
  let dosageForm = '';
  const coreTokens = [];

  for (const token of rawTokens) {
    if (DOSAGE_FORM_ALIASES[token]) {
      if (!dosageForm) dosageForm = DOSAGE_FORM_ALIASES[token];
      continue;
    }

    // Skip already captured unit-strength tokens
    if (/^\d+(?:\.\d+)?(mg|mcg|g|gm|ml|l|iu|%)$/i.test(token)) {
      continue;
    }

    // Standalone number like "650" in "Dolo 650"
    if (/^\d+(?:\.\d+)?$/.test(token)) {
      if (!strengthNumbers.includes(token)) {
        strengthNumbers.push(token);
      }
      continue;
    }

    if (token.length >= 2 && !QUERY_STOP_WORDS.has(token)) {
      coreTokens.push(token);
    }
  }

  return {
    normalized,
    strengths: [...new Set(strengths)],
    strengthNumbers: [...new Set(strengthNumbers)],
    dosageForm,
    coreTokens: [...new Set(coreTokens)]
  };
};

export const scoreExactProductCandidate = (queryAttrs, product, explicitBrand = '') => {
  const nameText = product?.name || '';
  const brandText = product?.brandId?.name || '';
  const unitText = product?.unitId?.name || product?.unitId?.shortName || '';
  const combinedText = `${nameText} ${brandText}`.trim();
  const candidateAttrs = parseProductAttributes(combinedText);
  const candidateTokensSet = new Set(candidateAttrs.coreTokens);

  // 1. Direct SKU / barcode exact match
  if (
    queryAttrs.normalized &&
    ((product?.sku && product.sku.toLowerCase() === queryAttrs.normalized) ||
      (product?.barcode && product.barcode.toLowerCase() === queryAttrs.normalized))
  ) {
    return 1000;
  }

  // Must have at least one core token or strength to match
  if (queryAttrs.coreTokens.length === 0) {
    return -1;
  }

  // 2. Every core token from the user query must match the product name or brand
  for (const token of queryAttrs.coreTokens) {
    const exactToken = candidateTokensSet.has(token);
    const prefixOrPrefixMatch = [...candidateTokensSet].some(
      (ct) => ct === token || (token.length >= 4 && ct.startsWith(token))
    );
    if (!exactToken && !prefixOrPrefixMatch) {
      return -1;
    }
  }

  // 3. Explicit brand check (never treat a generic without the requested brand as an exact brand match)
  if (explicitBrand && explicitBrand.trim()) {
    const brandTokens = parseProductAttributes(explicitBrand).coreTokens;
    for (const bt of brandTokens) {
      if (!candidateTokensSet.has(bt)) {
        return -1;
      }
    }
  }

  // 4. Strength match check
  if (queryAttrs.strengths.length > 0) {
    const hasExactStrength = queryAttrs.strengths.every((qs) => {
      if (candidateAttrs.strengths.includes(qs)) return true;
      // Fallback only if candidate didn't specify a unit (e.g. "Dolo 650" vs "Dolo 650mg")
      if (candidateAttrs.strengths.length === 0) {
        const qsNum = qs.match(/^(\d+(?:\.\d+)?)/)?.[1];
        return Boolean(qsNum && candidateAttrs.strengthNumbers.includes(qsNum));
      }
      return false;
    });
    if (!hasExactStrength) return -1;

    // Reject if candidate has extra conflicting strengths (e.g. query 500mg vs candidate 500mg/650mg)
    const conflictingNumber = candidateAttrs.strengthNumbers.some(
      (cn) => !queryAttrs.strengthNumbers.includes(cn)
    );
    if (conflictingNumber) {
      return -1;
    }
  } else if (queryAttrs.strengthNumbers.length > 0) {
    const hasNumberMatch = queryAttrs.strengthNumbers.every((qn) =>
      candidateAttrs.strengthNumbers.includes(qn)
    );
    if (!hasNumberMatch) return -1;
  }

  // 5. Dosage form check
  if (queryAttrs.dosageForm) {
    const candidateForm =
      candidateAttrs.dosageForm || DOSAGE_FORM_ALIASES[unitText.toLowerCase()] || '';
    if (candidateForm !== queryAttrs.dosageForm) {
      return -1;
    }
  }

  // Compute ranking score
  let score = 100;
  if (candidateAttrs.normalized === queryAttrs.normalized) {
    score += 500;
  }
  if (nameText.toLowerCase() === queryAttrs.normalized) {
    score += 300;
  }
  // Prefer exact core-token match with no extra combination ingredients
  const extraTokens = Math.max(0, candidateAttrs.coreTokens.length - queryAttrs.coreTokens.length);
  if (extraTokens === 0) {
    score += 200;
  } else {
    score -= extraTokens * 25;
  }

  if (queryAttrs.strengths.length > 0) score += 50;
  if (queryAttrs.dosageForm) score += 40;

  return score;
};

export const matchExactProductsFromList = (
  products = [],
  { medicineQuery = '', brandName = '', strength = '', dosageForm = '' } = {}
) => {
  const combinedQuery = normalizeSpaces(
    [
      medicineQuery,
      strength && !medicineQuery.toLowerCase().includes(strength.toLowerCase()) ? strength : '',
      dosageForm && !medicineQuery.toLowerCase().includes(dosageForm.toLowerCase()) ? dosageForm : ''
    ]
      .filter(Boolean)
      .join(' ')
  );

  const queryAttrs = parseProductAttributes(combinedQuery);
  if (queryAttrs.coreTokens.length === 0 && !queryAttrs.normalized) {
    return [];
  }

  const scored = products
    .map((product) => ({
      product,
      score: scoreExactProductCandidate(queryAttrs, product, brandName)
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return [];

  const topScore = scored[0].score;
  if (topScore >= 500) {
    return scored.filter((s) => s.score >= 500).map((s) => s.product);
  }
  if (topScore >= 300) {
    return scored.filter((s) => s.score >= 300).slice(0, 3).map((s) => s.product);
  }

  return scored.slice(0, 3).map((s) => s.product);
};

export const findExactInventoryMatches = async ({
  businessId,
  medicineQuery = '',
  brandName = '',
  strength = '',
  dosageForm = ''
}) => {
  if (!businessId || !mongoose.Types.ObjectId.isValid(businessId)) {
    return [];
  }

  const queryAttrs = parseProductAttributes(medicineQuery);
  if (queryAttrs.coreTokens.length === 0) {
    return [];
  }

  const regexConditions = queryAttrs.coreTokens.flatMap((token) => {
    const pattern = new RegExp(escapeRegex(token), 'i');
    return [{ name: pattern }, { sku: pattern }, { barcode: pattern }];
  });

  const candidates = await Product.find({
    businessId,
    $or: regexConditions
  })
    .select(
      'name sku barcode mrp sellingPrice wholesalePrice currentStock minimumStock expiryDate batchNumber gstRate hsnCode categoryId brandId unitId'
    )
    .populate('categoryId', 'name')
    .populate('brandId', 'name')
    .populate('unitId', 'name shortName')
    .limit(25)
    .lean();

  const matched = matchExactProductsFromList(candidates, {
    medicineQuery,
    brandName,
    strength,
    dosageForm
  });

  return matched.map((item) => ({
    id: String(item._id),
    name: item.name,
    sku: item.sku,
    brand: item.brandId?.name || '',
    category: item.categoryId?.name || '',
    unit: item.unitId?.shortName || item.unitId?.name || 'units',
    currentStock: Number(item.currentStock || 0),
    minimumStock: Number(item.minimumStock || 0),
    mrp: Number(item.mrp || 0),
    sellingPrice: Number(item.sellingPrice || 0),
    batchNumber: Array.isArray(item.batchNumber) ? item.batchNumber.filter(Boolean) : [],
    expiryDate: item.expiryDate ? new Date(item.expiryDate).toISOString().split('T')[0] : null
  }));
};

export const formatExpiryDate = (isoDate) => {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(parsed);
};

export const formatInventoryAnswer = ({
  intent,
  queryLabel = '',
  matches = [],
  priceType = 'selling'
}) => {
  const displayLabel = queryLabel || 'that product';

  if (!matches || matches.length === 0) {
    return `No exact match for "${displayLabel}" was found in your shop inventory.`;
  }

  if (intent === 'inventory_price') {
    if (matches.length === 1) {
      const p = matches[0];
      if (priceType === 'mrp') {
        return `The MRP of ${p.name} is ₹${p.mrp}.`;
      }
      if (priceType === 'both') {
        return `The selling price of ${p.name} is ₹${p.sellingPrice} (MRP: ₹${p.mrp}).`;
      }
      return `The selling price of ${p.name} is ₹${p.sellingPrice}.`;
    }
    const items = matches
      .map((p) =>
        priceType === 'mrp'
          ? `${p.name}: MRP ₹${p.mrp}`
          : `${p.name}: ₹${p.sellingPrice}`
      )
      .join('; ');
    return `Multiple matching products found in your shop: ${items}.`;
  }

  if (intent === 'inventory_availability') {
    if (matches.length === 1) {
      const p = matches[0];
      const unitLabel = p.unit || 'units';
      if (p.currentStock > 0) {
        return `Yes, ${p.name} is available. Current stock: ${p.currentStock} ${unitLabel}.`;
      }
      return `No, ${p.name} is currently out of stock (0 ${unitLabel}).`;
    }
    const items = matches
      .map((p) => `${p.name}: ${p.currentStock > 0 ? `${p.currentStock} ${p.unit || 'units'} available` : 'out of stock'}`)
      .join('; ');
    return `Multiple matching products found in your shop: ${items}.`;
  }

  if (intent === 'inventory_expiry') {
    if (matches.length === 1) {
      const p = matches[0];
      const formatted = formatExpiryDate(p.expiryDate);
      if (!formatted) {
        return `No expiry date is recorded for ${p.name} in your shop inventory.`;
      }
      return `The expiry date of ${p.name} is ${formatted}.`;
    }
    const items = matches
      .map((p) => `${p.name}: ${formatExpiryDate(p.expiryDate) || 'not recorded'}`)
      .join('; ');
    return `Expiry dates for matching products: ${items}.`;
  }

  if (intent === 'inventory_batch') {
    if (matches.length === 1) {
      const p = matches[0];
      if (!p.batchNumber || p.batchNumber.length === 0) {
        return `No batch number is recorded for ${p.name} in your shop inventory.`;
      }
      return `The batch number of ${p.name} is ${p.batchNumber.join(', ')}.`;
    }
    const items = matches
      .map((p) => `${p.name}: ${p.batchNumber?.length ? p.batchNumber.join(', ') : 'not recorded'}`)
      .join('; ');
    return `Batch numbers for matching products: ${items}.`;
  }

  // inventory_details
  return matches
    .map((p) => {
      const parts = [
        `${p.name}`,
        `Stock: ${p.currentStock} ${p.unit || 'units'}`,
        `Selling Price: ₹${p.sellingPrice}`,
        `MRP: ₹${p.mrp}`
      ];
      const expiry = formatExpiryDate(p.expiryDate);
      if (expiry) parts.push(`Expiry: ${expiry}`);
      if (p.batchNumber?.length) parts.push(`Batch: ${p.batchNumber.join(', ')}`);
      return parts.join(' | ');
    })
    .join('\n');
};
