# -*- coding: utf-8 -*-
"""替目次補上頁碼。

先以目前的 PDF 逐頁取文字，找出每個章節標題落在第幾頁，再把頁碼寫回
full.built.html 的目次。目次每一行的高度不變，所以補上頁碼不會改變分頁。
執行順序：build.py → pdf-full.js → toc.py → pdf-full.js
"""
import io, re, subprocess, sys

HTML = '/home/claude/cute-law/manual/full.built.html'
PDF = '/home/claude/cute-law/manual/中國科大法規導航_使用手冊.pdf'

s = io.open(HTML, encoding='utf-8').read()
items = re.findall(r'<div class="i">([^<]+)</div>', s)
if not items:
    sys.exit('目次已經補過頁碼，或找不到項目')

n = int(subprocess.run(['pdfinfo', PDF], capture_output=True, text=True)
        .stdout.split('Pages:')[1].split()[0])
pages = []
for i in range(1, n + 1):
    t = subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), PDF, '-'],
                       capture_output=True, text=True).stdout
    pages.append(re.sub(r'\s+', '', t))


def find(title, start):
    """標題在 PDF 取出的文字裡可能被鄰近表格的內容插斷，例如
    「附錄二 法規種類一覽」會被前一個表格的合計數字切成「附錄二645法規種類一覽」。
    因此除了完整標題，也試標題後半段（全形空白之後）與去掉編號的部分。"""
    keys = [re.sub(r'\s+', '', title)]
    for sep in ('\u3000', '、'):
        if sep in title:
            tail = re.sub(r'\s+', '', title.split(sep, 1)[1])
            if len(tail) >= 4:
                keys.append(tail)
    for i in range(start, len(pages)):
        for k in keys:
            if k in pages[i]:
                return i + 1
    return None


out, cur = s, 2
for it in items:
    pg = find(it, cur)
    if pg:
        cur = pg - 1
    label = str(pg) if pg else ''
    out = out.replace('<div class="i">%s</div>' % it,
                      '<div class="i"><span>%s</span><span class="d"></span>'
                      '<span class="p">%s</span></div>' % (it, label), 1)

io.open(HTML, 'w', encoding='utf-8').write(out)
miss = [it for it in items if find(it, 2) is None]
print('目次 %d 項已補頁碼' % len(items))
if miss:
    print('找不到對應標題：' + '；'.join(miss))
