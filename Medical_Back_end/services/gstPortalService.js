import crypto from 'crypto';
import { ApiError } from '../utils/apiError.js';

const getPortalConfig = () => {
  const mode = (process.env.GST_PORTAL_MODE || 'local').trim().toLowerCase();
  const baseUrl = (process.env.GST_PORTAL_BASE_URL || '').trim().replace(/\/$/, '');
  const clientId = (process.env.GST_PORTAL_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GST_PORTAL_CLIENT_SECRET || '').trim();
  const username = (process.env.GST_PORTAL_USERNAME || '').trim();
  const password = (process.env.GST_PORTAL_PASSWORD || '').trim();
  const gstin = (process.env.GST_PORTAL_GSTIN || '').trim();

  const liveConfigured = Boolean(baseUrl && clientId && clientSecret);
  const effectiveMode = mode === 'live' ? 'live' : 'local';

  return {
    mode: effectiveMode,
    baseUrl,
    clientId,
    clientSecret,
    username,
    password,
    gstin,
    liveConfigured
  };
};

export const getGstPortalStatus = () => {
  const cfg = getPortalConfig();
  return {
    mode: cfg.mode,
    liveConfigured: cfg.liveConfigured,
    gstinConfigured: Boolean(cfg.gstin)
  };
};

const callGstPortal = async (endpoint, payload, cfg) => {
  if (!cfg.liveConfigured) {
    throw new ApiError(
      503,
      'Live GST portal mode is enabled but GST_PORTAL_BASE_URL, GST_PORTAL_CLIENT_ID, or GST_PORTAL_CLIENT_SECRET is missing.'
    );
  }

  const response = await fetch(`${cfg.baseUrl}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'client_id': cfg.clientId,
      'client_secret': cfg.clientSecret,
      ...(cfg.gstin ? { gstin: cfg.gstin } : {}),
      ...(cfg.username ? { username: cfg.username } : {}),
      ...(cfg.password ? { password: cfg.password } : {})
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status || 502, data?.message || data?.error || 'GST portal request failed');
  }
  return data;
};

export const requestEInvoice = async ({ sale, business, baseUrl }) => {
  const cfg = getPortalConfig();
  const sellerGstin = business?.gstin || cfg.gstin || '27AAAAA0000A1Z5';

  if (cfg.mode === 'live') {
    const portalRes = await callGstPortal('/e-invoice', {
      sellerGstin,
      buyerGstin: sale.customerGstin || '',
      invoiceNumber: sale.invoiceNumber,
      invoiceDate: sale.invoiceDate,
      grandTotal: sale.grandTotal,
      totalTax: sale.totalTax,
      items: sale.items
    }, cfg);

    return {
      mode: 'live',
      irn: portalRes.irn || portalRes.Irn,
      ackNo: String(portalRes.ackNo || portalRes.AckNo || ''),
      ackDate: portalRes.ackDate || portalRes.AckDt ? new Date(portalRes.ackDate || portalRes.AckDt) : new Date(),
      signedQRCode: portalRes.signedQRCode || portalRes.SignedQRCode || `${baseUrl}/sales/${sale._id}`
    };
  }

  const rawData = `${sellerGstin}${sale.invoiceNumber}${sale.invoiceDate.toISOString()}`;
  const irn = crypto.createHash('sha256').update(rawData).digest('hex');
  const ackNo = `${Date.now()}`.slice(-10);
  const ackDate = new Date();
  const qrPayload = `GSTIN:${sellerGstin}|INV:${sale.invoiceNumber}|DT:${ackDate.toISOString().split('T')[0]}|VAL:${sale.grandTotal}|IRN:${irn}`;

  return {
    mode: 'local',
    irn,
    ackNo,
    ackDate,
    signedQRCode: `${baseUrl}/sales/${sale._id}?qr=${encodeURIComponent(qrPayload)}`
  };
};

export const requestCancelEInvoice = async ({ sale, reason = 'Cancelled by user' }) => {
  const cfg = getPortalConfig();
  if (cfg.mode === 'live') {
    await callGstPortal('/e-invoice/cancel', {
      irn: sale.irn,
      cancelReason: reason
    }, cfg);
  }
  return { mode: cfg.mode };
};

export const requestEWayBill = async ({ sale, transporterId, transporterName, vehicleNumber, distanceKm }) => {
  const cfg = getPortalConfig();
  const parsedDistance = Math.max(1, Number(distanceKm) || 100);

  if (cfg.mode === 'live') {
    const portalRes = await callGstPortal('/eway-bill', {
      irn: sale.irn || '',
      invoiceNumber: sale.invoiceNumber,
      transporterId: transporterId || '',
      transporterName: transporterName || '',
      vehicleNumber: vehicleNumber || '',
      distanceKm: parsedDistance,
      grandTotal: sale.grandTotal
    }, cfg);

    return {
      mode: 'live',
      ewayBillNo: String(portalRes.ewayBillNo || portalRes.ewbNo || ''),
      ewayBillDate: portalRes.ewayBillDate ? new Date(portalRes.ewayBillDate) : new Date(),
      validUntil: portalRes.validUntil ? new Date(portalRes.validUntil) : new Date()
    };
  }

  const ewayBillNo = `EWB${Date.now()}`.slice(0, 15);
  const validUntil = new Date();
  validUntil.setDate(validUntil.getDate() + Math.max(1, Math.ceil(parsedDistance / 200)));

  return {
    mode: 'local',
    ewayBillNo,
    ewayBillDate: new Date(),
    validUntil
  };
};

export const requestCancelEWayBill = async ({ sale, reason = 'Cancelled by user' }) => {
  const cfg = getPortalConfig();
  if (cfg.mode === 'live') {
    await callGstPortal('/eway-bill/cancel', {
      ewayBillNo: sale.ewayBillNo,
      cancelReason: reason
    }, cfg);
  }
  return { mode: cfg.mode };
};
