const { chromium } = require('playwright');
const QS = ['有哪些獎學金','宿舍怎麼申請','請假怎麼辦','學分抵免','休學退學復學','轉系轉學程',
  '工讀金','急難救助','學雜費減免','畢業門檻','成績不及格','校外實習','學生獎懲','學生申訴',
  '學位考試','兼任教師鐘點','教師評審升等','差旅費報支','採購作業','經費核銷','場地借用',
  '教師請假','退休撫卹資遣','產學合作計畫','研究計畫助理','性別平等','資訊安全','安全衛生',
  '內部控制','委員會設置','教職員獎懲'];
const LOC = ['學則第15條','學則第十五條','學生獎懲辦法第三條','學則第 15 條','第15條','請假規則第5條'];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({viewport:{width:1280,height:900}});
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type()==='error') errs.push('console: ' + m.text()); });
  await p.goto('http://localhost:8788/index.html');
  await p.waitForFunction(() => window.LAWS && window.LAWS.length);
  const m = await p.evaluate(() => ({l:LAWS.length, c:CARDS.length, a:ABBR.length}));
  console.log('規章 %d｜卡片 %d｜簡稱 %d', m.l, m.c, m.a);

  let vis = await p.evaluate(() => ({
    cover: !!document.getElementById('p-cover').offsetParent,
    nav: !!document.getElementById('p-nav').offsetParent,
    drawer: getComputedStyle(document.getElementById('drawer')).display !== 'none'}));
  if (!vis.cover || vis.nav || vis.drawer) errs.push('初始面板狀態不對 ' + JSON.stringify(vis));
  await p.click('.cover .enter');

  for (const q of QS) {
    await p.fill('#q', q);
    const r = await p.evaluate(() => ({
      n: document.querySelectorAll('#list article.card').length,
      laws: document.querySelectorAll('#laws .lawbtn').length,
      first: ((document.querySelector('#laws .lawbtn b')||{}).textContent||'').slice(0,26)}));
    if (!r.n) errs.push('查無結果：' + q);
    console.log('  %-14s %3d 筆｜%d 份｜%s', q, r.n, r.laws, r.first);
  }
  console.log('--- 條號定位');
  for (const q of LOC) {
    await p.fill('#q', q);
    const r = await p.evaluate(() => ({
      mode: document.querySelector('#laws .locate') ? '條號' : '關鍵字',
      n: document.querySelectorAll('#list article.card').length,
      head: ((document.querySelector('#laws .locate')||{}).textContent||'').replace(/\s+/g,' ').slice(0,54),
      first: ((document.querySelector('#list article h4')||{}).textContent||'').slice(0,34)}));
    if (r.mode !== '條號') errs.push('沒有進入條號定位：' + q);
    console.log('  %-16s [%s] %d 筆｜%s', q, r.mode, r.n, r.first);
  }
  // 單位篩選
  await p.evaluate(() => resetAll());
  const units = await p.evaluate(() => UNITS.map(u => u[0]));
  let empty = [];
  for (const u of units) {
    await p.evaluate(v => setU(v), u);
    const n = await p.evaluate(() => document.querySelectorAll('#list article.card').length);
    if (!n) empty.push(u);
  }
  if (empty.length) errs.push('單位篩完是空的：' + empty.join('、'));
  console.log('單位篩選：%d 個全部有結果', units.length - empty.length);
  await p.evaluate(() => resetAll());
  // 抽屜
  await p.fill('#q', '學則第15條');
  await p.click('#list article.card .links a');
  const dw = await p.evaluate(() => ({
    open: getComputedStyle(document.getElementById('drawer')).display !== 'none',
    nav: document.querySelectorAll('#dwBody .dw-nav button').length,
    body: ((document.querySelector('#dwBody .sec')||{}).textContent||'').length}));
  if (!dw.open || !dw.body) errs.push('側邊預覽異常');
  console.log('抽屜：條號索引 %d 筆｜全文 %d 字', dw.nav, dw.body);
  await p.keyboard.press('Escape');
  // 總目
  await p.evaluate(() => { backToList(); tab('list'); });
  const toc = await p.evaluate(() => document.querySelectorAll('#toc p a').length);
  if (toc !== m.l) errs.push('總目 ' + toc + ' 筆，不等於規章數 ' + m.l);
  console.log('總目：%d 筆', toc);
  // noindex 與常見問題分組
  const extra = await p.evaluate(() => ({
    robots: (document.querySelector('meta[name=robots]')||{}).content || '',
    groups: document.querySelectorAll('#askg .chip').length,
    nS: (function(){ setWho('S'); return document.querySelectorAll('#ask button').length; })(),
    nT: (function(){ setWho('T'); return document.querySelectorAll('#ask button').length; })()}));
  if (!/noindex/.test(extra.robots)) errs.push('缺少 noindex 標記');
  if (extra.groups !== 2 || !extra.nS || !extra.nT) errs.push('常見問題分組異常 ' + JSON.stringify(extra));
  console.log('robots=%s｜學生常問 %d 題｜教職員常問 %d 題', extra.robots, extra.nS, extra.nT);
  // 法規縫合分頁
  const fit = await p.evaluate(() => {
    tab('fit');
    const o = {vis: !!document.getElementById('p-fit').offsetParent, views: {}};
    ['chg','pair','topic','obl'].forEach(v => {
      setFit(v);
      const el = document.getElementById('fitbody');
      o.views[v] = {rows: el.querySelectorAll('tr').length,
                    len: el.innerText.length,
                    bad: /undefined|NaN|\[object/.test(el.innerHTML)};
    });
    setFit('topic'); showTopic(0);
    o.topicbox = document.getElementById('topicbox').innerText.length;
    o.n = ST.n;
    return o;
  });
  if (!fit.vis) errs.push('法規縫合分頁沒有顯示');
  Object.keys(fit.views).forEach(v => {
    const x = fit.views[v];
    if (!x.rows && !x.len) errs.push('縫合檢視「' + v + '」是空的');
    if (x.bad) errs.push('縫合檢視「' + v + '」有 undefined/NaN');
    console.log('  縫合 %-6s 列 %3d｜字 %5d', v, x.rows, x.len);
  });
  if (!fit.topicbox) errs.push('主題展開是空的');
  console.log('  主題展開 %d 字｜配對 %d、有條文變動 %d、核定後未修正 %d、無從查證 %d、義務條文 %d',
    fit.topicbox, fit.n.pairs, fit.n.chg, fit.n.none, fit.n.unk, fit.n.obls);
  if (fit.n.chg + fit.n.none + fit.n.unk !== fit.n.pairs)
    errs.push('變動統計分類數不等於配對數');
  if (fit.views.chg.rows < fit.n.chg) errs.push('建議檢視表列數少於有變動組數');
  // 手機
  const mp = await b.newPage({viewport:{width:390,height:844}});
  mp.on('pageerror', e => errs.push('手機 pageerror: ' + e.message));
  await mp.goto('http://localhost:8788/index.html');
  await mp.waitForFunction(() => window.LAWS && window.LAWS.length);
  await mp.evaluate(() => { tab('nav'); document.getElementById('q').value='學則第15條'; render(); });
  await mp.waitForTimeout(300);
  const ov = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  if (ov > 0) errs.push('手機橫向溢出 ' + ov);
  console.log('手機橫向溢出 %d px', ov);
  console.log(errs.length ? '\n✗ ' + errs.join('\n✗ ') : '\n✓ 全部通過');
  await b.close(); process.exit(errs.length ? 1 : 0);
})();
