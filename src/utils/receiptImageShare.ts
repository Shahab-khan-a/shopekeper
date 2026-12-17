import { getPaymentBreakdown } from '@/utils/payment';
import { buildWhatsAppReceiptText, formatPakistaniPhone } from '@/utils/whatsapp';
import { Sale, ShopSettings } from '@/types';
import * as Sharing from 'expo-sharing';
import React from 'react';
import { Linking, Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export interface ReceiptCanvasOptions {
  sale: Sale;
  settings: ShopSettings;
  language: string;
  userDisplayName?: string;
}

export function getWhatsAppReceiptLink(options: {
  sale: Sale;
  shopName: string;
  currencySymbol?: string;
  isImageCaptionOnly?: boolean;
  fullMessage?: string;
}): string {
  const {
    sale,
    shopName,
    currencySymbol = 'Rs.',
    isImageCaptionOnly = false,
    fullMessage = '',
  } = options;
  const message = isImageCaptionOnly
    ? `🧾 *${shopName}* | Bill #${sale.billNumber} | ${currencySymbol}${sale.grandTotal}`
    : fullMessage;
  const encoded = encodeURIComponent(message);
  const formatted = formatPakistaniPhone(sale.customerPhone);
  if (formatted) {
    return `https://api.whatsapp.com/send?phone=${formatted}&text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

/**
 * Generates an HTML5 Canvas 2D PNG Blob of a sale receipt (Web only).
 */
export function generateReceiptCanvasBlob(options: ReceiptCanvasOptions): Promise<Blob | null> {
  const { sale, settings, language, userDisplayName } = options;

  return new Promise((resolve) => {
    try {
      if (typeof document === 'undefined') {
        resolve(null);
        return;
      }

      const dynamicShopName =
        (language === 'ur' && settings.shopNameUrdu ? settings.shopNameUrdu : settings.shopName) ||
        (userDisplayName ? `${userDisplayName}'s Store` : 'My Store');
      const dynamicSubline = [settings.businessType, settings.ownerName].filter(Boolean).join(' • ');
      const dynamicAddress = settings.address || '';
      const dynamicPhone = settings.phone || '';
      const customerDisplayName =
        sale.customerName || (language === 'ur' ? 'عام گاہک' : 'Walk-in Customer');
      const formattedDate = new Date(sale.date).toLocaleString(
        language === 'ur' ? 'ur-PK' : 'en-US',
        { dateStyle: 'medium', timeStyle: 'short' }
      );
      const { isSplit: isSplitSale } = getPaymentBreakdown(sale);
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

      const width = 600;
      const baseHeight = 520;
      const itemRowHeight = 44;
      const height = baseHeight + sale.items.length * itemRowHeight;

      const canvas = document.createElement('canvas');
      const scale = 2;
      canvas.width = width * scale;
      canvas.height = height * scale;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }

      ctx.scale(scale, scale);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      const drawRoundRect = (
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
        fillColor?: string,
        strokeColor?: string
      ) => {
        ctx.beginPath();
        if (typeof (ctx as any).roundRect === 'function') {
          (ctx as any).roundRect(x, y, w, h, r);
        } else {
          ctx.moveTo(x + r, y);
          ctx.arcTo(x + w, y, x + w, y + h, r);
          ctx.arcTo(x + w, y + h, x, y + h, r);
          ctx.arcTo(x, y + h, x, y, r);
          ctx.arcTo(x, y, x + w, y, r);
        }
        ctx.closePath();
        if (fillColor) {
          ctx.fillStyle = fillColor;
          ctx.fill();
        }
        if (strokeColor) {
          ctx.strokeStyle = strokeColor;
          ctx.stroke();
        }
      };

      // 1. Store Emblem Circle
      ctx.fillStyle = '#006837';
      ctx.beginPath();
      ctx.arc(52, 48, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(38, 38);
      ctx.lineTo(43, 38);
      ctx.lineTo(47, 54);
      ctx.lineTo(63, 54);
      ctx.lineTo(66, 42);
      ctx.lineTo(44, 42);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(48, 59, 2.5, 0, Math.PI * 2);
      ctx.arc(62, 59, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // 2. Store Header Text
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
      ctx.fillText(dynamicShopName, 320, 36);

      ctx.fillStyle = '#374151';
      ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
      ctx.fillText(dynamicSubline || 'Fresh Products • Better Prices • Your Trusted Shop', 320, 82);

      ctx.font = 'bold 11px "Noto Nastaliq Urdu", "Segoe UI", Arial, sans-serif';
      ctx.fillText('تازہ اشیاء • مناسب قیمت • آپ کا بھروسہ', 320, 99);

      // 3. Green Divider
      ctx.strokeStyle = '#006837';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 115);
      ctx.lineTo(580, 115);
      ctx.stroke();

      // 4. Metadata Grid
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#111827';
      ctx.fillText(`Bill #: ${sale.billNumber}`, 25, 134);

      ctx.font = 'normal 11px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#4B5563';
      ctx.fillText(`Date: ${formattedDate}`, 25, 151);

      ctx.font = 'normal 11px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#111827';
      ctx.fillText(`Customer: ${customerDisplayName}`, 25, 168);

      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#111827';
      ctx.fillText(dynamicShopName, 210, 134);

      if (dynamicAddress) {
        ctx.font = 'normal 10px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#4B5563';
        const addrText =
          dynamicAddress.length > 32 ? dynamicAddress.substring(0, 30) + '...' : dynamicAddress;
        ctx.fillText(addrText, 210, 151);
      }

      if (dynamicPhone) {
        ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = '#006837';
        ctx.fillText(dynamicPhone, 210, 168);
      }

      // Barcode
      const barcodeX = 460;
      let bX = barcodeX;
      ctx.fillStyle = '#111827';
      for (let i = 0; i < sale.billNumber.length; i++) {
        const charCode = sale.billNumber.charCodeAt(i);
        const w = (charCode % 2) + 1.2;
        ctx.fillRect(bX, 125, w, 28);
        bX += w + 1.8;
      }
      ctx.textAlign = 'center';
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#111827';
      ctx.fillText(sale.billNumber, (barcodeX + bX) / 2, 165);

      // 5. Table Header
      const tableY = 185;
      drawRoundRect(20, tableY, 560, 28, 5, '#006837');

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('#', 36, tableY + 18);

      ctx.textAlign = 'left';
      ctx.fillText('Item / سامان', 65, tableY + 18);

      ctx.textAlign = 'center';
      ctx.fillText('Qty / مقدار', 330, tableY + 18);
      ctx.fillText('Rate / قیمت', 420, tableY + 18);

      ctx.textAlign = 'right';
      ctx.fillText('Total / رقم', 565, tableY + 18);

      // 6. Items Rows
      let currY = tableY + 30;
      sale.items.forEach((it, idx) => {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
        ctx.fillText(`${idx + 1}`, 36, currY + 18);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#111827';
        ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
        ctx.fillText(it.product.name, 65, currY + 15);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#111827';
        ctx.font = 'normal 11px "Segoe UI", Arial, sans-serif';
        ctx.fillText(`${it.quantity} ${it.product.unit}`, 330, currY + 18);
        ctx.fillText(`Rs.${it.unitPrice}`, 420, currY + 18);

        ctx.textAlign = 'right';
        ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
        ctx.fillText(`Rs.${it.total}`, 565, currY + 18);

        ctx.strokeStyle = '#E5E7EB';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(20, currY + itemRowHeight);
        ctx.lineTo(580, currY + itemRowHeight);
        ctx.stroke();

        currY += itemRowHeight;
      });

      // 7. Totals Card
      const calcBoxY = currY + 12;
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#006837';
      ctx.beginPath();
      ctx.arc(100, calcBoxY + 60, 45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawRoundRect(280, calcBoxY, 300, 135, 8, '#EEF8F2', '#D1FAE5');

      ctx.textAlign = 'left';
      ctx.font = 'normal 12px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = '#374151';
      ctx.fillText('Subtotal / سب ٹوٹل', 295, calcBoxY + 24);
      ctx.textAlign = 'right';
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`Rs.${sale.subtotal}`, 565, calcBoxY + 24);

      if (sale.discount > 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#DC2626';
        ctx.fillText('Discount / ڈسکاؤنٹ', 295, calcBoxY + 44);
        ctx.textAlign = 'right';
        ctx.fillText(`- Rs.${sale.discount}`, 565, calcBoxY + 44);
      }

      const gtY = sale.discount > 0 ? calcBoxY + 70 : calcBoxY + 54;
      ctx.strokeStyle = '#D1FAE5';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(290, gtY - 12);
      ctx.lineTo(570, gtY - 12);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Grand Total / کل رقم', 295, gtY + 6);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#006837';
      ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`Rs.${sale.grandTotal}`, 565, gtY + 6);

      const payY = gtY + 30;
      ctx.beginPath();
      ctx.moveTo(290, payY - 10);
      ctx.lineTo(570, payY - 10);
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
      ctx.fillText(`Payment: ${paymentLabel}`, 295, payY + 8);
      ctx.textAlign = 'right';
      ctx.fillText(`Rs.${sale.grandTotal}`, 565, payY + 8);

      // 8. Footer
      const footerY = calcBoxY + 155;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(
        settings.footerNote || 'Thank you for shopping with us! Please visit again.',
        300,
        footerY + 6
      );

      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(220, footerY + 30);
      ctx.lineTo(270, footerY + 30);
      ctx.moveTo(330, footerY + 30);
      ctx.lineTo(380, footerY + 30);
      ctx.stroke();
      ctx.fillText('💚', 300, footerY + 33);

      // 9. Bottom Bar
      const bottomY = footerY + 54;
      ctx.fillStyle = '#006837';
      ctx.beginPath();
      ctx.arc(38, bottomY + 10, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('W', 38, bottomY + 15);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#4B5563';
      ctx.font = '10px "Segoe UI", Arial, sans-serif';
      ctx.fillText('For any queries, contact us on WhatsApp', 60, bottomY + 7);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(dynamicPhone, 60, bottomY + 22);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#006837';
      ctx.font = 'italic bold 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText('Shop Local', 570, bottomY + 7);
      ctx.fillText('Support Local 🌱', 570, bottomY + 22);

      // 10. Sawtooth Tear Edge
      const sawY = bottomY + 38;
      const toothWidth = 16;
      const toothHeight = 12;
      ctx.fillStyle = '#006837';
      ctx.beginPath();
      ctx.moveTo(0, sawY + toothHeight);
      for (let sx = 0; sx <= width; sx += toothWidth) {
        ctx.lineTo(sx + toothWidth / 2, sawY);
        ctx.lineTo(sx + toothWidth, sawY + toothHeight);
      }
      ctx.lineTo(width, sawY + toothHeight);
      ctx.lineTo(0, sawY + toothHeight);
      ctx.closePath();
      ctx.fill();

      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch (e) {
      console.warn('Canvas receipt generation failed:', e);
      resolve(null);
    }
  });
}

/**
 * Shares a receipt as a PNG image on Android/iOS (via view capture + native Share sheet)
 * and Web (native share files -> clipboard + PNG download + WhatsApp Web).
 */
export async function shareReceiptAsWhatsAppImage(options: {
  sale: Sale;
  settings: ShopSettings;
  language: string;
  userDisplayName?: string;
  viewRef: React.RefObject<any>;
  dialogTitle: string;
  webShareText: string;
  onWebNotice?: () => void;
  onViewMissing?: () => void;
  onErrorFallback?: () => void;
}): Promise<void> {
  const {
    sale,
    settings,
    language,
    userDisplayName,
    viewRef,
    dialogTitle,
    webShareText,
    onWebNotice,
    onViewMissing,
    onErrorFallback,
  } = options;
  const shopName =
    (language === 'ur' && settings.shopNameUrdu ? settings.shopNameUrdu : settings.shopName) ||
    (userDisplayName ? `${userDisplayName}'s Store` : 'My Store');

  try {
    if (Platform.OS === 'web') {
      const blob = await generateReceiptCanvasBlob({
        sale,
        settings,
        language,
        userDisplayName,
      });
      if (blob) {
        try {
          const file = new File([blob], `Bill-${sale.billNumber}.png`, { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: `Bill #${sale.billNumber}`,
              text: webShareText,
            });
            return;
          }
        } catch {
          // Fallback to clipboard + download + WhatsApp Web
        }

        try {
          if (navigator.clipboard && (window as any).ClipboardItem) {
            const item = new (window as any).ClipboardItem({ 'image/png': blob });
            await navigator.clipboard.write([item]);
          }
        } catch (clipErr) {
          console.warn('Clipboard write error:', clipErr);
        }

        try {
          const downloadUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = downloadUrl;
          a.download = `Bill-${sale.billNumber}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);
        } catch (dlErr) {
          console.warn('Download error:', dlErr);
        }

        const waUrl = getWhatsAppReceiptLink({
          sale,
          shopName,
          currencySymbol: settings.currencySymbol,
          isImageCaptionOnly: true,
        });
        if (typeof window !== 'undefined') {
          window.open(waUrl, '_blank');
        }
        onWebNotice?.();
      }
      return;
    }

    if (!viewRef.current) {
      onViewMissing?.();
      return;
    }

    const uri = await captureRef(viewRef, {
      format: 'png',
      quality: 1.0,
      result: 'tmpfile',
    });

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle,
      });
    } else {
      const waUrl = getWhatsAppReceiptLink({
        sale,
        shopName,
        currencySymbol: settings.currencySymbol,
        fullMessage: buildWhatsAppReceiptText(sale, settings, language === 'ur' ? 'ur' : 'en'),
      });
      await Linking.openURL(waUrl);
    }
  } catch (err) {
    console.warn('Image capture/share error:', err);
    onErrorFallback?.();
  }
}
