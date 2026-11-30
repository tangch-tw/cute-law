# 中國科大法規導航　重建程序

線上頁面：https://tangch-tw.github.io/cute-law/
資料來源：SharePoint `cute365.sharepoint.com/law/115/115學年度全校法規一覽表.xlsx`

本資料夾保存整套建置程式與資料，目的是讓任何一次新的工作階段都能重現 `index.html`。
2026-11-30 已驗證：依下列步驟重建的檔案與當時線上版**位元組完全相同**。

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

**這一步目前沒有腳本**（2026-11-30 狀態）。原始轉檔是臨時做的，腳本未保存。

`rules.json` 的格式是一個陣列，每份規章一筆，欄位如下：

| 欄位 | 內容 |
|---|---|
| `sheet` | 工作表名稱，即單位分頁（共 29 個） |
| `unit` | 彙編登載的主辦單位 |
| `kind` | 法規種類（辦法、要點、細則……） |
| `name` | 規章全名 |
| `level` | 核定層級 |
| `date` | 核定日期，民國格式如 `115/8/13` |
| `text` | 法規全文，含開頭的名稱與沿革 |

2026-11-13 的版本共 644 筆（`build.py` 去重後為 636 份）。
重建時請先寫出轉檔程式，並與本資料夾保存的 `rules.json` 比對欄位與筆數是否合理。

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
