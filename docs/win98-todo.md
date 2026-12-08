# Win98 主題 —— 待辦

記錄尚未處理的問題與其線索，供日後接手時查。

---

## 0. 需要一次管理員權限（優先）

**排程任務被刪了。** 四個任務（`PiWeb-AutoStart`、`PiWeb-Guard`、
`PiWeb-Win98-AutoStart`、`PiWeb-Win98-Guard`）都不在排程器裡了，磁碟上也沒有
任務檔。推測是被某個以系統權限執行的清理動作移除的 —— 一般權限的
`Register-ScheduledTask` 會回 `Access is denied`，所以也無法從普通 session 重建。

**症狀**：服務現在還在跑（手動啟動的），但開機不會自啟、崩潰不會重啟。

**處置**：以系統管理員執行

```powershell
Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -ExecutionPolicy Bypass -File "P:\Github\Tool\scripts\register-piweb-tasks.ps1"'
```

腳本會重建四個任務（兩個 build 各自的），並印出它們的 Enabled 狀態。

**做這件事前**，先確認 `P:\Github\Tool\scripts\start-piweb.ps1` 與
`start-piweb-win98.ps1` 都還在 —— 守護邏輯在腳本裡，exe 只是呼叫它。

---

## 1. 「Session info」按鈕的突兀大框

**症狀**：聊天頁頂部工具列右側的「Session info」按鈕，在 Win98 主題下是一個突兀的大凸框（其他圖標按鈕都是小方塊）。

**位置**：
- `components/AppShell.tsx:2692` —— `.session-info-popover`（面板本體）
- `lib/i18n/messages/en.ts:266` —— `"session.info": "Session info"`（按鈕文字）
- `lib/i18n/messages/en.ts:285` —— `"session.title": "Session info"`（面板標題）

**相關**：這個按鈕開的是 session 的統計面板（token、成本、工具呼叫）。Win98 的視窗標題欄本來就放這些。

**為何沒做**：使用者表示自己後續處理。

---

## 2. 「Model error / Failed to fetch」紅框

**症狀**：composer 上方出現紅色錯誤框，寫著 `Model error` / `Failed to fetch`。

**位置**：
- `components/ChatInput.tsx:367` —— `return <ModelNoticeBanner tone="error" title={t("chat.modelError")} body={error} />;`
- `components/ChatInput.tsx:264` —— `ModelNoticeBanner` 的實作（inline style）
- `lib/i18n/messages/en.ts:877` —— `"chat.modelError": "Model error"`

**外觀**：inline style 是現代風格的半透明紅框 ——
```
border: 1px solid rgba(239,68,68,0.3)
borderRadius: 6
background: rgba(239,68,68,0.07)
```
在 Win98 主題下應改成方角的 Win98 錯誤框（`border-radius: 0` + 凹陷邊框 + 實底色）。

**根因**：使用者說「要綁定模型才行」—— 即這是**模型清單取不到**（`/api/models` 失敗）造成的，不是主題本身的問題。該 session 的模型請求失敗，所以 composer 顯示這個紅框。

**為何沒做**：使用者表示自己後續處理。

---

## 3. 其他檔案類型圖標（`public/icons/win98/`）

那 32 個檔案類型圖標（`_file`、`typescript`、`python`…）是第一批做的，
對應表在 `scripts/build-win98-icons.mjs` 的 `FILE_ICONS`。

Win98 本身沒有 per-language 圖標（那是 Windows XP 才有），所以多個語言共用同一個。
若日後想更細緻的對應，改 `FILE_ICONS` 後重跑 `node scripts/build-win98-icons.mjs`。

**注意**：建置腳本需要 `vendor/win95-winxp_icons/icons/`（已 gitignore）。
取得方式：
```bash
git clone https://github.com/trapd00r/win95-winxp_icons vendor/win95-winxp_icons
```
