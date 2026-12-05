import PDFDocument from 'pdfkit';
import { env } from '../config/env';
import type { InvoiceType } from '../types/domain';
import { roundMoney } from '../utils/money';

export interface NotaComunPdfLine {
  productName: string;
  sku: string;
  quantity: number;
  unitPriceUsd: number;
  taxRate: number;
  subtotalUsd: number;
  totalUsd: number;
}

export interface NotaComunPdfInput {
  invoiceCode: string;
  invoiceType: InvoiceType;
  saleCode: string;
  issuedAt: Date;
  clientName: string;
  clientTaxId: string;
  clientPhone: string;
  clientAddress: string;
  sellerName: string;
  creditCondition: string;
  creditDays: number;
  dueDate: Date | null;
  exchangeRateBs: number;
  exchangeRateSource: string;
  subtotalUsd: number;
  taxUsd: number;
  totalUsd: number;
  subtotalBs: number;
  taxBs: number;
  totalBs: number;
  discountBs?: number;
  deliveryBs?: number;
  items: NotaComunPdfLine[];
}

export interface PdfService {
  generateNotaComunPdf(input: NotaComunPdfInput): Promise<Buffer>;
}

/**
 * Formats numbers using Venezuelan/Spanish convention: '.' for thousands and ',' for decimals.
 */
export function formatVeNumber(value: number): string {
  const fixed = roundMoney(value).toFixed(2);
  const [intPart = '0', decPart = '00'] = fixed.split('.');
  const withThousands = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${withThousands},${decPart}`;
}

/**
 * Formats a Date in DD/MM/YYYY UTC format matching the Nota de Despacho header.
 */
export function formatDdMmYyyy(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year = date.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

export class PdfKitService implements PdfService {
  async generateNotaComunPdf(input: NotaComunPdfInput): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 36, bufferPages: true });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (error: Error) => reject(error));

      const leftX = 36;
      const pageWidth = 540;
      const rightX = leftX + pageWidth;
      const dueDateValue = input.dueDate ?? input.issuedAt;
      const conditionText =
        input.creditDays > 0 ? `CREDITO a ${input.creditDays} Dias` : 'CONTADO';

      // 1. Header: Issuer (left) & Nota de Despacho metadata (right)
      doc.font('Helvetica-Bold').fontSize(13).text(env.ISSUER_NAME, leftX, 36, {
        width: 365,
      });
      doc.font('Helvetica-Bold').fontSize(9).text(`R.I.F.: ${env.ISSUER_RIF}`, leftX, 55);
      doc.font('Helvetica').fontSize(8.5).text(env.ISSUER_ADDRESS_LINE1, leftX, 68, {
        width: 365,
      });
      doc.text(env.ISSUER_ADDRESS_LINE2, leftX, 80, { width: 365 });
      doc.text(`Telf. ${env.ISSUER_PHONE}`, leftX, 92, { width: 365 });

      doc.font('Helvetica').fontSize(11).text('Nota de Despacho', 405, 36, {
        width: 171,
        align: 'right',
      });
      doc.font('Helvetica-Bold').fontSize(12).text(input.invoiceCode, 405, 51, {
        width: 171,
        align: 'right',
      });
      doc.font('Helvetica').fontSize(9);
      doc.text(`Fecha:   ${formatDdMmYyyy(input.issuedAt)}`, 405, 68, {
        width: 171,
        align: 'right',
      });
      doc.text(`Vence:   ${formatDdMmYyyy(dueDateValue)}`, 405, 81, {
        width: 171,
        align: 'right',
      });
      doc.text('Pag.:   001', 405, 94, {
        width: 171,
        align: 'right',
      });

      // 2. Client Information Box
      const boxTop = 112;
      const addressText = input.clientAddress.toUpperCase();
      const addressHeight = Math.max(
        18,
        doc.font('Helvetica').fontSize(8.5).heightOfString(addressText, { width: 472 }) + 8
      );
      const row1H = 18;
      const row3H = 18;
      const row4H = 18;
      const row5H = 18;
      const boxHeight = row1H + addressHeight + row3H + row4H + row5H;

      doc.lineWidth(0.8).rect(leftX, boxTop, pageWidth, boxHeight).stroke();

      let curY = boxTop;
      doc.font('Helvetica-Bold').fontSize(9).text('Cliente:', leftX + 6, curY + 5);
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(input.clientName.toUpperCase(), leftX + 68, curY + 5, { width: 466 });
      curY += row1H;
      doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();

      doc.font('Helvetica-Bold').fontSize(9).text('Dirección:', leftX + 6, curY + 5);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .text(addressText, leftX + 68, curY + 5, { width: 466 });
      curY += addressHeight;
      doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();

      doc.font('Helvetica-Bold').fontSize(9).text('Rif:', leftX + 6, curY + 5);
      doc
        .font('Helvetica')
        .fontSize(9)
        .text(input.clientTaxId.toUpperCase(), leftX + 68, curY + 5, { width: 466 });
      curY += row3H;
      doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();

      doc.font('Helvetica-Bold').fontSize(9).text('Teléfonos:', leftX + 6, curY + 5);
      doc
        .font('Helvetica')
        .fontSize(9)
        .text(input.clientPhone, leftX + 68, curY + 5, { width: 466 });
      curY += row4H;
      doc.moveTo(leftX, curY).lineTo(rightX, curY).stroke();

      const splitX = 330;
      doc.moveTo(splitX, curY).lineTo(splitX, curY + row5H).stroke();
      doc.font('Helvetica-Bold').fontSize(9).text('Vendedor:', leftX + 6, curY + 5);
      doc
        .font('Helvetica')
        .fontSize(9)
        .text(input.sellerName.toUpperCase(), leftX + 68, curY + 5, { width: 215 });
      doc.font('Helvetica-Bold').fontSize(9).text('Condición:', splitX + 6, curY + 5);
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(conditionText, splitX + 62, curY + 5, { width: 178 });

      // 3. Items Table Header (thin top rule + double bottom rule)
      let tableY = boxTop + boxHeight + 10;
      doc.lineWidth(0.8).moveTo(leftX, tableY).lineTo(rightX, tableY).stroke();
      tableY += 4;

      doc.font('Helvetica-Bold').fontSize(9);
      doc.text('Descripción', 100, tableY, { width: 210 });
      doc.text('Cantidad', 315, tableY, { width: 65, align: 'right' });
      doc.text('Precio Unitario', 385, tableY, { width: 92, align: 'right' });
      doc.text('Total', 482, tableY, { width: 94, align: 'right' });

      tableY += 13;
      doc.lineWidth(0.8).moveTo(leftX, tableY).lineTo(rightX, tableY).stroke();
      doc.lineWidth(0.8).moveTo(leftX, tableY + 2.5).lineTo(rightX, tableY + 2.5).stroke();
      tableY += 8;

      // 4. Items Rows
      const summaryTopY = 612;
      doc.font('Helvetica').fontSize(9);

      for (const item of input.items) {
        if (tableY > summaryTopY - 22) {
          doc.addPage();
          tableY = 48;
        }
        const unitPriceBs = roundMoney(item.unitPriceUsd * input.exchangeRateBs);
        const lineTotalBs = roundMoney(item.subtotalUsd * input.exchangeRateBs);

        doc.text(item.sku.toUpperCase(), leftX, tableY, { width: 60 });
        doc.text(item.productName.toUpperCase(), 100, tableY, { width: 212 });
        doc.text(formatVeNumber(item.quantity), 315, tableY, { width: 65, align: 'right' });
        doc.text(formatVeNumber(unitPriceBs), 385, tableY, { width: 92, align: 'right' });
        doc.text(formatVeNumber(lineTotalBs), 482, tableY, { width: 94, align: 'right' });
        tableY += 16;
      }

      // 5. Bottom Summary Box
      const summaryHeight = 84;
      doc.lineWidth(0.8).rect(leftX, summaryTopY, pageWidth, summaryHeight).stroke();

      // Left side of summary box
      const discountBs = input.discountBs ?? 0;
      const deliveryBs = input.deliveryBs ?? 0;
      doc.font('Helvetica-Bold').fontSize(9.5).text('Descuento:', leftX + 24, summaryTopY + 8);
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .text(formatVeNumber(discountBs), leftX + 140, summaryTopY + 8, {
          width: 90,
          align: 'right',
        });

      doc.font('Helvetica-Bold').fontSize(9.5).text('Deliveri:', leftX + 24, summaryTopY + 24);
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .text(formatVeNumber(deliveryBs), leftX + 140, summaryTopY + 24, {
          width: 90,
          align: 'right',
        });

      // Suspension notice sub-box
      const noticeBoxX = leftX + 4;
      const noticeBoxY = summaryTopY + 46;
      const noticeBoxW = 272;
      const noticeBoxH = 30;
      doc.lineWidth(0.8).rect(noticeBoxX, noticeBoxY, noticeBoxW, noticeBoxH).stroke();
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .text(
          'Si el cliente posee 03 documentos vencidos quedaran suspendidos los despachos al mismo',
          noticeBoxX + 4,
          noticeBoxY + 4,
          { width: noticeBoxW - 8 }
        );

      // Right side of summary box
      const totalsLabelX = 336;
      const totalsValX = 450;
      const totalsValW = 120;

      doc.font('Helvetica-Bold').fontSize(9.5).text('Total Neto :', totalsLabelX, summaryTopY + 8);
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .text(formatVeNumber(input.subtotalBs), totalsValX, summaryTopY + 8, {
          width: totalsValW,
          align: 'right',
        });

      doc.font('Helvetica-Bold').fontSize(9.5).text('I.V.A.:', totalsLabelX + 20, summaryTopY + 24);
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .text(formatVeNumber(input.taxBs), totalsValX, summaryTopY + 24, {
          width: totalsValW,
          align: 'right',
        });

      doc.font('Helvetica-Bold').fontSize(9.5).text('Total General:', totalsLabelX - 6, summaryTopY + 41);
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .text(formatVeNumber(input.totalBs), totalsValX, summaryTopY + 41, {
          width: totalsValW,
          align: 'right',
        });

      doc
        .lineWidth(0.6)
        .moveTo(totalsLabelX - 6, summaryTopY + 57)
        .lineTo(rightX - 6, summaryTopY + 57)
        .stroke();

      doc.font('Helvetica-Bold').fontSize(10).text('Total REF.:', totalsLabelX + 8, summaryTopY + 62);
      doc
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(formatVeNumber(input.totalUsd), totalsValX, summaryTopY + 62, {
          width: totalsValW,
          align: 'right',
        });

      // 6. Footer BCV Rate Policy Box
      const footerY = summaryTopY + summaryHeight + 8;
      const footerH = 44;
      doc.lineWidth(0.8).rect(leftX, footerY, pageWidth, footerH).stroke();
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(
          'Si el pago de la factura es en Bolívares, la misma debe ser calculada a la tasa del Banco Central de Venezuela antes de las 4:00pm. Despues de esa hora se deberá calcular a la tasa establecida del día siguiente',
          leftX + 6,
          footerY + 6,
          { width: pageWidth - 12 }
        );

      doc.end();
    });
  }
}
