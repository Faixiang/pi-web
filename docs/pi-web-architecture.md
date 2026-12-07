# Pi Web 的技術棧

這份文件說明 pi-web 是**怎麼做的** —— 用什麼技術、怎麼組裝、渲染策略是什麼。
看的是這份 fork 的實際程式碼，不是憑記憶。

> 結構（哪個檔案在哪）看 [pi-web-structure.md](./pi-web-structure.md)。
> 怎麼改而不弄壞，看 [agents/toolbox.md](./agents/toolbox.md)。

---

## 1. 一句話

**Next.js 16 的 App Router，前端是一個巨大的 client component，後端是一組 API route，
中間靠 pi SDK 的 AgentSession 串起來。**

它不是「網頁版 IDE」，而是「瀏覽器裡的 pi 前端」——
檔案、設定、session 全部直接讀寫本機 pi 的那套資料。

---

## 2. 技術棧

| 層 | 用什麼 | 版本 |
|---|---|---|
| 框架 | Next.js（App Router） | 16.4.6 |
| UI | React + React DOM | 19.2.4 |
| 樣式 | Tailwind v4（僅 `@theme` 橋接變數）+ 手寫 CSS | 4.2.2 |
| 樣式表 | 10 個 CSS 檔，11,198 行 | — |
| Agent 核心 | `@earendil-works/pi-coding-agent` 等 7 個套件 | 1.8.0 |
| 終端機 | `@xterm/xterm` + `node-pty` | 6.0.0 / 1.2.0-beta.15 |
| Markdown | `react-markdown` + remark/rehype 管線 | 10.1.0 |
| 圖表 | `mermaid` | 11.16.1 |
| 數學 | `katex` | 0.16.47 |
| PWA | 原生 Service Worker（無 workbox） | — |

---

## 3. 渲染策略

### 3.1 只有兩頁

```
app/page.tsx     → <Suspense> → <I18nProvider> → <AppShell />
app/login/page.tsx
```

**沒有 SSR 的內容**。整個 app 在 client 端渲染（`suppressHydrationWarning` 加在 `<html>` 上）。
兩個頁面都是靜態的（沒有 `export const dynamic`），所有資料靠 client fetch。

**為什麼**：pi-web 顯示的是**本機機器的即時狀態**（session 列表、正在跑的 agent、
檔案樹）。SSR 沒有意義，而且會拖慢首屏。

### 3.2 69 個 client component

`components/` 下 69 個檔案標了 `"use client"`。只有 6 個純元件沒有（圖標類）。

**`AppShell.tsx`（3,233 行）是唯一的根**，所有全域狀態都在它：
側欄、開啟中的 session、面板、右欄、設定對話框、鍵盤快捷鍵。

### 3.3 狀態的三個層級

```
React state          useState / useReducer    —— 元件自己的狀態
External store       useSyncExternalStore     —— 跨元件的即時狀態
Server state        fetch + cache            —— 資料來自 /api
```

`useSyncExternalStore` 出現在 5 個地方，都是「server 推給 client」的即時資料：
- `AppShell.tsx:384` —— session 目錄
- `AppShell.tsx:617` —— 長駐 UI 分頁
- `LongLivedUiTab.tsx:62` —— 擴充的 web card
- `TerminalExtraKeys.tsx:51` —— 裝置方向

### 3.4 沒有虛擬捲動

session 的側欄樹**不是**虛擬化的 —— 每個 row 是絕對定位（`position: absolute` +
`top: <px>`），位置由 JS 算出來。所以「改成圖示網格」這類改動會牽動那套位置計算。

---

## 4. 資料流：一則訊息從輸入到回覆

```
使用者輸入
  │
  ▼
components/ChatInput.tsx ────────► 送出的按鈕
  │
  ▼
hooks/useAgentSession.ts ───────► session 的 client 狀態機
  │                                 （含 lib/useSessionModels.ts 的模型清單）
  ▼
POST /api/agent/[id]
  │
  ▼
app/api/agent/[id]/route.ts
  │  → lib/rpc-manager.ts      startRpcSession()：在 server 端建立 AgentSession
  │  → lib/agent-session-wrapper.ts  持有它、转发事件
  │  → @earendil-works/pi-coding-agent  真正跑模型
  ▼
GET /api/agent/[id]/events      （SSE 长连接）
  │  → lib/agent-events.ts      事件形状
  ▼
components/MessageView.tsx ──────► 逐条渲染
```

**关键点**：`pi-coding-agent` 跑在 **server 端**（Node 行程），瀏覽器透過 SSE 收事件。
所以 agent 執行、工具呼叫、終端機都在 Node 側。

### 4.1 Session 的兩種來源

```
開著的 session  → lib/agent-session-wrapper.ts 的記憶體內 SessionManager
關著的 session  → 直接讀 ~/.pi/agent/sessions/*.jsonl
```

`GET /api/sessions/[id]` 兩者都支援，寫入也一樣（改記憶體或改檔案）。

### 4.2 工具結果與 diff

agent 改檔案後，工具結果裡帶的是 unified diff。`lib/patch.ts` 把它解析成
`SplitDiffFile`（逐行、標出增刪），`lib/apply-patch.ts` 讀工具的細節、
判斷有沒有失敗，並抽出這一輪改動過的檔案（`lib/turn-written-files.ts`）。
檔案檢視器畫的就是這個結構。

串流中的訊息只重畫受影響的部分，靠 `hooks/useStreamingSelector`。

### 4.3 歷史分頁

老的訊息不是一次全載。`historyCursor` / `hasEarlierMessages` / `earlierTurnCount`
三個狀態管著往回翻，捲到頂才載入更早的。

---

## 5. Markdown 管線

`lib/markdown.ts` 定義了多組插件組合，按用途分：

| 組合 | 用途 |
|---|---|
| `markdownRemarkPlugins` | 一般訊息 |
| `markdownUserRemarkPlugins` | 使用者輸入（保留換行） |
| `markdownTextLayoutRemarkPlugins` | 保留文字排版 |
| `markdownPreviewRemarkPlugins` | 預覽 |
| `markdownRehypePlugins` | 一般輸出 |
| `markdownDocumentRehypePlugins` | 文件模式（錨點標題） |
| `markdownPreviewRehypePlugins` | 預覽輸出 |

**remark 端**：`remarkCjkFriendly`（中文換行）、`remarkSplitAutolinkLiterals`、
`remarkCurrencySafeMath`（貨幣符號不誤判為數學）、`remarkWindowsFileLinks`。

**rehype 端**：`rehypeRaw`（HTML）、`rehypeMatchClobberedIds`（避免 id 衝突）、
`rehypeDisplayMathSource`（KaTeX 原始碼）、`rehypeKatex`。

**注意**：`rehypeRaw` + `rehypeSanitize` 同時用，所以 HTML 進來會被消毒。

---

## 6. 主題機制

這是本 fork 動得最多的地方。

```
lib/theme.ts
  THEME_OPTIONS     所有主題（含 win98）
  DEFAULT_THEME     無偏好時用的（win98）
  LIGHT_THEMES / DARK_THEMES
  THEME_INIT_SCRIPT  在 <head> 裡跑，於首次繪製前設定 data-theme
hooks/useTheme.ts
  resolveTheme()     auto → 系統，其餘 → 自己
  applyDomTheme()    設定 <html> 的 data-theme 與 .dark
```

**風格切換**用 View Transitions API 做圓形 wipe（`useTheme.ts` 的動畫）。

**檔案圖標**本來是 Catppuccin 的 SVG，用 mask 壓成單色；Win98 主題改成用彩色 PNG。

---

## 7. 安全邊界

三層：

| 層 | 位置 | 作用 |
|---|---|---|
| 密碼 | `proxy.ts` | `PI_WEB_PASSWORD`，登入後發 cookie |
| Host 白名單 | `proxy.ts` | `PI_WEB_ALLOWED_HOSTS`，擋 DNS rebinding |
| 檔案白名單 | `lib/file-access.ts` | 只能讀工作目錄內的檔案 |

`proxy.ts` 攔截 `"/"`、`"/login"`、`"/api/:path*"`。

還有 Web Push 的 VAPID（`lib/web-push.ts`）和一個 web 密碼的節流（`lib/auth-throttle.ts`）。

---

## 8. 執行模型

| 進程 | 跑什麼 |
|---|---|
| Node（pi-web） | pi SDK、agent、工具、終端機（node-pty）、檔案存取 |
| 瀏覽器 | React UI，只透過 fetch + SSE 溝通 |

**沒有 WebSocket**（用 SSE），**沒有 GraphQL**（用 REST）。

---

## 9. 這個 fork 改了什麼

| 類別 | 內容 |
|---|---|
| **新增檔案** | `app/win98.css`（923 行）、`public/icons/win98/**`（62 個 PNG）、`scripts/build-win98-icons.mjs`、`docs/agents/toolbox.md`、`docs/pi-web-structure.md`、`docs/win98-architecture.md` |
| **小改** | `lib/theme.ts`（+18）、`hooks/useTheme.ts`（+21）、`app/layout.tsx`（+1）、4 個 i18n 檔（各 +1） |
| **動上游元件** | `components/FileIcons.tsx`（+2）、`components/SidebarIcons.tsx`（+40）、`components/ModelSelector.tsx`（+11）、`components/ProviderIcon.tsx`（+80）、`components/SettingsPanel.tsx`（+1） |
| **測試** | `lib/theme.test.mjs`、`e2e/themes.mjs`（配合預設主題改變） |

**沒有改動上游的核心邏輯** —— session 生命週期、agent 執行、檔案存取全沒動。
改動集中在「樣式」與「圖示」兩層。

---

## 10. 幾個實作上的細節

**為什麼圖標要放在 `<svg>` 裡**：`SidebarIcons` 的每個圖標都是一個 `<svg>`，
Win98 版本是同一個 `<svg>` 裡的一個 `<image>` 子元素。
如果換成外層包 `<span>` 放 `<img>`，20 多個上游測試的斷言會失敗
（它們斷言的是 `<svg>` 的屬性序列）。

**為什麼 build 用 turbopack**：上游的 `package.json` 用 `next build --webpack`，
那個 build 在本機 4.2GB 的堆積上限下會 OOM。`--turbopack` 產出等價結果。

**為什麼狀態顏色要加深**：Win98 自己的紅色 `#a80000` 在它自己的灰 `#c0c0c0` 上
只有 4.33:1，而上游的對比度測試要求 4.5:1。
