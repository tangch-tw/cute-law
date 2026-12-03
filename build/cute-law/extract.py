# -*- coding: utf-8 -*-
"""《115學年度全校法規一覽表.xlsx》→ rules.json

工作表即單位分頁，每列一份規章。欄位：
  項次 ｜ 單位 ｜ 法規種類 ｜ 法規名稱 ｜ 核定層級 ｜ "其他"會議名稱 ｜ 核定日期 ｜ 法規全文

法規名稱在彙編裡帶有編碼前綴，例如「行3-教務-1教務-「中國科技大學學則」」，
取出角括號內的本名；沒有角括號者去掉最後一個連字號之前的前綴。
核定層級填「其他」時，實際會議名稱在下一欄，合併為「其他（○○會議）」。

用法：python3 -I extract.py <來源.xlsx> [輸出.json]
"""
import json, re, sys

try:
    import openpyxl
except ImportError:
    sys.exit('需要 openpyxl：pip install --break-system-packages openpyxl')

SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/xlsxwork/src.xlsx'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/cute-law/rules.json'

HDR = ['項次', '單位', '法規種類', '法規名稱', '核定層級', '會議名稱', '核定日期', '法規全文']


def clean_name(v):
    # 名稱欄可能換行，先壓成單行再處理，否則前綴比對會失敗
    s = re.sub(r'\s+', '', (v or ''))
    # 「編碼前綴-「法規名稱」」或「「法規名稱」1081018」的寫法，取角括號內的本名。
    # 條件是角括號要落在字串尾端（後面至多接一組日期數字），才不會把
    # 「中國科技大學教職員工、學生「急難互助」實施要點」這種內含引號的名稱切壞。
    m = re.match(r'^(?P<pre>.*?)[「『](?P<nm>.+)[」』]\d*$', s)
    if m and '中國科技大學' not in m.group('pre'):
        return m.group('nm')
    # 無角括號者，去掉「行3-教務-1教務-」這類前綴
    m = re.match(r'^(?:[^\-－—]{0,12}[\-－—]){1,4}(.+)$', s)
    s = m.group(1) if m else s
    # 名稱尾端直接接核定日期、未加角括號的寫法（115 學年度圖資處等單位改用此格式），
    # 例如「中國科技大學資通安全維護計畫1151012」。只去掉看得出是民國日期的那串數字，
    # 年 70-130、月 1-12、日 1-31，避免誤刪名稱本來就有的數字。
    m = re.match(r'^(?P<nm>.*?\D)(?P<d>\d{6,8})$', s)
    if m:
        d = m.group('d')
        y, mo, dy = int(d[:-4]), int(d[-4:-2]), int(d[-2:])
        if 70 <= y <= 130 and 1 <= mo <= 12 and 1 <= dy <= 31:
            s = m.group('nm')
    # 只有單邊角括號的情形（彙編中偶有漏打），把落單的那一個去掉
    if s.count('「') != s.count('」'):
        s = s.strip('「」')
    if s.count('『') != s.count('』'):
        s = s.strip('『』')
    return s.strip()


def norm(v):
    if v is None:
        return ''
    if hasattr(v, 'strftime'):
        return '%d/%d/%d' % (v.year - 1911, v.month, v.day)
    return str(v).replace('\r\n', '\n').replace('\r', '\n').strip()


def colmap(ws):
    """以表頭文字定位欄位，避免欄序變動時抓錯。"""
    for row in ws.iter_rows(min_row=1, max_row=5, values_only=True):
        cells = [norm(c) for c in row]
        if '法規名稱' in cells and '法規全文' in cells:
            idx = {}
            for i, c in enumerate(cells):
                if '項次' in c: idx['no'] = i
                elif c == '單位': idx['unit'] = i
                elif '法規種類' in c: idx['kind'] = i
                elif '法規名稱' in c: idx['name'] = i
                elif '核定層級' in c: idx['level'] = i
                elif '會議名稱' in c: idx['other'] = i
                elif '核定日期' in c: idx['date'] = i
                elif '法規全文' in c: idx['text'] = i
            return idx
    return None


wb = openpyxl.load_workbook(SRC, read_only=True, data_only=True)
rows, skipped = [], []
for sheet in wb.sheetnames:
    ws = wb[sheet]
    idx = colmap(ws)
    if not idx or 'name' not in idx or 'text' not in idx:
        skipped.append(sheet + '（找不到表頭）')
        continue
    seen_header = False
    n = 0
    for row in ws.iter_rows(values_only=True):
        cells = [norm(c) for c in row]
        if not seen_header:
            if '法規名稱' in cells and '法規全文' in cells:
                seen_header = True
            continue
        g = lambda k: cells[idx[k]] if k in idx and idx[k] < len(cells) else ''
        name, text = clean_name(g('name')), g('text')
        if not name and not text:
            continue
        if not name:
            skipped.append('%s 第 %s 列無法規名稱' % (sheet, g('no') or '?'))
            continue
        level = g('level')
        if level == '其他' and g('other'):
            level = '其他（%s）' % g('other')
        rows.append({
            'sheet': sheet,
            'unit': g('unit') or sheet,
            'kind': g('kind'),
            'name': name,
            'level': level,
            'date': g('date'),
            'text': text,
        })
        n += 1
    print('  %-14s %3d 筆' % (sheet, n))

json.dump(rows, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('\n共 %d 筆，寫入 %s' % (len(rows), OUT))
nofull = sum(1 for r in rows if not r['text'])
print('無全文者 %d 筆' % nofull)
if skipped:
    print('略過：' + '；'.join(skipped[:10]))
