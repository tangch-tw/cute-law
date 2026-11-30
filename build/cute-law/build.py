# -*- coding: utf-8 -*-
"""把 115 學年度全校法規彙編切成條文／點次卡片。"""
import json, re
from collections import Counter

rows = json.load(open('/home/claude/cute-law/rules.json', encoding='utf-8'))

# 沿革行：中華民國…通過／核定／備查，也有「104年07月校長核定通過」這種沒寫中華民國的
HIST = re.compile(r'^\s*(中華民國)?\s*\d{2,3}\s*年.{0,30}?'
                  r'(通過|核定|備查|發布|訂定|修正|公布|函頒|實施|施行)')
HIST2 = re.compile(r'^\s*[（(]?修正歷程|^\s*制訂日期|^\s*訂定日期|^\s*修正日期')
# 條：第 一 條 / 第1條 / 第 十二 條之一
ART = re.compile(r'^\s*第\s*([一二三四五六七八九十百零〇\d]+)\s*條'
                 r'(?:\s*之\s*([一二三四五六七八九十百零〇\d]+))?\s*[、：:]?\s*')
# 篇章節：整行且不含句號
SECT = re.compile(r'^\s*第\s*[一二三四五六七八九十百\d]+\s*([篇章節編])\s*([^。，、：；]{0,20})$')
# 點次：一、 二、 （含常見誤植的注音 ㄧ）
PT = re.compile(r'^\s*([一二三四五六七八九十百]+|ㄧ)\s*、\s*')
APP = re.compile(r'^\s*(附表|附件|附錄|附圖|附則)\s*'
                 r'([一二三四五六七八九十\d]+(?:\s*之\s*[一二三四五六七八九十\d]+)?)?\s*[：:]?\s*')

CNV = {'〇': 0, '零': 0, '一': 1, 'ㄧ': 1, '二': 2, '兩': 2, '三': 3, '四': 4, '五': 5,
       '六': 6, '七': 7, '八': 8, '九': 9}


def cn2num(t):
    t = str(t or '')
    if re.fullmatch(r'\d+', t):
        return int(t)
    sec = num = 0
    ok = False
    for ch in t:
        if ch in CNV:
            num = CNV[ch]; ok = True
        elif ch == '十':
            sec += (num or 1) * 10; num = 0; ok = True
        elif ch == '百':
            sec += (num or 1) * 100; num = 0; ok = True
        else:
            return None
    v = sec + num
    return v if (ok and v > 0) else None


def norm(x):
    return re.sub(r'[\s　\x00-\x1f]+', '', str(x or ''))


def glue(parts):
    s = ''
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if s and re.search(r'[0-9A-Za-z]$', s) and re.match(r'^[0-9A-Za-z]', p):
            s += ' '
        s += p
    return s


NEW = re.compile(r'^\s*(?:[一二三四五六七八九十百]+\s*、|[（(]\s*[一二三四五六七八九十]+\s*[)）]'
                 r'|\d+\s*[、.]|[（(]\s*\d+\s*[)）])')


def paras(lines):
    out, buf = [], []
    for l in lines:
        if buf and (re.search(r'[。：；]\s*$', buf[-1]) or NEW.match(l)):
            out.append(glue(buf)); buf = []
        buf.append(l)
    if buf:
        out.append(glue(buf))
    return [p for p in out if p]


cards, laws = [], []
for k, r in enumerate(rows):
    lines = [l.rstrip() for l in str(r['text']).split('\n')]
    lines = [l for l in lines if l.strip()]
    # 砍掉開頭重複的規章名稱
    while lines and norm(lines[0]) and norm(r['name']).startswith(norm(lines[0])):
        if norm(lines[0]) == norm(r['name']):
            lines.pop(0); break
        lines.pop(0)
    # 沿革
    hist = []
    while lines and (HIST.match(lines[0]) or HIST2.match(lines[0])):
        hist.append(lines.pop(0).strip())

    lv = {'篇': '', '章': '', '節': '', '編': ''}
    cur, n0, stack = None, len(cards), []

    def path():
        return ' ＞ '.join(lv[x] for x in ('編', '篇', '章', '節') if lv[x])

    def flush():
        global cur
        if cur and cur['lines']:
            body = '\n'.join(paras(cur['lines'])).strip()
            if body:
                c = {'l': k, 'n': cur['n'], 'h': cur['h'], 't': body}
                if cur.get('key'):
                    c['k'] = cur['key']
                cards.append(c)
        cur = None

    for line in lines:
        t = line.strip()
        m_sect = SECT.match(t)
        m_art = ART.match(t)
        m_pt = PT.match(t)
        m_app = APP.match(t)
        if m_sect and not m_art:
            flush()
            g = m_sect.group(1)
            lv[g] = re.sub(r'[\s　]+', ' ', t)
            for lower in {'編': ('篇', '章', '節'), '篇': ('章', '節'),
                          '章': ('節',), '節': ()}[g]:
                lv[lower] = ''
            continue
        if m_art:
            flush()
            a, b = m_art.group(1), m_art.group(2)
            no = '第 %s 條' % a + ('之 %s' % b if b else '')
            va, vb = cn2num(a), (cn2num(b) if b else None)
            key = ('C%d' % va + ('-%d' % vb if vb else '')) if va else ''
            cur = {'n': no, 'h': path(), 'key': key, 'lines': []}
            rest = t[m_art.end():]
            if rest.strip():
                cur['lines'].append(rest)
            continue
        if m_pt and not any(c['l'] == k and c['n'].startswith('第 ') for c in cards[n0:]) \
           and (cur is None or not cur['n'].startswith('第 ')):
            if len(line) - len(line.lstrip()) <= 2:
                prev = cur if (cur and cur.get('lines')) else (cards[-1] if cards[n0:] else None)
                lab = m_pt.group(1)
                if lab in ('一', 'ㄧ') and prev and prev['n'] != '前言':
                    head = prev['lines'][0] if prev.get('lines') else prev['t'].split('\n')[0]
                    stack.append(prev['n'] + norm(head)[:12])
                flush()
                v = cn2num(lab)
                cur = {'n': ('一' if lab == 'ㄧ' else lab) + '、',
                       'h': ' ＞ '.join([x for x in [path()] + stack if x]),
                       'key': ('P%d' % v if v else ''), 'lines': []}
                rest = t[m_pt.end():]
                if rest.strip():
                    cur['lines'].append(rest)
                continue
        if m_app and len(t) < 40:
            flush()
            cur = {'n': m_app.group(1) + (re.sub(r'\s+', '', m_app.group(2)) if m_app.group(2) else ''),
                   'h': path(), 'key': '', 'lines': []}
            rest = t[m_app.end():]
            if rest.strip():
                cur['lines'].append(rest)
            continue
        if cur is None:
            cur = {'n': '前言', 'h': path(), 'key': '', 'lines': []}
        cur['lines'].append(line)
    flush()

    mine = cards[n0:]
    laws.append({
        'name': r['name'], 'unit': r['unit'] or r['sheet'], 'sheet': r['sheet'],
        'kind': r['kind'], 'level': r['level'], 'date': r['date'],
        'hist': [re.sub(r'\s+', ' ', h) for h in hist],
        'n': len(mine),
    })

# ------------------------------------------------------------------ 去重
# 彙編中有分頁誤收他單位規章的情形（例如建築系分頁收了八份會計室的規章）。
# 判準：該筆登載的單位與所在分頁不符，且同一份規章已在別的分頁以相符的單位登載。
own = {}
for i, l in enumerate(laws):
    own.setdefault((l['name'], l['unit'], l['date']), []).append(i)
drop = set()
for key, idxs in own.items():
    if len(idxs) < 2:
        continue
    keep = [i for i in idxs if laws[i]['unit'].startswith(laws[i]['sheet'][:2])]
    if keep:
        for i in idxs:
            if i not in keep:
                drop.add(i)
if drop:
    print('移除誤置於他單位分頁的重複登載 %d 筆：' % len(drop))
    for i in sorted(drop):
        print('    %s 分頁收了 %s 的《%s》' % (laws[i]['sheet'], laws[i]['unit'], laws[i]['name']))
    remap, newlaws = {}, []
    for i, l in enumerate(laws):
        if i in drop:
            continue
        remap[i] = len(newlaws); newlaws.append(l)
    cards = [dict(c, l=remap[c['l']]) for c in cards if c['l'] in remap]
    laws = newlaws

print('規章', len(laws), '｜卡片', len(cards))
print('沒有卡片的規章', sum(1 for l in laws if l['n'] == 0))
print('只有一張卡的', sum(1 for l in laws if l['n'] == 1))
print('有條號鍵的卡片', sum(1 for c in cards if c.get('k')))
print('原文字數 %d → 卡片字數 %d' % (sum(len(r['text']) for r in rows),
                                sum(len(c['t']) for c in cards)))
print('單位數', len(set(l['unit'] for l in laws)), '｜分頁數', len(set(l['sheet'] for l in laws)))
print('種類', Counter(l['kind'] for l in laws).most_common(6))
json.dump({'laws': laws, 'cards': cards},
          open('/home/claude/cute-law/cute_data.json', 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))
