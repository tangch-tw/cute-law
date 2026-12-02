const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '中國科大法規導航_使用手冊.pdf');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'full.built.html'), { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.pdf({
    path: OUT, format: 'A4', printBackground: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate:
      '<div style="width:100%;font-size:9pt;font-family:Times New Roman,serif;' +
      'color:#5a5a5a;text-align:center;padding-bottom:6mm">' +
      '<span class="pageNumber"></span></div>',
    margin: { top: '18mm', bottom: '20mm', left: '20mm', right: '18mm' }
  });
  await b.close();
  console.log('已輸出 ' + OUT);
})();
