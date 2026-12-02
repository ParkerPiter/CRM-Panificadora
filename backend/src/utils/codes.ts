import crypto from 'node:crypto';

function formatYmd(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function randomHex(length: number): string {
  return crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length).toUpperCase();
}

export function generateSaleCode(date: Date = new Date()): string {
  return `VTA-${formatYmd(date)}-${randomHex(6)}`;
}

export function generateInvoiceCode(
  invoiceType: 'NOTA_COMUN' | 'NOTA_FISCAL',
  date: Date = new Date()
): string {
  const prefix = invoiceType === 'NOTA_FISCAL' ? 'NF' : 'NC';
  return `${prefix}-${date.getUTCFullYear()}-${randomHex(6)}`;
}

export function generateReturnCode(date: Date = new Date()): string {
  return `DEV-${formatYmd(date)}-${randomHex(6)}`;
}
