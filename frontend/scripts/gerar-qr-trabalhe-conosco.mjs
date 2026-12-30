// Gera o QR code da página pública do Banco de Talentos (PNG e SVG em public/).
// Rodar uma vez (ou quando o domínio mudar): node scripts/gerar-qr-trabalhe-conosco.mjs
import QRCode from 'qrcode';
import { writeFile } from 'node:fs/promises';

const URL = 'https://servicedeskcsp.com.br/trabalhe-conosco';
const opts = { errorCorrectionLevel: 'M', margin: 2, color: { dark: '#001D7E', light: '#FFFFFF' } };

await QRCode.toFile('public/qr-trabalhe-conosco.png', URL, { ...opts, width: 1024 });
await writeFile('public/qr-trabalhe-conosco.svg', await QRCode.toString(URL, { ...opts, type: 'svg' }));
console.log('QR gerado para', URL);
