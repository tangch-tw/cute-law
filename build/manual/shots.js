/* 擷取使用手冊所需的實機畫面。
   需先在 /home/claude/cute-law 起一個本機站：python3 -m http.server 8788 */
const { chromium } = require('playwright');
const P = __dirname + '/shots/';
const URL = 'http://localhost:8788/index.html';

async function ready(p) {
  await p.waitForFunction(() => window.LAWS && window.LAWS.length);
}

(async () => {
  const b = await chromium.launch();

  // ---------------------------------------------------------- 桌機
  const p = await b.newPage({ viewport: { width: 1280, height: 880 }, deviceScaleFactor: 2 });
  await p.goto(URL, { waitUntil: 'load' });
  await ready(p);
  await p.screenshot({ path: P + '01-cover.png' });

  await p.evaluate(() => tab('nav'));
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

  // 左側篩選：選一個單位加一種法規種類
  await p.evaluate(() => {
    tab('nav');
    document.getElementById('q').value = '';
    const u = Array.from(document.querySelectorAll('#units button'))
      .find(b => b.textContent.indexOf('學務處') >= 0);
    if (u) u.click();
  });
  await p.waitForTimeout(500);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: P + '05-filter.png' });

  // 法規總目
  await p.evaluate(() => { tab('list'); window.scrollTo(0, 0); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: P + '06-list.png' });

  // 法規縫合的三個子分頁
  for (const [v, name] of [['chg', '07-fit-chg'], ['pair', '08-fit-pair'], ['obl', '09-fit-obl']]) {
    await p.evaluate(v => { tab('fit'); setFit(v); window.scrollTo(0, 0); }, v);
    await p.waitForTimeout(500);
    await p.screenshot({ path: P + name + '.png' });
  }

  // 使用說明與資料來源
  await p.evaluate(() => { tab('help'); window.scrollTo(0, 0); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: P + '10-help.png' });
  await p.evaluate(() => { tab('src'); window.scrollTo(0, 0); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: P + '11-src.png' });
  await p.close();

  // ---------------------------------------------------------- 手機
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  await m.goto(URL, { waitUntil: 'load' });
  await ready(m);
  await m.evaluate(() => tab('nav'));
  await m.fill('#q', '宿舍怎麼申請');
  await m.waitForTimeout(700);
  await m.evaluate(() => { const q = document.getElementById('q'); if (q) q.scrollIntoView({ block: 'start' }); window.scrollBy(0, -12); });
  await m.waitForTimeout(250);
  await m.screenshot({ path: P + '12-mobile.png' });
  await m.close();

  await b.close();
  console.log('截圖完成');
})();
