var DATA = __DATA__;
var LAWS = DATA.laws, CARDS = DATA.cards, META = DATA.meta;
CARDS.forEach(function(c, i){ c.i = i; });
var BYLAW = {};
CARDS.forEach(function(c){ (BYLAW[c.l] = BYLAW[c.l] || []).push(c); });
LAWS.forEach(function(l, i){ l.i = i; });

/* ---------------------------------------------------------------- 搜尋 */
var SYN = [
  ['請假|事假|病假|公假|曠課', '請假 缺曠 出勤'],
  ['差旅|出差|交通費|住宿費', '差旅費 出差 報支'],
  ['採購|招標|驗收|請購', '採購 招標 驗收'],
  ['鐘點|超鐘點|授課時數|減授', '鐘點 授課時數 超支鐘點'],
  ['升等|教評|著作|送審', '教師評審 升等 著作'],
  ['兼課|兼職|校外兼職', '兼職 兼課'],
  ['獎懲|記過|申誡|嘉獎', '獎懲 懲處 獎勵'],
  ['獎助學金|助學金|工讀', '獎助學金 工讀 助學'],
  ['實習|校外實習|實習契約', '校外實習 實習'],
  ['畢業門檻|畢業條件|證照', '畢業門檻 證照'],
  ['招生|報到|註冊', '招生 註冊 報到'],
  ['學分|抵免|選課|重補修', '學分 抵免 選課'],
  ['休學|退學|復學|轉學|轉系', '休學 退學 復學 轉學 轉系'],
  ['論文|口試|學位考試', '學位考試 論文 口試'],
  ['退休|撫卹|資遣|離職', '退休 撫卹 資遣'],
  ['考績|評核|績效', '考核 評核 績效'],
  ['場地|借用|教室', '場地 借用 管理'],
  ['資安|個資|資訊安全', '資訊安全 個人資料'],
  ['性平|性騷擾|性別平等', '性別平等 性騷擾 申訴'],
  ['申訴|救濟|復審', '申訴 救濟'],
  ['產學|建教|技轉|計畫', '產學合作 建教合作 計畫'],
  ['經費|核銷|預算|結餘', '經費 核銷 預算'],
  ['宿舍|住宿', '宿舍 住宿'],
  ['安全衛生|職安|環安', '安全衛生 環境保護'],
  ['委員會|設置|組織', '委員會 設置 組織']
];
var STOP = '的了嗎呢吧啊呀我你他她它是有在和跟與要會能可不沒就都還很太也以這那哪個們麼怎什多少一定需做畫算查問對於把被給';
var GENERIC = {'本校':1,'學校':1,'中國':1,'科技':1,'大學':1,'法規':1,'規則':1,'辦法':1,'要點':1,
               '標準':1,'管理':1,'規定':1,'使用':1,'相關':1,'有關':1,'事項':1,'實施':1,'作業':1,
               '辦理':1,'應行':1,'原則':1,'設置':1,'學生':1,'教師':1,'人員':1};
function terms(raw){
  var q = (raw||'').trim().toLowerCase().replace(/[\s　]+/g,' ');
  if (!q) return [];
  var out = [], seen = {};
  function add(t,w){ t = t.toLowerCase(); if (t && !seen[t]){ seen[t]=1; out.push({t:t,w:w}); } }
  var toks = q.split(' ').filter(Boolean);
  if (toks.length > 1) add(q.replace(/ /g,''), 6);
  toks.forEach(function(t){ add(t,6); });
  for (var i=0;i<SYN.length;i++){
    if (new RegExp(SYN[i][0],'i').test(q)) SYN[i][1].split(' ').forEach(function(x){ add(x,3); });
  }
  /* 簡稱展開：打「學則」要能對到《中國科技大學學則》 */
  for (var a=0;a<ABBR.length;a++){
    if (q.indexOf(ABBR[a].a) > -1) add(ABBR[a].name, 6);
  }
  toks.forEach(function(tok){
    if (!/[一-鿿]/.test(tok) || tok.length <= 2) return;
    for (var j=0;j+2<=tok.length;j++){
      var bg = tok.slice(j,j+2);
      if (!/^[一-鿿]{2}$/.test(bg)) continue;
      if (STOP.indexOf(bg[0])>-1 && STOP.indexOf(bg[1])>-1) continue;
      if (GENERIC[bg]) continue;
      add(bg,1);
    }
  });
  return out;
}
function score(text, ts, minW){
  if (!text) return 0;
  var s = String(text).toLowerCase(), sum = 0;
  for (var i=0;i<ts.length;i++){
    if (minW && ts[i].w < minW) continue;
    if (s.indexOf(ts[i].t) > -1) sum += ts[i].w * ts[i].t.length;
  }
  return sum;
}
function esc(s){ return String(s==null?'':s)
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function hl(text, ts){
  var out = esc(text);
  (ts||[]).forEach(function(o){
    if (!o.t || o.t.length < 2) return;
    var re = new RegExp(o.t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi');
    out = out.replace(re, function(m){ return '<mark>'+m+'</mark>'; });
  });
  return out;
}

/* ============================ 條號定位 ============================
   規章名稱一律以「中國科技大學」起頭，但沒有人會整串打出來，所以啟動時
   自動為每一份規章建立省略校名的簡稱。簡稱全部來自實際存在的規章名稱，
   不會指向不存在的規章。 */
var ABBR = [];
function resolveAbbr(){
  var seen = {};
  ABBR = [];
  LAWS.forEach(function(l, i){
    var short = l.name.replace(/^中國科技大學/, '').replace(/^附設/, '').trim();
    if (short && short.length >= 2 && short !== l.name && !seen[short]){
      seen[short] = 1;
      ABBR.push({a: short, name: l.name, li: i});
    }
  });
  /* 長的先比，「附設專科部學則」才不會被「學則」先吃掉 */
  ABBR.sort(function(x, y){ return y.a.length - x.a.length; });
}
var CNV = {'〇':0,'零':0,'一':1,'ㄧ':1,'二':2,'兩':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9};
function cn2num(t){
  t = String(t || '');
  if (/^[0-9]+$/.test(t)) return parseInt(t, 10);
  var sec = 0, num = 0, ok = false;
  for (var i = 0; i < t.length; i++){
    var ch = t.charAt(i);
    if (CNV[ch] != null){ num = CNV[ch]; ok = true; }
    else if (ch === '十'){ sec += (num || 1) * 10; num = 0; ok = true; }
    else if (ch === '百'){ sec += (num || 1) * 100; num = 0; ok = true; }
    else return null;
  }
  var v = sec + num;
  return (ok && v > 0) ? v : null;
}
var NUMPAT = '[0-9]+|[一二三四五六七八九十百零〇兩ㄧ]+';
/* 查詢字串 → {key, label, rest} */
function parseArt(raw){
  var q = String(raw || '').replace(/[　\s]+/g, ' ').trim();
  if (!q) return null;
  var m = q.match(new RegExp('第\\s*(' + NUMPAT + ')\\s*條\\s*之\\s*(' + NUMPAT + ')'));
  if (m){
    var a = cn2num(m[1]), b = cn2num(m[2]);
    if (a && b) return {key:'C'+a+'-'+b, label:'第 '+a+' 條之 '+b, rest:q.replace(m[0],' ')};
  }
  m = q.match(new RegExp('第\\s*(' + NUMPAT + ')\\s*條'));
  if (m){
    var v = cn2num(m[1]);
    if (v) return {key:'C'+v, label:'第 '+v+' 條', rest:q.replace(m[0],' ')};
  }
  m = q.match(new RegExp('第\\s*(' + NUMPAT + ')\\s*點'));
  if (m){
    var p = cn2num(m[1]);
    if (p) return {key:'P'+p, label:'第 '+p+' 點', rest:q.replace(m[0],' ')};
  }
  return null;
}
function parseLawRef(rest){
  var t = String(rest || '').replace(/[《》〈〉「」『』，,、。\.]/g, '').replace(/[　\s]+/g, '');
  if (!t) return null;
  var best = null, i;
  for (i = 0; i < LAWS.length; i++){
    var nm = LAWS[i].name;
    if (nm.length >= 4 && t.indexOf(nm) > -1){
      if (!best || nm.length > best.name.length) best = {li:i, name:nm, lit:nm, via:'規章全名'};
    }
  }
  if (best) return best;
  for (i = 0; i < ABBR.length; i++){
    if (t.indexOf(ABBR[i].a) > -1)
      return {li:ABBR[i].li, name:ABBR[i].name, lit:ABBR[i].a, via:'簡稱「'+ABBR[i].a+'」'};
  }
  return null;
}

/* ---------------------------------------------------------------- 狀態 */
var S = { unit:'ALL', kind:'ALL', level:'ALL', law:null, open:{}, who:'S' };
var UNITS = __UNITS__;
var KINDS = __KINDS__;
var LEVELS = __LEVELS__;
var ASK_S = __ASK_S__;   /* 學生常問 */
var ASK_T = __ASK_T__;   /* 教職員常問 */

function tab(k){
  ['cover','nav','list','fit','help','src'].forEach(function(x){
    document.getElementById('p-'+x).className =
      'panel' + (x===k?' on':'') + (x==='src'||x==='help'||x==='list'||x==='fit' ? ' doc' : '');
    document.getElementById('t-'+x).setAttribute('aria-selected', x===k ? 'true':'false');
  });
  window.scrollTo({top:0});
}
function matchLaw(l){
  if (S.unit !== 'ALL' && l.sheet !== S.unit) return false;
  if (S.kind !== 'ALL' && l.kind !== S.kind) return false;
  if (S.level !== 'ALL' && (l.level || '未載') !== S.level) return false;
  return true;
}
function buildSide(){
  document.getElementById('units').innerHTML = UNITS.map(function(u){
    var n = LAWS.filter(function(l){ return u[0]==='ALL' || l.sheet===u[0]; }).length;
    return '<button class="stage" aria-pressed="'+(S.unit===u[0])+'" onclick="setU('+JSON.stringify(u[0]).replace(/"/g,'&quot;')+')">'
         + esc(u[1]) + '<span class="c">' + n + '</span></button>';
  }).join('');
  document.getElementById('kinds').innerHTML = KINDS.map(function(k){
    return '<button class="chip" aria-pressed="'+(S.kind===k)+'" onclick="setK('+JSON.stringify(k).replace(/"/g,'&quot;')+')">'
         + esc(k==='ALL'?'全部':k) + '</button>';
  }).join('');
  document.getElementById('levels').innerHTML = LEVELS.map(function(k){
    return '<button class="chip" aria-pressed="'+(S.level===k)+'" onclick="setL('+JSON.stringify(k).replace(/"/g,'&quot;')+')">'
         + esc(k==='ALL'?'全部':k) + '</button>';
  }).join('');
  document.getElementById('askg').innerHTML =
    [['S','學生常問'],['T','教職員常問']].map(function(g){
      return '<button class="chip" aria-pressed="'+(S.who===g[0])+'" onclick="setWho(\''+g[0]+'\')">'
           + g[1] + '</button>';
    }).join('');
  document.getElementById('ask').innerHTML = (S.who==='S'?ASK_S:ASK_T).map(function(a){
    return '<button onclick="ask('+JSON.stringify(a).replace(/"/g,'&quot;')+')">'+esc(a)+'</button>';
  }).join('');
}
function setWho(v){ S.who=v; buildSide(); }
function setU(v){ S.unit=v; S.law=null; buildSide(); render(); }
function setK(v){ S.kind=v; S.law=null; buildSide(); render(); }
function setL(v){ S.level=v; S.law=null; buildSide(); render(); }
function resetAll(){
  S.unit='ALL'; S.kind='ALL'; S.level='ALL'; S.law=null;
  document.getElementById('q').value='';
  buildSide(); render();
}
function ask(t){ S.law=null; document.getElementById('q').value=t; render(); window.scrollTo({top:0,behavior:'smooth'}); }
function toggle(i){ S.open[i]=!S.open[i]; render(); }
function openLaw(li){ S.law=li; render(); window.scrollTo({top:0}); }
function backToList(){ S.law=null; render(); window.scrollTo({top:0}); }

function meta(l){
  return esc(l.unit) + '　｜　' + esc(l.kind || '未分類')
       + '　｜　' + esc(l.level || '核定層級未載')
       + (l.date ? '　｜　' + esc(l.date) + ' 核定' : '');
}

function render(){
  var q = document.getElementById('q').value;
  var ts = terms(q);

  /* ---- 整份規章閱讀模式 */
  if (S.law != null){
    var l = LAWS[S.law], mine = BYLAW[S.law] || [];
    var h = ['<div class="lawhead">'];
    h.push('<h2>' + esc(l.name) + '</h2>');
    h.push('<div class="meta">' + meta(l) + '　｜　' + mine.length + ' 筆條文與點次');
    if (l.hist && l.hist.length) h.push('<br>沿革：' + esc(l.hist.join('　')));
    if (!mine.length) h.push('<br><b>彙編未附全文</b>，請逕洽主辦單位索取。');
    h.push('</div><div class="jump">');
    h.push('<a href="#" onclick="backToList();return false;">← 回到搜尋結果</a>');
    h.push('</div></div>');
    document.getElementById('lawhead').innerHTML = h.join('');
    document.getElementById('laws').innerHTML = '';
    document.getElementById('tips').innerHTML = '';
    document.getElementById('count').innerHTML =
      '整份規章閱讀模式　｜　共 <strong>' + mine.length + '</strong> 筆，依原文順序排列';
    document.getElementById('list').innerHTML = mine.length
      ? mine.map(function(c){ return card(c, ts); }).join('')
      : '<div class="empty">這一份規章在彙編中沒有附上全文。</div>';
    return;
  }
  document.getElementById('lawhead').innerHTML = '';

  var okLaw = {};
  LAWS.forEach(function(l){ if (matchLaw(l)) okLaw[l.i] = 1; });
  var rows = CARDS.filter(function(c){ return okLaw[c.l]; });

  /* ---- 條號定位 */
  var AQ = parseArt(q);
  if (AQ){
    var LQ = parseLawRef(AQ.rest);
    var all = CARDS.filter(function(c){ return c.k === AQ.key; });
    var exact = LQ ? all.filter(function(c){ return c.l === LQ.li; }) : [];
    var rowsA, msg, sub = '';
    if (exact.length){
      rowsA = exact;
      msg = '<b>' + esc(LQ.name) + '　' + esc(AQ.label) + '</b>';
      sub = '以' + esc(LQ.via) + '認出規章，直接定位到該條。';
    } else {
      rowsA = all.filter(function(c){ return okLaw[c.l]; });
      if (!rowsA.length && all.length) rowsA = all;
      if (LQ){
        msg = '<b>' + esc(LQ.name) + '</b> 沒有「' + esc(AQ.label) + '」';
        sub = '該份規章查無此條號，以下列出其他規章中條號相同的條文，供比對。';
      } else {
        msg = '<b>' + esc(AQ.label) + '</b>（未指定是哪一份規章）';
        sub = '請在條號前加上規章名稱，例如「學則第 15 條」，才能直接定位。';
      }
    }
    var leftover = AQ.rest;
    if (LQ && LQ.lit) leftover = leftover.split(LQ.lit).join(' ');
    var ts2 = terms(leftover);
    if (ts2.length && rowsA.length > 1){
      rowsA = rowsA.map(function(c){
        return {c:c, sc:score(c.t, ts2) + score(LAWS[c.l].name, ts2, 3) * 4};
      }).sort(function(x, y){ return y.sc - x.sc; }).map(function(o){ return o.c; });
    }
    document.getElementById('laws').innerHTML =
      '<div class="locate">已解讀為：' + msg
      + '<span class="m">' + sub + '　條號不分空格，「第15條」「第 15 條」「第十五條」皆可。</span></div>';
    var nL = {};
    rowsA.forEach(function(c){ nL[c.l] = 1; });
    document.getElementById('count').innerHTML =
      '共 <strong>' + rowsA.length + '</strong> 筆，分屬 <strong>'
      + Object.keys(nL).length + '</strong> 份規章　｜　條號定位模式';
    document.getElementById('tips').innerHTML = '';
    document.getElementById('list').innerHTML = rowsA.length
      ? rowsA.slice(0, 300).map(function(c){ return card(c, ts2); }).join('')
      : '<div class="empty">彙編的 ' + LAWS.length + ' 份規章中，沒有「' + esc(AQ.label)
        + '」這一條。請確認條號，或改用關鍵字查詢。</div>';
    return;
  }

  if (ts.length){
    var pin = {};
    var LR0 = parseLawRef(q);
    if (LR0){
      /* 整句幾乎就是規章名稱時才置頂，只是順帶提到就給較低權重 */
      var rest0 = (LR0.lit ? q.split(LR0.lit).join('') : q)
                  .replace(/[　\s《》〈〉「」『』，,、。的中與和及跟有關於之裡內]/g, '');
      pin[LR0.li] = rest0.length <= 2 ? 9000 : 3000;
    }
    var hits = rows.map(function(c){
      var l = LAWS[c.l], head = c.t.slice(0, 160);
      var sc = score(l.name, ts, 3) * 6
             + score(l.unit, ts, 3) * 3
             + score(c.n, ts, 3) * 4
             + score(c.h, ts, 3) * 2
             + score(head, ts) * 4
             + score(c.t, ts, 3) * 3
             + score(c.t, ts);
      return {c:c, sc:sc, pin:(pin[c.l] || 0)};
    }).filter(function(o){ return o.sc > 0 || o.pin > 0; });
    var best = 0;
    hits.forEach(function(o){ if (o.sc > best) best = o.sc; });
    var cut = best * 0.3;
    hits = hits.filter(function(o){ return o.pin > 0 || o.sc >= cut; });
    hits.sort(function(a, b){ return (b.pin - a.pin) || (b.sc - a.sc); });

    var agg = {};
    hits.forEach(function(o){
      var k = o.c.l;
      if (!agg[k]) agg[k] = {l:LAWS[k], n:0, sc:0, pin:o.pin};
      agg[k].n++; agg[k].sc = Math.max(agg[k].sc, o.sc);
    });
    var la = Object.keys(agg).map(function(k){ return agg[k]; });
    la.sort(function(a,b){ return (b.pin - a.pin) || (b.sc - a.sc) || (b.n - a.n); });
    document.getElementById('laws').innerHTML = la.length
      ? '<div class="laws"><h3>相關規章　｜　點名稱可讀整份全文</h3>'
        + la.slice(0, 8).map(function(a){
            return '<button class="lawbtn" onclick="openLaw(' + a.l.i + ')"><b>' + esc(a.l.name) + '</b>'
                 + '<span class="m">' + meta(a.l) + '　｜　命中 ' + a.n + ' 筆</span></button>';
          }).join('')
        + (la.length > 8 ? '<div class="why" style="font-size:14.4px;color:var(--dim)">另有 '
            + (la.length - 8) + ' 份規章有命中，請加關鍵字或用左側單位縮小範圍。</div>' : '')
        + '</div>'
      : '';
    rows = hits.map(function(o){ return o.c; });
  } else {
    document.getElementById('laws').innerHTML = '';
  }

  var nLaw = {};
  rows.forEach(function(c){ nLaw[c.l] = 1; });
  document.getElementById('count').innerHTML =
    '共 <strong>' + rows.length + '</strong> 筆條文與點次，分屬 <strong>'
    + Object.keys(nLaw).length + '</strong> 份規章'
    + (ts.length ? '　｜　依相關性排序' : '　｜　依彙編原順序排列，可用上方搜尋或左側篩選縮小範圍');
  document.getElementById('tips').innerHTML = '';
  document.getElementById('list').innerHTML = rows.length
    ? rows.slice(0, 300).map(function(c){ return card(c, ts); }).join('')
      + (rows.length > 300 ? '<div class="empty">結果超過 300 筆，僅顯示前 300 筆。請再加關鍵字，或點上方「相關規章」讀整份。</div>' : '')
    : '<div class="empty">沒有符合的條文。試試換個講法，或按「清除全部篩選」。<br>'
      + '本頁只收錄 115 學年度彙編的 ' + LAWS.length + ' 份校內規章，中央法規不在其中。</div>';
}

function card(c, ts){
  var l = LAWS[c.l];
  var h = ['<article class="card">'];
  h.push('<h4>' + hl(l.name + '　' + c.n, ts) + '</h4>');
  if (c.h) h.push('<div class="path">' + esc(c.h) + '</div>');
  h.push('<div class="tags">');
  h.push('<span class="tg st">' + esc(l.unit) + '</span>');
  if (l.kind) h.push('<span class="tg kd">' + esc(l.kind) + '</span>');
  if (l.level) h.push('<span class="tg lv">' + esc(l.level) + '</span>');
  if (l.date) h.push('<span class="tg dt">' + esc(l.date) + ' 核定</span>');
  h.push('</div>');
  var open = !!S.open[c.i];
  var cls = 'body' + (open || c.t.length < 200 ? '' : ' clip');
  h.push('<div class="' + cls + '">' + hl(c.t, ts) + '</div>');
  if (c.t.length >= 200)
    h.push('<button class="more" onclick="toggle(' + c.i + ')">' + (open ? '收合' : '展開全文') + '</button>');
  h.push('<div class="links">');
  h.push('<a href="#" onclick="openDrawer(' + c.i + ');return false;">側邊預覽</a>');
  if (S.law == null)
    h.push('<a href="#" onclick="openLaw(' + c.l + ');return false;">讀整份規章</a>');
  h.push('</div></article>');
  return h.join('');
}

function openDrawer(i){
  var c = CARDS[i];
  if (!c) return;
  var l = LAWS[c.l], mine = BYLAW[c.l] || [];
  document.getElementById('dwMeta').textContent = l.name + (c.h ? '　·　' + c.h : '');
  document.getElementById('dwTitle').textContent = c.n;
  var note = [meta(l)];
  if (l.hist && l.hist.length) note.push('沿革 ' + l.hist.length + ' 筆');
  document.getElementById('dwNote').innerHTML = note.join('　｜　');
  var b = ['<div class="dw-nav">'];
  mine.forEach(function(x){
    b.push('<button aria-current="' + (x.i === c.i) + '" onclick="openDrawer(' + x.i + ')">'
         + esc(x.n) + '</button>');
  });
  b.push('</div>');
  b.push('<h5>' + esc(c.n) + (c.h ? '　（' + esc(c.h) + '）' : '') + '</h5>');
  b.push('<div class="sec">' + esc(c.t) + '</div>');
  if (l.hist && l.hist.length){
    b.push('<h5>沿革</h5><div class="sec">' + esc(l.hist.join('\n')) + '</div>');
  }
  b.push('<div class="why">以上文字逐字取自 115 學年度全校法規彙編，未經改寫。引用前請以彙編原檔與權責單位公告確認版本。</div>');
  var dw = document.getElementById('dwBody');
  dw.innerHTML = b.join('');
  dw.scrollTop = 0;
  document.getElementById('drawer').hidden = false;
  document.getElementById('scrim').hidden = false;
}
function closeDrawer(){
  document.getElementById('drawer').hidden = true;
  document.getElementById('scrim').hidden = true;
}
document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closeDrawer(); });

function buildToc(){
  var out = [], sheet = '';
  LAWS.forEach(function(l){
    if (l.sheet !== sheet){ sheet = l.sheet; out.push('<h2>' + esc(sheet) + '</h2>'); }
    var n = (BYLAW[l.i] || []).length;
    out.push('<p style="margin:3px 0"><a href="#" style="color:var(--navy);text-decoration:none"'
           + ' onclick="tab(\'nav\');openLaw(' + l.i + ');return false;">' + esc(l.name) + '</a>'
           + '<span style="color:var(--dim);font-size:14.9px">　' + esc(l.kind || '未分類')
           + '　·　' + esc(l.level || '核定層級未載')
           + (l.date ? '　·　' + esc(l.date) : '')
           + (n ? '　·　' + n + ' 筆' : '　·　彙編未附全文')
           + '</span></p>');
  });
  document.getElementById('toc').innerHTML = out.join('');
}

resolveAbbr();
buildSide();
buildToc();
render();
(function(){
  var m = location.search.match(/[?&]q=([^&]*)/);
  if (m){ tab('nav'); document.getElementById('q').value = decodeURIComponent(m[1].replace(/\+/g,' ')); render(); }
})();

/* ==================================================================
   法規縫合：教育部法規（技職選輯）× 本校規章（115 彙編）
   ST 由建置程式產生，內含教育部法規清單、引用配對、義務條文與主題盤點。
   ================================================================== */
var ST = __STITCH__;
var TLAW = ST.tlaws;
var FITV = 'chg';
var TVET = 'https://tangch-tw.github.io/tvet-law/';

function rocs(a){ return a ? a[0] + '/' + a[1] + '/' + a[2] : '未載'; }
function rocd(s){
  if (!s) return '未載';
  s = String(s);
  return (+s.slice(0, 4) - 1911) + '/' + (+s.slice(4, 6)) + '/' + (+s.slice(6, 8));
}
function gapYears(p){
  if (!p.cd || !p.td) return 0;
  return (p.td[0] - p.cd[0]) + (p.td[1] - p.cd[1]) / 12;
}
function tlink(name){
  return '<a href="' + TVET + '?q=' + encodeURIComponent(name)
       + '" target="_blank" rel="noopener" style="color:var(--navy)">查教育部原文 ↗</a>';
}
function clink(li, label){
  return '<a href="#" onclick="tab(\'nav\');openLaw(' + li + ');return false;"'
       + ' style="color:var(--navy)">' + esc(label) + '</a>';
}
function appNote(t){
  return t.app ? '<div class="note" style="margin-top:6px;background:var(--amberbg);'
       + 'border:1px solid var(--amber);color:var(--amber);border-radius:6px;padding:7px 10px;'
       + 'font-size:14.4px">適用性提醒：' + esc(t.app) + '</div>' : '';
}

function fitNav(){
  var tabs = [
    ['chg', '建議檢視 ' + ST.n.chg],
    ['pair', '已對接 ' + ST.n.pairs],
    ['topic', '主題盤點 ' + ST.topics.length],
    ['obl', '教育部要求學校自訂 ' + ST.n.obls]
  ];
  document.getElementById('fitnav').innerHTML = tabs.map(function(t){
    return '<button class="chip" aria-pressed="' + (FITV === t[0]) + '" onclick="setFit(\''
         + t[0] + '\')">' + t[1] + '</button>';
  }).join('');
}
function setFit(v){ FITV = v; fitNav(); fitBody(); }

function fitBody(){
  var h = [];
  if (FITV === 'chg'){
    var chg = ST.pairs.filter(function(p){ return p.dv.n > 0; })
      .sort(function(a, b){ return b.dv.n - a.dv.n || gapYears(b) - gapYears(a); });
    h.push('<p>以下 ' + chg.length + ' 組，是本校規章核定之後，其援引的教育部法規<b>確實動過條文</b>。'
         + '排序依變動條數，條數多的優先檢視。變動條次取自全國法規資料庫，'
         + '點條次右側連結可開啟教育部現行原文逐條核對。</p>');
    h.push('<table><tr><th>本校規章</th><th>核定</th><th>援引的教育部法規</th>'
         + '<th style="white-space:nowrap">核定後變動</th><th>變動條次</th></tr>');
    chg.forEach(function(p){
      var c = LAWS[p.c], t = TLAW[p.t], d = p.dv;
      var bits = [];
      if (d.c.length) bits.push('修正 <b>' + d.c.length + '</b> 條');
      if (d.a.length) bits.push('增訂 <b>' + d.a.length + '</b> 條');
      if (d.d.length) bits.push('刪除 <b>' + d.d.length + '</b> 條');
      var arts = d.c.concat(d.a.map(function(x){ return x + '（增訂）'; }))
                    .concat(d.d.map(function(x){ return x + '（刪除）'; }));
      var show = arts.slice(0, 10).join('、')
               + (arts.length > 10 ? ' 等 ' + arts.length + ' 條' : '');
      h.push('<tr><td>' + clink(p.c, c.name.replace('中國科技大學','')) + '<br>'
           + '<span style="color:var(--dim);font-size:13.8px">' + esc(c.unit) + '　'
           + esc(p.at.join('、')) + '</span></td>'
           + '<td style="white-space:nowrap">' + rocs(p.cd) + '</td>'
           + '<td>' + esc(t.name) + '<br>' + tlink(t.name)
           + (t.app ? '<br><span style="color:var(--amber);font-size:13.8px">' + esc(t.app) + '</span>' : '')
           + '</td>'
           + '<td style="white-space:nowrap">' + bits.join('<br>')
           + '<br><span style="color:var(--dim);font-size:13.8px">'
           + rocd(d.old) + ' → ' + rocd(d.cur) + '</span>'
           + '<br><span style="color:var(--dim);font-size:13.8px">'
           + (d.src === 'diff' ? '逐條比對' : '沿革記載') + '</span></td>'
           + '<td style="font-size:14.9px;line-height:1.8">' + esc(show) + '</td></tr>');
    });
    h.push('</table>');
    h.push('<h3 style="margin-top:22px">其餘 ' + (ST.n.none + ST.n.unk) + ' 組</h3>');
    h.push('<table><tr><th>結果</th><th>組數</th><th>說明</th></tr>'
         + '<tr><td>核定後上位法規未再修正</td><td><b>' + ST.n.none + '</b></td>'
         + '<td>該教育部法規最近一次修正日期在本校規章核定日之前，核定時所依據的條文即為現行條文。</td></tr>'
         + '<tr><td>無從查證</td><td><b>' + ST.n.unk + '</b></td>'
         + '<td>所援引者為行政規則（要點、注意事項、處理原則等），全國法規資料庫無沿革及歷史條文，'
         + '無法以本方法比對，請權責單位逕洽主管司處確認最新版本。</td></tr></table>');
  }

  if (FITV === 'pair'){
    var by = {};
    ST.pairs.forEach(function(p){ (by[LAWS[p.c].sheet] = by[LAWS[p.c].sheet] || []).push(p); });
    var keys = Object.keys(by).sort(function(a,b){ return by[b].length - by[a].length; });
    h.push('<p>本校 ' + (function(){var s={};ST.pairs.forEach(function(p){s[p.c]=1;});return Object.keys(s).length;})()
         + ' 份規章在條文中明確寫出教育部法規名稱，共 ' + ST.pairs.length + ' 組關係，依單位分列。'
         + '這是文件寫死的對應，可直接作為盤點依據。</p>');
    keys.forEach(function(k){
      h.push('<h3>' + esc(k) + '　<span style="color:var(--dim);font-size:14.9px">'
           + by[k].length + ' 組</span></h3>');
      h.push('<table><tr><th>本校規章</th><th>出處</th><th>援引的教育部法規</th><th>狀態</th></tr>');
      by[k].forEach(function(p){
        var c = LAWS[p.c], t = TLAW[p.t];
        h.push('<tr><td>' + clink(p.c, c.name.replace('中國科技大學','')) + '</td>'
             + '<td style="white-space:nowrap">' + esc(p.at.join('、')) + '</td>'
             + '<td>' + esc(t.name) + '　' + tlink(t.name) + '</td>'
             + '<td style="white-space:nowrap">' + (p.dv.n > 0
                 ? '<b style="color:var(--rose)">建議檢視</b><br><span style="font-size:13.8px">變動 '
                   + p.dv.n + ' 條</span>'
                 : (p.dv.k === 'none' ? '核定後未修正'
                    : '<span style="color:var(--amber)">無從查證</span>')) + '</td></tr>');
      });
      h.push('</table>');
    });
  }

  if (FITV === 'topic'){
    h.push('<p>依法規名稱的關鍵詞歸類，看每個主題兩邊各有哪些。'
         + '<b>這一欄只供盤點，不代表應該對接。</b>有些教育部法規本來就直接適用、不需要校內規章，'
         + '有些則是本校不適用。</p>');
    h.push('<table><tr><th>主題</th><th>教育部法規</th><th>本校規章</th><th>已明確援引</th><th>備註</th></tr>');
    ST.topics.forEach(function(t, i){
      var gap = t.t.length && t.c.length && !t.linked.length;
      h.push('<tr><td><a href="#" onclick="showTopic(' + i + ');return false;" style="color:var(--navy)"><b>'
           + esc(t.name) + '</b></a></td>'
           + '<td>' + t.t.length + ' 部</td><td>' + t.c.length + ' 份</td>'
           + '<td>' + t.linked.length + ' 部</td>'
           + '<td>' + (gap ? '<b style="color:var(--rose)">本校有規章但未援引，建議檢視</b>'
                           : (t.c.length ? '' : '本校無對應規章，多屬直接適用')) + '</td></tr>');
    });
    h.push('</table><div id="topicbox"></div>');
  }

  if (FITV === 'obl'){
    h.push('<p>教育部法規中明文要求學校自行訂定、經校務會議通過或納入學則的條文，共 '
         + ST.obls.length + ' 筆。各單位可逐條檢查本校有沒有對應的規章。'
         + '已排除規範國立學校與僅適用高級中等學校者。</p>');
    var byl = {};
    ST.obls.forEach(function(o){ (byl[o.t] = byl[o.t] || []).push(o); });
    Object.keys(byl).forEach(function(ti){
      var t = TLAW[ti];
      h.push('<h3>' + esc(t.name) + '　<span style="color:var(--dim);font-size:14.9px">選輯第 '
           + byl[ti][0].p + ' 頁　' + tlink(t.name) + '</span></h3>');
      h.push(appNote(t));
      byl[ti].forEach(function(o){
        h.push('<div class="note" style="border:1px solid var(--line);border-left:3px solid var(--navy);'
             + 'border-radius:6px;padding:9px 12px;margin:6px 0;font-size:15.5px;line-height:1.85">'
             + '<b>' + esc(o.n) + '</b>　<span style="color:var(--rose)">「' + esc(o.hit) + '」</span><br>'
             + esc(o.txt).replace(/\n/g, '<br>') + '</div>');
      });
    });
  }
  document.getElementById('fitbody').innerHTML = h.join('');
}

function showTopic(i){
  var t = ST.topics[i], h = [];
  h.push('<h3>' + esc(t.name) + '</h3>');
  h.push('<table><tr><th style="width:50%">教育部法規（' + t.t.length + '）</th>'
       + '<th>本校規章（' + t.c.length + '）</th></tr><tr><td style="vertical-align:top">');
  h.push(t.t.length ? t.t.map(function(ti){
    var x = TLAW[ti];
    return '• ' + esc(x.name) + '　' + tlink(x.name)
         + (t.linked.indexOf(ti) > -1 ? '　<b style="color:var(--navy)">已被援引</b>' : '')
         + (x.app ? '<br><span style="color:var(--amber);font-size:13.8px">　' + esc(x.app) + '</span>' : '');
  }).join('<br>') : '（無）');
  h.push('</td><td style="vertical-align:top">');
  h.push(t.c.length ? t.c.map(function(ci){
    return '• ' + clink(ci, LAWS[ci].name.replace('中國科技大學',''))
         + '<br><span style="color:var(--dim);font-size:13.8px">　' + esc(LAWS[ci].unit)
         + '　' + esc(LAWS[ci].date || '') + '</span>';
  }).join('<br>') : '（無）');
  h.push('</td></tr></table>');
  document.getElementById('topicbox').innerHTML = h.join('');
  document.getElementById('topicbox').scrollIntoView({behavior:'smooth', block:'start'});
}

fitNav();
fitBody();
