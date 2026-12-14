# Win98 主題 —— 待辦

記錄尚未處理的問題與其線索，供日後接手時查。
已完成的項目留在 `docs/win98-architecture.md`，那裡說明整個主題怎麼組裝。

---

## 0. 排程任務（目前刻意不啟用）

四個守護任務都不在排程器裡：`PiWeb-AutoStart`、`PiWeb-Guard`、
`PiWeb-Win98-AutoStart`、`PiWeb-Win98-Guard`。

**這是刻意的**：目前是測試階段，服務用手動啟動就夠了。

**要開啟時**，以系統管理員執行（一般權限的 `Register-ScheduledTask`
會回 `Access is denied`）：

```powershell
Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File "P:\Github\Tool\scripts\register-piweb-tasks.ps1"'
```

腳本會重建四個任務（兩個 build 各自的），並印出它們的 Enabled 狀態。
**開啟後要檢查 Enabled** —— 有些機器上註冊出來會是停用狀態，
症狀很安靜：服務現在還活著，但開機不會自啟、崩潰不會重啟。

守護邏輯在 `P:\Github\Tool\scripts\start-piweb.ps1` 與
`start-piweb-win98.ps1`，桌面上的 exe 只是呼叫它。

---

## 1. 「Session info」按鈕的突兀大框

**症狀**：聊天頁頂部工具列右側的「Session info」按鈕，在 Win98 主題下是一個
突兀的大凸框（其他圖標按鈕都是小方塊）。

**位置**：
- `components/AppShell.tsx:2692` —— `.session-info-popover`（面板本體）
- `lib/i18n/messages/en.ts:266` —— `"session.info": "Session info"`（按鈕文字）
- `lib/i18n/messages/en.ts:285` —— `"session.title": "Session info"`（面板標題）

**相關**：這個按鈕開的是 session 的統計面板（token、成本、工具呼叫）。
Win98 的視窗標題欄本來就放這些。

**為何沒做**：使用者表示自己後續處理。

---

## 2. 檔案類型圖標（`public/icons/win98/`）

那 32 個檔案類型圖標（`_file`、`typescript`、`python`…）是第一批做的，
對應表在 `scripts/build-win98-icons.mjs` 的 `FILE_ICONS`。

Win98 本身沒有 per-language 圖標（那是 Windows XP 才有），所以多個語言共用同一個。
若日後想更細緻的對應，改 `FILE_ICONS` 後重跑 `npm run build:icons`。

**注意**：建置腳本需要 `vendor/win95-winxp_icons/icons/`（已 gitignore）。
取得方式：

```bash
git clone https://github.com/trapd00r/win95-winxp_icons vendor/win95-winxp_icons
```

工具欄圖標（`public/icons/win98/ui/`）由同一支腳本產生，對應表是
`UI_ICONS`。其中幾個 Win98 沒有（圖釘、更多、空白方框），
是用 SVG 手畫後轉成 PNG 的，原始 SVG 留在同一個目錄。

---

## 3. 已完成（2026-12）

記在這裡是為了讓後來的人知道這些不是遺漏。

- **「Model error」紅框** —— 顏色改走 `--danger` / `--warning` token，
  Win98 下是方角的凹陷紅框，不再是現代的半透明圓角框。
- **Win98 圖示取代 Catppuccin 圖示** —— 從 `app/globals.css` 移到
  `app/win98-structure.css`，跟著結構走而不是跟著配色走。
- **展開方框** —— Win98 Explorer 的「方框+ / 方框−」，兩個圖片依狀態切換。
- **圖示網格** —— Win98 圖示是 16px，但 SVG 網格是 24 單位，
  改成在 16 單位內置中繪製，不再被放大再縮小。
- **側欄列高** —— 28px → 20px（98 的 18px 略放寬，因按鈕需 2px 邊距）。
- **聊天排版** —— 14px/1.6 行高 → 11px/13px（98 的 8pt 與單行間距）。
- **原生元素** —— `<select>` 與 `<details>`/`<summary>` 有了 Win98 外觀。
- **兩軸分離** —— 結構歸 `data-skin="win98"`，配色歸 `data-theme`；
  換任何配色，Win98 建構都在。見 `docs/win98-structure-plan.md`。
