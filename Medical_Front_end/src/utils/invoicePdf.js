import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const formatCurrency = (val) => `Rs. ${Number(val || 0).toFixed(2)}`;

const getShopDisplay = (business) => ({
  name: business?.medicalName || business?.businessName || 'Medicare Pharmacy',
  address: [business?.address, business?.city, business?.state, business?.pincode]
    .filter(Boolean)
    .join(', '),
  mobile: business?.mobile || '',
  email: business?.email || '',
  gstin: business?.gstin || '',
  terms: business?.termsAndConditions || ''
});

const downloadA4InvoicePdf = (sale, business) => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const shop = getShopDisplay(business);
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 14;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(17, 24, 39);
  doc.text(shop.name, 14, y);

  doc.setFontSize(14);
  doc.setTextColor(37, 99, 235);
  doc.text('TAX INVOICE', pageWidth - 14, y, { align: 'right' });

  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  if (shop.address) {
    const wrapped = doc.splitTextToSize(shop.address, 110);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4;
  }
  if (shop.mobile || shop.gstin) {
    const contactLine = [
      shop.mobile ? `Mob: ${shop.mobile}` : '',
      shop.gstin ? `GSTIN: ${shop.gstin}` : ''
    ].filter(Boolean).join('  |  ');
    doc.text(contactLine, 14, y);
    y += 4;
  }

  // Right-side invoice meta
  const formattedDate = new Date(sale.invoiceDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 24, 39);
  doc.text(`Invoice #: ${sale.invoiceNumber}`, pageWidth - 14, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text(`Date: ${formattedDate}`, pageWidth - 14, 25, { align: 'right' });
  doc.text(`Status: ${String(sale.status || 'active').toUpperCase()}`, pageWidth - 14, 30, { align: 'right' });

  y = Math.max(y + 4, 38);
  doc.setDrawColor(229, 231, 235);
  doc.line(14, y, pageWidth - 14, y);
  y += 6;

  // Customer Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text('PATIENT / CUSTOMER', 14, y);
  if (sale.doctorName) {
    doc.text('PRESCRIBED BY', pageWidth - 14, y, { align: 'right' });
  }
  y += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(sale.customerName || 'Walk-in Customer', 14, y);
  if (sale.doctorName) {
    doc.text(sale.doctorName, pageWidth - 14, y, { align: 'right' });
  }
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  const custMobile = sale.customerMobile || sale.customerId?.mobile;
  const custEmail = sale.customerEmail || sale.customerId?.email;
  const custMeta = [
    custMobile ? `Mob: ${custMobile}` : '',
    custEmail ? `Email: ${custEmail}` : '',
    sale.customerGstin ? `GSTIN: ${sale.customerGstin}` : ''
  ].filter(Boolean).join('  |  ');
  if (custMeta) {
    doc.text(custMeta, 14, y);
    y += 5;
  }

  y += 2;

  // Items table
  autoTable(doc, {
    startY: y,
    head: [['#', 'Description', 'HSN', 'Qty', 'Rate', 'Disc%', 'GST%', 'Amount']],
    body: (sale.items || []).map((item, idx) => [
      idx + 1,
      `${item.name}${item.sku ? `\n(${item.sku})` : ''}`,
      item.hsnCode || '-',
      `${item.quantity} ${item.unit || ''}`.trim(),
      Number(item.rate || 0).toFixed(2),
      `${Number(item.discount || 0)}%`,
      `${Number(item.gstRate || 0)}%`,
      Number(item.total || 0).toFixed(2)
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [31, 41, 55] },
    headStyles: { fillColor: [31, 41, 55], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'right', cellWidth: 18 },
      4: { halign: 'right', cellWidth: 20 },
      5: { halign: 'right', cellWidth: 14 },
      6: { halign: 'right', cellWidth: 14 },
      7: { halign: 'right', cellWidth: 24, fontStyle: 'bold' }
    },
    margin: { left: 14, right: 14 }
  });

  let finalY = (doc.lastAutoTable?.finalY || y) + 6;
  if (finalY > 250) {
    doc.addPage();
    finalY = 16;
  }

  // Summary block on right
  const summaryXLabel = pageWidth - 78;
  const summaryXVal = pageWidth - 14;
  const summaryRows = [
    ['Sub Total', formatCurrency(sale.subTotal)],
    ...(sale.totalDiscount > 0 ? [['Discount', `-${formatCurrency(sale.totalDiscount)}`]] : []),
    ...(sale.totalCgst > 0 ? [['CGST', formatCurrency(sale.totalCgst)]] : []),
    ...(sale.totalSgst > 0 ? [['SGST', formatCurrency(sale.totalSgst)]] : []),
    ...(sale.totalIgst > 0 ? [['IGST', formatCurrency(sale.totalIgst)]] : []),
    ...(sale.roundOff ? [['Round Off', formatCurrency(sale.roundOff)]] : [])
  ];

  doc.setFontSize(9);
  summaryRows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(75, 85, 99);
    doc.text(label, summaryXLabel, finalY);
    doc.text(val, summaryXVal, finalY, { align: 'right' });
    finalY += 5;
  });

  doc.setDrawColor(209, 213, 219);
  doc.line(summaryXLabel, finalY - 1.5, summaryXVal, finalY - 1.5);
  finalY += 3;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text('Grand Total', summaryXLabel, finalY);
  doc.text(formatCurrency(sale.grandTotal), summaryXVal, finalY, { align: 'right' });
  finalY += 5.5;

  doc.setFontSize(9);
  doc.setTextColor(22, 163, 74);
  doc.text('Amount Paid', summaryXLabel, finalY);
  doc.text(formatCurrency(sale.amountPaid), summaryXVal, finalY, { align: 'right' });
  finalY += 5;

  if (sale.amountDue > 0) {
    doc.setTextColor(220, 38, 38);
    doc.text('Amount Due', summaryXLabel, finalY);
    doc.text(formatCurrency(sale.amountDue), summaryXVal, finalY, { align: 'right' });
    finalY += 5;
  }

  // Payments & Notes
  let footerY = finalY + 4;
  if (sale.payments?.length) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(75, 85, 99);
    const paySummary = sale.payments
      .map((p) => `${String(p.mode).toUpperCase()}: ${formatCurrency(p.amount)}${p.reference ? ` (${p.reference})` : ''}`)
      .join('  |  ');
    doc.text(`Payment Modes: ${paySummary}`, 14, footerY);
    footerY += 5;
  }

  if (sale.notes) {
    doc.setFont('helvetica', 'normal');
    doc.text(`Notes: ${sale.notes}`, 14, footerY);
    footerY += 5;
  }

  if (shop.terms) {
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(`Terms: ${shop.terms}`, 14, footerY);
  }

  doc.save(`${sale.invoiceNumber || 'invoice'}.pdf`);
};

const downloadThermalInvoicePdf = (sale, business, widthMm = 80) => {
  const shop = getShopDisplay(business);
  const itemsCount = (sale.items || []).length;
  const estHeight = Math.max(135, 95 + itemsCount * 12);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [widthMm, estHeight] });
  const margin = 4;
  const contentWidth = widthMm - margin * 2;
  const centerX = widthMm / 2;
  let y = 7;

  doc.setFont('courier', 'bold');
  doc.setFontSize(widthMm <= 58 ? 9 : 11);
  doc.text(shop.name, centerX, y, { align: 'center', maxWidth: contentWidth });
  y += 4.5;

  doc.setFont('courier', 'normal');
  doc.setFontSize(widthMm <= 58 ? 6.5 : 7.5);
  if (shop.address) {
    const lines = doc.splitTextToSize(shop.address, contentWidth);
    doc.text(lines, centerX, y, { align: 'center' });
    y += lines.length * 3.2;
  }
  if (shop.mobile) {
    doc.text(`Ph: ${shop.mobile}`, centerX, y, { align: 'center' });
    y += 3.2;
  }
  if (shop.gstin) {
    doc.text(`GSTIN: ${shop.gstin}`, centerX, y, { align: 'center' });
    y += 3.5;
  }

  doc.text('-'.repeat(widthMm <= 58 ? 32 : 42), centerX, y, { align: 'center' });
  y += 3.8;

  doc.setFont('courier', 'bold');
  doc.text(`INV: ${sale.invoiceNumber}`, margin, y);
  doc.setFont('courier', 'normal');
  doc.text(new Date(sale.invoiceDate).toLocaleDateString('en-IN'), widthMm - margin, y, { align: 'right' });
  y += 3.6;

  doc.text(`Cust: ${sale.customerName || 'Walk-in'}`, margin, y, { maxWidth: contentWidth });
  y += 3.6;
  if (sale.customerMobile) {
    doc.text(`Mob: ${sale.customerMobile}`, margin, y);
    y += 3.6;
  }

  doc.text('-'.repeat(widthMm <= 58 ? 32 : 42), centerX, y, { align: 'center' });
  y += 3.8;

  (sale.items || []).forEach((item) => {
    doc.setFont('courier', 'bold');
    const nameLines = doc.splitTextToSize(item.name, contentWidth);
    doc.text(nameLines, margin, y);
    y += nameLines.length * 3.2;

    doc.setFont('courier', 'normal');
    doc.text(`${item.quantity} x ${Number(item.rate || 0).toFixed(2)}`, margin, y);
    doc.text(Number(item.total || 0).toFixed(2), widthMm - margin, y, { align: 'right' });
    y += 3.8;
  });

  doc.text('-'.repeat(widthMm <= 58 ? 32 : 42), centerX, y, { align: 'center' });
  y += 3.8;

  const printRow = (label, val, bold = false) => {
    doc.setFont('courier', bold ? 'bold' : 'normal');
    doc.text(label, margin, y);
    doc.text(val, widthMm - margin, y, { align: 'right' });
    y += 3.8;
  };

  printRow('Sub Total', Number(sale.subTotal || 0).toFixed(2));
  if (sale.totalDiscount > 0) printRow('Discount', `-${Number(sale.totalDiscount).toFixed(2)}`);
  if (sale.totalTax > 0) printRow('GST', Number(sale.totalTax).toFixed(2));
  if (sale.roundOff) printRow('Round Off', Number(sale.roundOff).toFixed(2));
  printRow('GRAND TOTAL', formatCurrency(sale.grandTotal), true);
  printRow('Paid', formatCurrency(sale.amountPaid));
  if (sale.amountDue > 0) printRow('Due', formatCurrency(sale.amountDue), true);

  y += 2;
  doc.setFont('courier', 'normal');
  doc.text('Thank you! Get well soon.', centerX, y, { align: 'center' });

  doc.save(`${sale.invoiceNumber || 'receipt'}_${widthMm}mm.pdf`);
};

export const downloadInvoicePdf = (sale, business, printFormat = 'a4') => {
  if (!sale) return;
  if (printFormat === 'thermal-58') {
    downloadThermalInvoicePdf(sale, business, 58);
    return;
  }
  if (printFormat === 'thermal-80') {
    downloadThermalInvoicePdf(sale, business, 80);
    return;
  }
  downloadA4InvoicePdf(sale, business);
};
