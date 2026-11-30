# -*- coding: utf-8 -*-
"""把教育部法規（技職選輯）與本校規章（115 彙編）對起來，產生縫合資料。

三種關係，可靠度由高到低：
  1 引用：校內規章全文中出現教育部法規全名，這是文件寫死的，不會錯。
  2 時序：引用成立後，比較兩邊日期，上位法規較新者標示建議檢視。
  3 主題：以關鍵詞歸類，只供盤點，必須人工確認。
另外抽出教育部法規中「要求學校自訂規章」的條文，供各單位對照自己有沒有訂。
"""
import json, re
from collections import defaultdict

tv = json.load(open('/home/claude/tvet/tvet_data.json', encoding='utf-8'))
cu = json.load(open('/home/claude/cute-law/cute_data.json', encoding='utf-8'))
TL, TC, CL, CC = tv['laws'], tv['cards'], cu['laws'], cu['cards']

CBY = defaultdict(list)
for c in CC:
    CBY[c['l']].append(c)


def roc(h, from_hist=True):
    m = re.search(r'民國\s*(\d{2,3})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日', str(h or '')) \
        if from_hist else None
    if not m:
        m = re.search(r'(\d{2,3})\s*[/年.\-]\s*(\d{1,2})\s*[/月.\-]\s*(\d{1,2})', str(h or ''))
    return tuple(int(x) for x in m.groups()) if m else None


# ------------------------------------------------ 適用性：避免把不適用的標成缺口
def applicability(t):
    n, cat = t['name'], t['cat']
    if n.startswith('國立'):
        return '本校為私立學校，本法規規範國立學校，原則不適用'
    if cat.startswith('參') or (('高級中等' in n) and ('以上' not in n)):
        return '規範高級中等學校，本校無附設高中部者不適用'
    if re.search(r'(補助|獎勵補助|獎補助).*(要點|原則|計畫)', n) or n.startswith('教育部補助'):
        return '屬補助計畫規定，依各年度計畫公告辦理，未必需訂校內規章'
    if '私立' in n and '退場' in n:
        return '退場條例相關，平時備查即可'
    return ''


# ------------------------------------------------ 1 引用與 2 時序
pairs = []
for ti, t in enumerate(TL):
    nm = t['name']
    if len(nm) < 4:
        continue
    td = roc(t['hist'])
    for ci, cards in CBY.items():
        where = [c for c in cards if nm in c['t']]
        if not where:
            continue
        cd = roc(CL[ci]['date'], from_hist=False)
        pairs.append({
            'c': ci, 't': ti,
            'at': [w['n'] for w in where][:6],
            'cd': list(cd) if cd else None,
            'td': list(td) if td else None,
            'late': bool(td and cd and td > cd),
        })
late = [p for p in pairs if p['late']]

# ------------------------------------------------ 2b 逐條比對：核定後上位法規實際動了哪幾條
# 資料來源：全國法規資料庫。23 部法規可取得歷史條文，逐條文字比對；
# 其餘以沿革記載之修正條次為依據（narr.json）；無 pcode 之行政規則無沿革可查。
DA = json.load(open('/home/claude/stitch/diffdata/lawdiff_all.json', encoding='utf-8'))
CURD = json.load(open('/home/claude/stitch/curdates.json', encoding='utf-8'))
NARR = json.load(open('/home/claude/stitch/narr.json', encoding='utf-8'))


def ad(r):
    return (r[0] + 1911) * 10000 + r[1] * 100 + r[2]


def diffof(p):
    """回傳該配對的變動統計。k: chg 有變動／none 核定後未修正／unk 無從查證。"""
    pc = TL[p['t']].get('pcode')
    if not pc or not p['cd']:
        return {'k': 'unk', 'why': '該法規為行政規則，全國法規資料庫無沿革及歷史條文',
                'c': [], 'a': [], 'd': []}
    cd = ad(p['cd'])
    hit = DA.get('%s_%d' % (pc, cd))
    if hit:
        return {'k': 'chg', 'src': 'diff', 'old': hit['old'], 'cur': hit['cur'],
                'c': hit['c'], 'a': hit['a'], 'd': hit['d']}
    cur = int(CURD[pc]) if pc in CURD else None
    if pc in NARR:
        ev = [e for e in NARR[pc] if int(e['d']) > cd]
        if ev:
            c, a, d = [], [], []
            for e in ev:
                c += e['c']; a += e['a']; d += e['x']
            return {'k': 'chg', 'src': 'hist', 'old': ev[-1]['prev'], 'cur': ev[0]['d'],
                    'c': c, 'a': a, 'd': d, 'txt': ' / '.join(e['txt'] for e in ev)}
    if cur is not None and cur <= cd:
        return {'k': 'none', 'cur': str(cur), 'c': [], 'a': [], 'd': []}
    if cur is None:
        return {'k': 'unk', 'why': '未取得該法規現行修正日期', 'c': [], 'a': [], 'd': []}
    return {'k': 'unk', 'why': '核定後上位法規曾修正，但未能取得歷史條文供比對',
            'cur': str(cur), 'c': [], 'a': [], 'd': []}


for p in pairs:
    dv = diffof(p)
    dv['n'] = len(dv['c']) + len(dv['a']) + len(dv['d'])
    p['dv'] = dv
chg = [p for p in pairs if p['dv']['n'] > 0]

# ------------------------------------------------ 要求學校自訂規章的條文
OBL = re.compile(
    r'(由(各)?(該)?學校(自行)?(訂定|訂之|定之|另定|規定)'
    r'|學校應(自行)?(訂定|訂立|擬訂|明定|定之)'
    r'|經(學校)?校務會議(通過|審議通過|訂定)'
    r'|納入學則|列入學則|於學則(中)?(明定|定之|規定)'
    r'|學校(應|得)訂定[^。]{0,20}(辦法|規定|要點|規則|基準))')
obls = []
for c in TC:
    m = OBL.search(c['t'])
    if not m:
        continue
    t = TL[c['l']]
    if applicability(t).startswith('本校為私立') or applicability(t).startswith('規範高級'):
        continue
    obls.append({'t': c['l'], 'n': c['n'], 'p': c['p'],
                 'txt': c['t'][:600], 'hit': m.group(0)})

# ------------------------------------------------ 3 主題
TOPIC = [
    ('校外實習與實習課程', ['實習']),
    ('產學合作', ['產學']),
    ('教師資格、升等與評審', ['教師資格', '升等', '資格審定', '教師評審', '送審']),
    ('教師聘任與兼任', ['兼任', '聘任', '遴聘', '專業技術人員']),
    ('招生、入學與轉學', ['招生', '入學', '轉學', '甄審', '保送']),
    ('學雜費、減免與就學貸款', ['學雜費', '減免', '收取費用', '就學貸款']),
    ('學位、論文與畢業', ['學位', '論文', '畢業']),
    ('同等學力與學歷採認', ['同等學力', '學歷採認', '學力鑑定', '檢覈']),
    ('僑生、外國學生與陸港澳生', ['僑生', '外國學生', '港澳', '大陸地區', '境外', '新住民']),
    ('遠距教學', ['遠距']),
    ('推廣教育與繼續教育', ['推廣教育', '繼續教育', '進修']),
    ('學術倫理', ['學術倫理']),
    ('系所增設、調整與總量', ['增設', '調整', '總量', '學位學程', '設立變更停辦']),
    ('評鑑與品質保證', ['評鑑', '品質保證']),
    ('校務基金與財務', ['校務基金', '預算', '會計', '經費']),
    ('獎補助計畫', ['獎勵補助', '補助', '深耕']),
    ('學生事務與輔導', ['學生事務', '輔導', '獎懲', '申訴', '團體保險', '住宿']),
    ('技職教育政策與制度', ['技術及職業教育', '技職']),
]
pair_t = defaultdict(set)
for p in pairs:
    pair_t[p['t']].add(p['c'])
topics = []
for name, keys in TOPIC:
    tn = [i for i, l in enumerate(TL) if any(k in l['name'] for k in keys)]
    cn = [i for i, l in enumerate(CL) if any(k in l['name'] for k in keys)]
    linked = [i for i in tn if pair_t.get(i)]
    topics.append({'name': name, 'keys': keys, 't': tn, 'c': cn, 'linked': linked})

slim_t = [{'name': l['name'], 'cat': l['cat'], 'group': l['group'], 'hist': l['hist'],
           'page': l['page'], 'pcode': l['pcode'], 'app': applicability(l)} for l in TL]
out = {'tlaws': slim_t, 'pairs': pairs, 'obls': obls, 'topics': topics,
       'n': {'pairs': len(pairs), 'late': len(late), 'obls': len(obls),
             'chg': len(chg),
             'none': sum(1 for p in pairs if p['dv']['k'] == 'none'),
             'unk': sum(1 for p in pairs if p['dv']['k'] == 'unk')}}
json.dump(out, open('/home/claude/stitch/stitch_data.json', 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))

print('引用配對 %d（涉及校內 %d 份、教育部 %d 部）'
      % (len(pairs), len(set(p['c'] for p in pairs)), len(set(p['t'] for p in pairs))))
print('年份落差（上位法規日期晚於核定日）%d 組' % len(late))
print('實際有條文變動 %d 組｜核定後未修正 %d 組｜無從查證 %d 組'
      % (len(chg), sum(1 for p in pairs if p['dv']['k'] == 'none'),
         sum(1 for p in pairs if p['dv']['k'] == 'unk')))
print()
print('變動條數排序（前 20）：')
for p in sorted(chg, key=lambda x: -x['dv']['n'])[:20]:
    dv = p['dv']
    print('  修%2d 新%d 刪%d｜%s｜%s ← %s（%s→%s，%s）'
          % (len(dv['c']), len(dv['a']), len(dv['d']), CL[p['c']]['sheet'],
             CL[p['c']]['name'][:26], TL[p['t']]['name'][:22],
             dv['old'], dv['cur'], '逐條比對' if dv.get('src') == 'diff' else '沿革記載'))
print('要求學校自訂規章的條文 %d 筆（已排除國立與高中專屬者）' % len(obls))
print('不適用註記：', sum(1 for x in slim_t if x['app']), '部教育部法規有註記')
print()
print('主題盤點：')
for t in topics:
    gap = '　← 本校有規章但未援引' if (t['t'] and t['c'] and not t['linked']) else ''
    print('  %-22s 教育部 %2d／本校 %2d／已援引 %d%s'
          % (t['name'], len(t['t']), len(t['c']), len(t['linked']), gap))
