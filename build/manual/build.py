# -*- coding: utf-8 -*-
"""把 full.html 的附錄換成目前資料的實際內容，輸出 full.built.html。

附錄一到三的數字跟著 cute_data.json 走，彙編更新後重跑即可，
手冊內文則刻意不寫死份數，不必跟著改。
"""
import io, json, re, datetime
from collections import Counter

SRC = '/home/claude/cute-law/manual/full.html'
OUT = '/home/claude/cute-law/manual/full.built.html'
D = json.load(open('/home/claude/cute-law/cute_data.json', encoding='utf-8'))
LAWS, CARDS = D['laws'], D['cards']

has_card = set(c['l'] for c in CARDS)
n_notext = sum(1 for i in range(len(LAWS)) if i not in has_card)
nchar = sum(len(c['t']) for c in CARDS)

ROC = datetime.date.today()
asof = '資料版本　中華民國 %d 年 %d 月 %d 日；共 %d 份規章、%s 筆條文與點次、%d 個登載單位、%.1f 萬字全文' % (
    ROC.year - 1911, ROC.month, ROC.day, len(LAWS),
    '{:,}'.format(len(CARDS)), len(set(l['unit'] for l in LAWS)), nchar / 10000.0)


def table(rows, headers, numcol=True, long=True):
    cls = ' class="long"' if long else ''
    h = ['<table%s>' % cls, '<thead><tr>' +
         ''.join('<th>%s</th>' % x for x in headers) + '</tr></thead>']
    for r in rows:
        tds = []
        for i, v in enumerate(r):
            cls2 = ' class="n"' if (numcol and i == len(r) - 1) else ''
            tds.append('<td%s>%s</td>' % (cls2, v))
        h.append('<tr>' + ''.join(tds) + '</tr>')
    h.append('</table>')
    return '\n'.join(h)


# 附錄一　單位一覽（依彙編分頁順序）
seen, order = set(), []
for l in LAWS:
    if l['sheet'] not in seen:
        seen.add(l['sheet']); order.append(l['sheet'])
cs = Counter(l['sheet'] for l in LAWS)
rows = [(s, '{:,}'.format(cs[s])) for s in order]
rows.append(('<b>合計</b>', '<b>%s</b>' % '{:,}'.format(len(LAWS))))
unit_table = table(rows, ['單位分頁', '規章份數'])

# 附錄二　法規種類
ck = Counter((l['kind'] or '未載') for l in LAWS)
kind_table = table([(k, '{:,}'.format(v)) for k, v in ck.most_common()],
                   ['法規種類', '份數'])

# 附錄三　核定層級
cl = Counter((l['level'] or '未載') for l in LAWS)
level_table = table([(k, '{:,}'.format(v)) for k, v in cl.most_common()],
                    ['核定層級', '份數'])

s = io.open(SRC, encoding='utf-8').read()
rep = {'__UNIT_TABLE__': unit_table, '__KIND_TABLE__': kind_table,
       '__LEVEL_TABLE__': level_table, '__ASOF__': asof}
for k, v in rep.items():
    s = s.replace(k, v)
left = re.findall(r'__[A-Z_]+__', s)
assert not left, left
io.open(OUT, 'w', encoding='utf-8').write(s)
print('附錄已填入：單位 %d 個、種類 %d 類、層級 %d 種；未附全文 %d 份'
      % (len(order), len(ck), len(cl), n_notext))
print(asof)
