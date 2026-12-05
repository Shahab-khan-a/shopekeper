import { Sale } from '@/types';
import { getPaymentBreakdown } from '@/utils/payment';

// Receipt print HTML — single source of truth for the thermal receipt.
// Extracted from ReceiptModal so the Bill Saved sheet prints the exact
// same receipt the receipt centre prints. All items always render: the
// HTML flows and paginates, nothing is ever truncated in print.

// Helper to generate a realistic SVG Barcode for HTML printing
export const generateBarcodeSVG = (code: string) => {
  const text = code || 'INV-1001';
  let x = 0;
  const bars: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    const w1 = (charCode % 2) + 1.2;
    const w2 = ((charCode >> 1) % 2) + 1.6;
    const w3 = ((charCode >> 2) % 2) + 1.2;
    bars.push(`<rect x="${x}" y="0" width="${w1}" height="32" fill="#111827" />`);
    x += w1 + 1.5;
    bars.push(`<rect x="${x}" y="0" width="${w2}" height="32" fill="#111827" />`);
    x += w2 + 2;
    bars.push(`<rect x="${x}" y="0" width="${w3}" height="32" fill="#111827" />`);
    x += w3 + 1.5;
  }
  return `
    <div style="display: flex; flex-direction: column; align-items: center;">
      <svg width="${Math.min(x, 120)}" height="32" viewBox="0 0 ${x} 32" xmlns="http://www.w3.org/2000/svg">
        ${bars.join('')}
      </svg>
      <div style="font-size: 11px; font-weight: 700; letter-spacing: 2px; color: #111827; margin-top: 2px; font-family: monospace;">
        ${text}
      </div>
    </div>
  `;
};

export function buildThermalReceiptHTML(
  sale: Sale,
  settings: any,
  language: 'en' | 'ur',
  userDisplayName?: string,
  width: '58mm' | '80mm' = '80mm'
): string {
  const dynamicShopName = settings.shopName || (userDisplayName ? `${userDisplayName}'s Store` : 'My Store');
  const dynamicShopUrdu = settings.shopNameUrdu || (userDisplayName ? `${userDisplayName} اسٹور` : 'میری دکان');
  const dynamicAddress = settings.address || '';
  const dynamicPhone = settings.phone || '';
  const customerDisplayName = sale.customerName || (language === 'ur' ? 'عام گاہک' : 'Walk-in Customer');
  const formattedDate = new Date(sale.date).toLocaleString(language === 'ur' ? 'ur-PK' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const { cleanPaid, isSplit: isSplitSale } = getPaymentBreakdown(sale);
  const paymentLabel = isSplitSale
    ? language === 'ur'
      ? 'جزوی نقد + ادھار (Split)'
      : 'Split (Cash + Khata)'
    : sale.paymentMethod === 'udhaar'
    ? language === 'ur'
      ? '(ادھار)'
      : '(Store Credit)'
    : sale.paymentMethod === 'cash'
    ? language === 'ur'
      ? '(نقد)'
      : '(Cash)'
    : language === 'ur'
    ? '(آن لائن)'
    : '(Online)';
  const is58 = width === '58mm';
  const barcodeHTML = generateBarcodeSVG(sale.billNumber);
  const itemsRows = sale.items
    .map(
      (it) => `
      <div style="margin: 3px 0;">
        <div style="font-weight: 700; font-size: ${is58 ? '11px' : '13px'}; color: #000;">
          ${it.product.name} ${it.product.nameUrdu ? `(${it.product.nameUrdu})` : ''}
        </div>
        <div style="display: flex; justify-content: space-between; font-size: ${is58 ? '10px' : '12px'}; color: #222; margin-top: 1px;">
          <span>${it.quantity} ${it.product.unit} × Rs.${it.unitPrice}</span>
          <span style="font-weight: 700;">Rs.${it.total}</span>
        </div>
      </div>
    `
    )
    .join('');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Thermal Receipt - ${sale.billNumber}</title>
        <style>
          @page {
            margin: 2mm;
            size: ${width} auto;
          }
          * { box-sizing: border-box; }
          body {
            font-family: 'Courier New', Courier, monospace, -apple-system, sans-serif;
            margin: 0;
            padding: 4px;
            background-color: #fff;
            color: #000;
            width: 100%;
            max-width: ${is58 ? '210px' : '310px'};
            margin: 0 auto;
            font-size: ${is58 ? '11px' : '12px'};
            line-height: 1.35;
          }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .store-title {
            font-size: ${is58 ? '16px' : '18px'};
            font-weight: 900;
            margin-bottom: 2px;
          }
          .store-urdu {
            font-size: ${is58 ? '14px' : '16px'};
            font-weight: 800;
            margin-bottom: 2px;
          }
          .subtext {
            font-size: ${is58 ? '9px' : '11px'};
            color: #333;
          }
          .divider {
            border-top: 1px dashed #000;
            margin: 6px 0;
          }
          .double-divider {
            border-top: 2px solid #000;
            margin: 6px 0;
          }
          .row {
            display: flex;
            justify-content: space-between;
            margin: 2px 0;
          }
          .grand-total-row {
            display: flex;
            justify-content: space-between;
            font-size: ${is58 ? '15px' : '18px'};
            font-weight: 900;
            margin: 4px 0;
          }
          .cutter-space {
            height: 35px;
          }
          @media print {
            body { margin: 0; padding: 2px; }
          }
        </style>
      </head>
      <body>
        <div class="center store-title">${dynamicShopName}</div>
        <div class="center store-urdu">${dynamicShopUrdu}</div>
        ${dynamicAddress ? `<div class="center subtext">${dynamicAddress}</div>` : ''}
        ${dynamicPhone ? `<div class="center subtext">Tel: ${dynamicPhone}</div>` : ''}

        <div class="double-divider"></div>

        <div class="row">
          <span>Bill #:</span>
          <span class="bold">${sale.billNumber}</span>
        </div>
        <div class="row">
          <span>Date:</span>
          <span>${formattedDate}</span>
        </div>
        <div class="row">
          <span>Customer:</span>
          <span class="bold">${customerDisplayName}</span>
        </div>

        <div class="divider"></div>

        <div style="font-weight: bold; margin-bottom: 4px; display: flex; justify-content: space-between;">
          <span>ITEMS / سامان</span>
          <span>TOTAL</span>
        </div>

        ${itemsRows}

        <div class="divider"></div>

        <div class="row">
          <span>Subtotal / سب ٹوٹل:</span>
          <span class="bold">Rs.${sale.subtotal}</span>
        </div>
        ${
          sale.discount > 0
            ? `
          <div class="row">
            <span>Discount / ڈسکاؤنٹ:</span>
            <span class="bold">-Rs.${sale.discount}</span>
          </div>
        `
            : ''
        }

        <div class="double-divider"></div>

        <div class="grand-total-row">
          <span>TOTAL:</span>
          <span>Rs.${sale.grandTotal}</span>
        </div>

        <div class="row" style="margin-top: 4px;">
          <span>Payment / ادائیگی:</span>
          <span class="bold">${paymentLabel}</span>
        </div>
        ${cleanPaid > 0 ? `<div class="row" style="color: #059669; font-weight: bold;"><span>Cash Paid / نقد وصول:</span><span>Rs.${cleanPaid + (sale.change || 0)}</span></div>` : ''}
        ${sale.paymentMethod === 'udhaar' && Math.max(0, sale.grandTotal - cleanPaid) > 0 ? `<div class="row" style="color: #dc2626; font-weight: bold;"><span>Baki / ادھار کھاتہ:</span><span>Rs.${Math.max(0, sale.grandTotal - cleanPaid)}</span></div>` : ''}
        ${sale.change ? `<div class="row"><span>Change / بقایا واپس:</span><span class="bold">Rs.${sale.change}</span></div>` : ''}

        <div class="divider"></div>

        <div class="center" style="margin: 6px 0;">
          ${barcodeHTML}
        </div>

        <div class="center subtext bold">${settings.footerNoteUrdu || 'خریداری کا شکریہ!'}</div>
        <div class="center subtext">${settings.footerNote || 'Thank you for shopping!'}</div>

        <div class="cutter-space"></div>
      </body>
    </html>
  `;
}
