# 中國科大法規導航　重建程序

線上頁面：https://tangch-tw.github.io/cute-law/
資料來源：SharePoint `cute365.sharepoint.com/law/115/115學年度全校法規一覽表.xlsx`

本資料夾保存整套建置程式與資料，目的是讓任何一次新的工作階段都能重現 `index.html`。
2026-12-04 已驗證：依下列步驟重建的檔案與當時線上版**位元組完全相同**
（SHA256 `0712b54c…`，3,429,493 bytes）。

---

## 一、環境準備

建置程式使用絕對路徑，請先把檔案放到對應位置：

```bash
bash build/setup.sh          # 於本 repo 根目錄執行
```

`setup.sh` 會把 `build/` 底下的檔案複製到 `/home/claude/cute-law/`、
`/home/claude/stitch/`、`/home/claude/tvet/`。

需要 Python 3 與 Node（Playwright，用於測試）。

## 二、取得最新的 xlsx

容器的對外網路到不了 SharePoint（代理回 403），Microsoft 365 連接器則被學校的
條件式存取政策擋下（AADSTS53003）。因此**必須透過使用者的電腦取檔**，兩條路：

1. 使用者已把檔案下載到 Mac 的 `~/Downloads`，以 `device_stage_files` 取進容器。
2. 以 Claude in Chrome 在使用者已登入的 Chrome 下載，再以 `device_stage_files` 取進容器。
   檔案的伺服器相對路徑為 `/law/115/115學年度全校法規一覽表.xlsx`，
   版本查詢可用 `/law/_api/web/GetFileByServerRelativeUrl('...')/Versions`。

## 三、xlsx 轉 rules.json

```bash
cd /home/claude/cute-law
python3 -I extract.py <來源.xlsx> rules.json     # 需要 openpyxl
python3 -I diffrules.py build/cute-law/rules.json rules.json   # 與上一版比對
```

`extract.py` 於 2026-12-04 以 v186.0 的 xlsx 實測通過，648 筆、無全文缺漏。
它處理三種單位各自的命名習慣：編碼前綴（`行3-教務-1教務-「…」`）、
名稱後接日期（`「…」1081018`）、無前綴（行管系、圖資處等），
並保留名稱中段本來就有的引號（如「急難互助」）。名稱欄若換行會先壓成單行。
核定層級填「其他」時，會把下一欄的會議名稱併入，顯示為「其他（教務會議）」。

`diffrules.py` 會分出新增、刪除、更名與內容修訂。更名以同分頁內全文相似度
0.8 以上判定，避免把改名當成一增一刪。

`rules.json` 的格式是一個陣列，每份規章一筆，欄位如下：

| 欄位 | 內容 |
|---|---|
| `sheet` | 工作表名稱，即單位分頁（115 學年度 12/03 版共 33 個） |
| `unit` | 彙編登載的主辦單位 |
| `kind` | 法規種類（辦法、要點、細則……） |
| `name` | 規章全名 |
| `level` | 核定層級 |
| `date` | 核定日期，民國格式如 `115/8/13` |
| `text` | 法規全文，含開頭的名稱與沿革 |

`build/cute-law/rules.json` 同時扮演兩個角色：下一次更新的**比對基準**，以及讓
`build/` 能獨立重現線上 `index.html` 的**資料來源**。因此它要跟著每次上架一起更新，
更新前請先跑 `diffrules.py` 留下新舊差異，不要在沒有比對的情況下直接覆蓋。

目前保存的是 **2026-12-03 的 v186.0 版，共 648 筆、33 個分頁**（無重複，`build.py`
去重後仍為 648 份、7,169 筆條文與點次、94.1 萬字）。
歷次基準：2026-11-13 為 644 筆、29 個分頁（去重後 636 份）；2026-11-30 為 645 筆、31 個分頁。
舊版本可從 git 歷史取回。

彙編的命名習慣會變。115 學年度圖資處等單位改用「名稱後面直接接核定日期、不加角括號」
的寫法（如 `中國科技大學資通安全維護計畫1151012`），`clean_name()` 已於 2026-12-04
補上對應處理；若日後又出現新的寫法，請比對 `diffrules.py` 的「更名」清單，
那裡最先看得出來。

## 四、建置

```bash
cd /home/claude/cute-law && python3 -I build.py     # rules.json → cute_data.json
cd /home/claude/stitch   && python3 -I stitch.py    # 重算法規縫合
cd /home/claude/cute-law && python3 -I gen.py       # 產生 index.html
cd /home/claude/cute-law && node test.js            # 全部必須通過
```

**`stitch.py` 一定要重跑。** `stitch_data.json` 裡的配對是以 `cute_data.json` 的
法規索引（`p['c']`）儲存的，只要規章清單有增減，索引就會錯位，法規縫合分頁會
連到錯誤的校內規章。更新 xlsx 之後絕對不可以沿用舊的 `stitch_data.json`。

## 五、上架

```bash
cp /home/claude/cute-law/index.html <repo>/index.html
cd <repo> && git add -A && git commit && git push origin main
```

GitHub Pages 建置約一到兩分鐘。驗證時注意瀏覽器的 HTTP 快取最長十分鐘，
以 `fetch('index.html?v=' + Date.now(), {cache:'no-store'})` 繞過。

## 六、容易踩到的坑

1. **線上版可能比本機新。** 2026-11-14 之後有人把全站字級放大 1.15 倍（commit 097bdc5），
   包含 CSS 與行內樣式。重建前請先 `git pull`，並確認 `gen.py` 的輸出與線上版一致，
   不一致就要先把線上的改動併回 `_head.html`、`body.html`、`app.js`，否則會覆蓋掉別人的修改。
2. **`stitch_data.json` 的索引相依**，見第四節。
3. **`index.html` 約 3.2 MB**，以 git push 上傳，不要用 GitHub 網頁介面拖檔，
   以免與 repo 內的建置程式脫節。
4. 頁面設定 `noindex,nofollow`，維持不變。

---

## 七、使用手冊

`build/manual/` 放簡易使用手冊的原始檔與成品，版型比照技職教育法規導航那一本。

兩本：`manual.html` 是八頁的簡易版，`full.html` 是 21 頁的完整版。

```bash
cd /home/claude/cute-law
python3 -m http.server 8788 &          # 截圖需要本機站
cd manual
node shots.js                          # 12 張實機畫面，含手機版
node pdf.js                            # 簡易版 PDF
python3 -I build.py                    # 完整版：把附錄換成目前資料
node pdf-full.js                       # 產生 PDF（此時目次還沒有頁碼）
python3 -I toc.py                      # 依 PDF 實際分頁補上目次頁碼
node pdf-full.js                       # 再產生一次，完成
```

完整版的附錄一到三（單位、法規種類、核定層級）由 `build.py` 讀 `cute_data.json`
產生，彙編更新後重跑即可。內文刻意不寫死份數，不必跟著改。
`toc.py` 以 pdftotext 逐頁找標題定位，補頁碼不會改變分頁；若有標題找不到，
它會把名稱列出來。

字型（Moon Stars Kai T 與 Tinos）未隨 repo 保存，體積約 23 MB，
重建時從 `/home/claude/tvet/manual/fonts` 複製，或另行取得同名字型。
手冊內文刻意不寫死規章份數，改以「封面會顯示目前收錄的份數」敘述，
資料更新後不必改手冊。
