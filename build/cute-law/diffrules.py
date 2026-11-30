# -*- coding: utf-8 -*-
"""比對兩份 rules.json，分出新增、刪除、更名與內容修訂。

更名的判斷：同一分頁內，舊檔的某筆與新檔的某筆名稱不同，但全文開頭高度相似，
視為同一份規章改了名稱，不計入新增或刪除，以免高估異動規模。

用法：python3 -I diffrules.py 舊.json 新.json
"""
import json, re, sys
from difflib import SequenceMatcher

A = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/xlsxwork/rules_1113.json'
B = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/cute-law/rules.json'
old = json.load(open(A, encoding='utf-8'))
new = json.load(open(B, encoding='utf-8'))


def sq(s):
    return re.sub(r'\s+', '', s or '')


# 名稱的空白差異（舊檔曾保留「中國科技大學 印表機耗材管理辦法」的空格）不算異動
O = {(x['sheet'], sq(x['name'])): x for x in old}
N = {(x['sheet'], sq(x['name'])): x for x in new}
only_o, only_n = sorted(set(O) - set(N)), sorted(set(N) - set(O))

# 同分頁內以全文相似度配對，找出更名
renamed, used = [], set()
for ko in only_o:
    best, score = None, 0.0
    for kn in only_n:
        if kn in used or kn[0] != ko[0]:
            continue
        s = SequenceMatcher(None, sq(O[ko]['text'])[:400], sq(N[kn]['text'])[:400]).ratio()
        if s > score:
            best, score = kn, s
    if best and score >= 0.80:
        used.add(best)
        renamed.append((ko, best, score))

ro = {k for k, _, _ in renamed}
added = [k for k in only_n if k not in used]
removed = [k for k in only_o if k not in ro]

common = sorted(set(O) & set(N))
changed = [k for k in common if sq(O[k]['text']) != sq(N[k]['text'])]
redated = [k for k in common if O[k]['date'] != N[k]['date']]

print('舊檔 %d 筆　新檔 %d 筆' % (len(old), len(new)))
print('分頁：舊 %d／新 %d' % (len({x["sheet"] for x in old}), len({x["sheet"] for x in new})))
print('新增分頁：%s' % (sorted({x['sheet'] for x in new} - {x['sheet'] for x in old}) or '無'))
print()
print('新增規章 %d 份' % len(added))
print('刪除規章 %d 份' % len(removed))
print('更名規章 %d 份' % len(renamed))
print('內容修訂 %d 份（同名同分頁，全文有實質差異）' % len(changed))
print('核定日期更新 %d 份' % len(redated))

def show(title, items, fmt):
    print('\n' + title)
    for x in items:
        print('  ' + fmt(x))

show('新增（前 20）', added[:20], lambda k: '%-10s %s' % (k[0], N[k]['name']))
show('刪除（前 20）', removed[:20], lambda k: '%-10s %s' % (k[0], O[k]['name']))
show('更名（前 15）', renamed[:15],
     lambda t: '%-8s %s\n            → %s' % (t[0][0], O[t[0]]['name'], N[t[1]]['name']))
