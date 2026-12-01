import PDFDocument from 'pdfkit';
import type { InvoiceType } from '../types/domain';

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
  items: NotaComunPdfLine[];
}

export interface PdfService {
  generateNotaComunPdf(input: NotaComunPdfInput): Promise<Buffer>;
}

export class PdfKitService implements PdfService {
  async generateNotaComunPdf(input: NotaComunPdfInput): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 40 });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (error: Error) => reject(error));

      doc.fontSize(16).font('Helvetica-Bold').text('PANIFICADORA SANTA CRUZ', { align: 'left' });
      doc
        .fontSize(11)
        .font('Helvetica')
        .text(
          input.invoiceType === 'NOTA_FISCAL'
            ? 'Nota Común de Referencia (Aprobada por Nota Fiscal)'
            : 'Nota Común de Entrega'
        );

      doc.moveDown(0.5);
      doc.fontSize(10);
      doc.text(`Código de Comprobante: ${input.invoiceCode}`);
      doc.text(`Código de Venta: ${input.saleCode}`);
      doc.text(`Fecha de Emisión: ${input.issuedAt.toISOString().slice(0, 10)}`);
      doc.text(`Vendedor: ${input.sellerName}`);

      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').text('Datos del Cliente');
      doc.font('Helvetica');
      doc.text(`Nombre / Razón Social: ${input.clientName}`);
      doc.text(`RIF / Cédula: ${input.clientTaxId}`);
      doc.text(`Dirección: ${input.clientAddress}`);
      doc.text(
        `Condición de Crédito: ${input.creditCondition} (${input.creditDays} días)${
          input.dueDate ? ` | Vence: ${input.dueDate.toISOString().slice(0, 10)}` : ''
        }`
      );

      doc.moveDown(0.8);
      doc.font('Helvetica-Bold').text('Detalle de Productos');
      doc.moveDown(0.3);

      doc.fontSize(9).font('Helvetica-Bold');
      doc.text('Producto | Cant. | P.Unit USD | IVA % | Subtotal USD | Total USD');
      doc.moveTo(40, doc.y + 2).lineTo(570, doc.y + 2).stroke();
      doc.moveDown(0.4);

      doc.font('Helvetica');
      for (const item of input.items) {
        doc.text(
          `${item.sku} - ${item.productName} | ${item.quantity.toFixed(2)} | $${item.unitPriceUsd.toFixed(
            2
          )} | ${item.taxRate.toFixed(2)}% | $${item.subtotalUsd.toFixed(2)} | $${item.totalUsd.toFixed(2)}`
        );
      }

      doc.moveDown(0.8);
      doc.moveTo(40, doc.y).lineTo(570, doc.y).stroke();
      doc.moveDown(0.5);

      doc.fontSize(10).font('Helvetica-Bold').text('Resumen Financiero (USD y Bolívares)');
      doc.font('Helvetica');
      doc.text(`Tasa Aplicada (${input.exchangeRateSource}): ${input.exchangeRateBs.toFixed(4)} Bs./USD`);
      doc.text(`Subtotal USD: $${input.subtotalUsd.toFixed(2)}  |  Subtotal Bs.: Bs. ${input.subtotalBs.toFixed(2)}`);
      doc.text(`IVA USD: $${input.taxUsd.toFixed(2)}  |  IVA Bs.: Bs. ${input.taxBs.toFixed(2)}`);
      doc.font('Helvetica-Bold').text(
        `Total USD: $${input.totalUsd.toFixed(2)}  |  Total Bs.: Bs. ${input.totalBs.toFixed(2)}`
      );

      doc.end();
    });
  }
}
