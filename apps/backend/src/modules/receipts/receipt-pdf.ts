import PDFDocument from 'pdfkit';
import type { ReceiptSnapshot } from '../../database/schema.js';

const LABEL = '#5b5b5b';
const INK = '#111111';
const LEFT = 56;
const WIDTH = 483;

export function receiptPdf(receipt: ReceiptSnapshot, explorerUrl: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: LEFT, info: { Title: receipt.receiptNumber } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  // The built-in fonts cover Latin text only. Replace anything else.
  const safe = (text: string) => text.replace(/[^\x20-\x7e\xa0-\xff]/g, '?');

  doc.font('Helvetica-Bold').fontSize(20).fillColor(INK).text(safe(receipt.businessName));
  doc.moveDown(0.2);
  doc.font('Helvetica').fontSize(11).fillColor(LABEL).text(`Receipt ${receipt.receiptNumber}`);
  doc.text('Stellar Testnet. Test funds have no monetary value.');
  doc.moveDown(1.2);
  doc
    .font('Helvetica-Bold')
    .fontSize(30)
    .fillColor(INK)
    .text(`${receipt.amountReceived} ${receipt.assetCode}`);
  doc.font('Helvetica').fontSize(11).fillColor(LABEL).text('Paid and verified');
  doc.moveDown(1.2);

  const rows: [string, string | null][] = [
    ['Sale ID', receipt.saleCode],
    ['Merchant reference', receipt.merchantReference],
    ['Description', receipt.description],
    ['Amount requested', `${receipt.amountRequested} ${receipt.assetCode}`],
    ['Amount received', `${receipt.amountReceived} ${receipt.assetCode}`],
    ['Surplus', Number(receipt.surplus) > 0 ? `${receipt.surplus} ${receipt.assetCode}` : null],
    ['Payment time', `${receipt.paidAt.slice(0, 19).replace('T', ' ')} UTC`],
    ['Payment reference', receipt.paymentReference],
    ['Asset issuer', receipt.assetIssuer],
    ['From', receipt.sender],
    ['To', receipt.recipient],
    ['Ledger', String(receipt.ledger)],
    ['Transaction hash', receipt.txHash],
  ];
  for (const [label, value] of rows) {
    if (!value) continue;
    doc.font('Helvetica').fontSize(9).fillColor(LABEL).text(label, LEFT, doc.y, { width: WIDTH });
    doc
      .font(value.length > 40 ? 'Courier' : 'Helvetica')
      .fontSize(value.length > 40 ? 9.5 : 11)
      .fillColor(INK)
      .text(safe(value), { width: WIDTH });
    doc.moveDown(0.55);
  }
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#1a4fb4')
    .text('View this transaction on Stellar', {
      link: `${explorerUrl}/tx/${receipt.txHash}`,
      underline: true,
    });
  doc.end();
  return done;
}
