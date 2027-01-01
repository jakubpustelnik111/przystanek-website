// Zapisuje raport HTML jako PDF (A4, z tłem, rozwinięte sekcje).
// Użycie: node narzedzia/kompas/raport_pdf.js raport.html raport.pdf
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [src, out] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 900 } });
  await p.goto('file://' + path.resolve(src), { waitUntil: 'load', timeout: 20000 }).catch(() => {});
  await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
  await p.addStyleTag({ content: '@media print{section{break-inside:auto!important;padding:14px 0!important}section>div>*,article,figure,tr,li{break-inside:avoid}h2,h3{break-after:avoid}}' });
  await p.pdf({ path: out, format: 'A4', printBackground: true, margin: { top: '8mm', bottom: '10mm', left: '0', right: '0' } });
  await b.close();
  console.log('zapisano ' + out);
})();
