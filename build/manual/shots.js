const { chromium } = require('playwright');
const P = '/home/claude/cute-law/manual/shots/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 880 }, deviceScaleFactor: 2 });
  await p.goto('http://localhost:8788/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => window.LAWS && window.LAWS.length);

  await p.screenshot({ path: P + '01-cover.png' });

  await p.evaluate(() => { tab('nav'); });
  await p.fill('#q', '獎學金');
  await p.waitForTimeout(600);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: P + '02-search.png' });

  await p.fill('#q', '學則第15條');
  await p.waitForTimeout(600);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: P + '03-article.png' });

  await p.evaluate(() => {
    const i = LAWS.findIndex(l => l.name.indexOf('學則') >= 0);
    if (i >= 0) openLaw(i);
  });
  await p.waitForTimeout(600);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: P + '04-read.png' });

  await p.evaluate(() => { tab('fit'); setFit('chg'); window.scrollTo(0, 0); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: P + '05-fit.png' });

  await b.close();
  console.log('5 張截圖完成');
})();
