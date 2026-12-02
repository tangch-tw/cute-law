# -*- coding: utf-8 -*-
"""組出單一檔案的 index.html。"""
import json, re
from collections import OrderedDict, Counter

D = json.load(open('/home/claude/cute-law/cute_data.json', encoding='utf-8'))
LAWS, CARDS = D['laws'], D['cards']

sheets = OrderedDict()
for l in LAWS:
    sheets[l['sheet']] = sheets.get(l['sheet'], 0) + 1
UNITS = [['ALL', '全部（%d 份）' % len(LAWS)]] + [[s, s] for s in sheets]

kc = Counter(l['kind'] or '未分類' for l in LAWS)
KINDS = ['ALL'] + [k for k, v in kc.most_common() if v >= 3]
lc = Counter(l['level'] or '未載' for l in LAWS)
LEVELS = ['ALL'] + [k for k, v in lc.most_common() if v >= 5]

ASK_S = ['有哪些獎學金', '宿舍怎麼申請', '請假怎麼辦', '學分抵免', '休學退學復學',
         '轉系轉學程', '工讀金', '急難救助', '學雜費減免', '畢業門檻',
         '成績不及格', '校外實習', '學生獎懲', '學生申訴', '學位考試', '學則第15條']
ASK_T = ['兼任教師鐘點', '教師評審升等', '差旅費報支', '採購作業', '經費核銷',
         '場地借用', '教師請假', '退休撫卹資遣', '產學合作計畫', '研究計畫助理',
         '性別平等', '資訊安全', '安全衛生', '內部控制', '委員會設置', '教職員獎懲']

nchar = sum(len(c['t']) for c in CARDS)
# 彙編未附全文者：該規章沒有任何條文卡片
has_card = set(c['l'] for c in CARDS)
n_notext = sum(1 for i in range(len(LAWS)) if i not in has_card)
meta = {'src': '中國科技大學 115 學年度全校法規彙編',
        'nlaw': len(LAWS), 'ncard': len(CARDS), 'nchar': nchar}
slim = {'meta': meta,
        'laws': [{k: l[k] for k in ('name', 'unit', 'sheet', 'kind', 'level', 'date', 'hist')}
                 for l in LAWS],
        'cards': [{k: v for k, v in c.items() if k != 'i'} for c in CARDS]}

head = open('/home/claude/cute-law/_head.html', encoding='utf-8').read()
body = open('/home/claude/cute-law/body.html', encoding='utf-8').read()
app = open('/home/claude/cute-law/app.js', encoding='utf-8').read()

stitch = open('/home/claude/stitch/stitch_data.json', encoding='utf-8').read()
rep = {
    '__STITCH__': stitch,
    '__DATA__': json.dumps(slim, ensure_ascii=False, separators=(',', ':')),
    '__UNITS__': json.dumps(UNITS, ensure_ascii=False),
    '__KINDS__': json.dumps(KINDS, ensure_ascii=False),
    '__LEVELS__': json.dumps(LEVELS, ensure_ascii=False),
    '__ASK_S__': json.dumps(ASK_S, ensure_ascii=False),
    '__ASK_T__': json.dumps(ASK_T, ensure_ascii=False),
    '__NLAW__': str(len(LAWS)),
    '__NCARD__': '{:,}'.format(len(CARDS)),
    '__NUNIT__': str(len(set(l['unit'] for l in LAWS))),
    '__NCHAR__': '%.1f' % (nchar / 10000.0),
    '__NSHEET__': str(len(sheets)),
    '__NNOTEXT__': str(n_notext),
}
for k, v in rep.items():
    app = app.replace(k, v)
    body = body.replace(k, v)
    head = head.replace(k, v)

out = head + '\n' + body + '\n<script>\n' + app + '\n</script>\n</body>\n</html>\n'
left = re.findall(r'__[A-Z]+__', out)
assert not left, left
open('/home/claude/cute-law/index.html', 'w', encoding='utf-8').write(out)
print('index.html %.2f MB｜規章 %d｜卡片 %d｜單位分頁 %d｜全文 %.1f 萬字'
      % (len(out.encode()) / 1048576.0, len(LAWS), len(CARDS), len(sheets), nchar / 10000.0))
print('種類選項', KINDS)
print('層級選項', LEVELS)
