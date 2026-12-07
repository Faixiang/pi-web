# Pi Web 的結構解析

這個倉庫是什麼樣子、每一層負責什麼、動哪裡用什麼工具。
寫給要改它的人（包括 agent）。

> 對應的「用什麼工具」在 [toolbox.md](./agents/toolbox.md)；本文件只講**結構**。
> 兩份都要讀：這一份說「東西在哪裡」，toolbox 說「怎麼改才不會壞」。

---

## 1. 全景

```
U:\WindowsXPPI-Web\                    ← 開發源碼（git 倉庫）
├── app/            26,314 行   Next.js 的頁面與 API 路由（server 端）
├── components/     65,196 行   React 元件（client 端）
├── hooks/          13,968 行   client 狀態與互動
├── lib/           120,366 行   領域邏輯（session / agent / 檔案 / 模型 / MCP）
├── public/            593 行   靜態資源（含本 fork 的 Win98 圖標）
├── bin/            1,180 行   CLI 進入點
├── e2e/            3,652 行   瀏覽器回歸測試
├── scripts/           164 行   建置腳本（Win98 圖標）
├── demo/           48,487 行   靜態展示（凍結，不與 app 同步）
└── docs/                         文件與領域筆記
```

**大小不代表重要性**：`lib/` 最大，但它是分層的；`components/` 次大，但真正複雜的是少數幾個檔案。

---

## 2. 資料流：一個訊息怎麼走完全程

理解這條鏈，就知道改動會不會互相踩到。

```
使用者輸入
  │
  ├─ components/ChatInput.tsx          composer（輸入框、按鈕列）
  │
  ├─ hooks/useAgentSession.ts           client 端的 session 狀態機
  │    └─ lib/useSessionModels.ts       模型清單、目前模型、切換
  │
  ├─ POST /api/agent/[id]               ← 唯一的「送出」入口
  │    └─ lib/rpc-manager.ts            startRpcSession()：在 server 端
  │         └─ lib/agent-session-wrapper.ts   建立 AgentSession 並持有
  │              └─ lib/pi-*             pi SDK 的薄封裝
  │
  ├─ GET /api/agent/[id]/events         SSE 事件流（server → client）
  │    └─ lib/agent-events.ts           事件型別與轉換
  │
  └─ components/MessageView.tsx         逐則渲染（Markdown、工具卡片）
       └─ lib/message-display.ts       切分與分類訊息內容
```

**讀法**：`lib/rpc-manager.ts` 是 server 端的樞紐，`hooks/useAgentSession.ts` 是 client 端的樞紐。兩邊的事件型別由 `lib/agent-events.ts` 對齊。

---

## 3. app/ —— server 端

### 3.1 頁面

| 檔案 | 角色 |
|---|---|
| `app/layout.tsx` | 根 layout：import 所有 CSS、注入主題初始化腳本、掛 PWA |
| `app/page.tsx` | 首頁：`<Suspense>` → `I18nProvider` → `AppShell` |
| `app/login/` | 密碼登入頁 |

### 3.2 API 路由（71 個）

`app/api/**/route.ts`，每個目錄一個路由。依用途分：

| 群組 | 數量 | 路由 |
|---|---|---|
| **sessions** | 13 | `sessions`、`sessions/[id]`、`/context`、`/entries/[entryId]/thinking`、`/entries/[entryId]/tool-result-image`、`/export`、`/fork`、`/state`、`/auto-name`、`sessions/delete`、`/search`、`/stats`、`/ui-state` |
| **agent** | 7 | `agent/[id]`（送訊息）、`agent/[id]/events`（SSE）、`agent/[id]/lease`（閒置計時）、`agent/[id]/bash-output`、`agent/new`、`agent/running`、`agent/debug` |
| **skills** | 6 | `skills`、`/check`、`/content`、`/install`、`/search`、`/update` |
| **auth** | 4 | `auth/providers`、`auth/api-key/[provider]`、`auth/login/[provider]`、`auth/logout/[provider]` |
| **models** | 4 | `models`、`models/default`、`models/enabled`、`models/refresh` |
| **models-config** | 4 | `models-config`、`/catalog`、`/discover`、`/test` |
| **mcp** | 4 | `mcp`、`mcp/test`、`mcp/sign-in`、`mcp/sign-in/[flowId]` |
| **subagents** | 3 | `subagents/settings`、`subagents/profiles`、`subagents/[id]` |
| **terminal** | 3 | `terminal`、`terminal/[id]`、`terminal/[id]/events` |
| **cwd** | 2 | `cwd/validate`、`cwd/browse` |
| **git** | 2 | `git/status`、`git/diff` |
| **plugins** | 2 | `plugins`、`plugins/check` |
| **push** | 2 | `push/config`、`push/subscribe` |
| 其他單個 | 17 | `files`、`file-index`、`worktrees`、`project-trust`、`tools/settings`、`queue-modes`、`notices`、`http-proxy`、`app-update`、`provider-usage/query`、`web-auth`、`web-plugins`、`home`、`open-in-explorer`、`default-cwd` |

**最重要的三個**：
- `agent/[id]/route.ts` —— 送出訊息（`session.prompt()`）
- `agent/[id]/events/route.ts` —— SSE 事件流
- `sessions/[id]/route.ts` —— 讀寫 session（讀 `.jsonl` 或記憶體中的 manager）

### 3.3 proxy.ts

全站請求的守門人（web 密碼、host 白名單）。**改它要非常小心** —— 它是安全邊界。

---

## 4. components/ —— client 端

169 個檔案，但**重量級集中在少數幾個**：

| 檔案 | 行數 | 角色 |
|---|---|---|
| `AppShell.tsx` | 3,233 | 唯一的根元件：側欄 + 聊天 + 右欄 + 設定面板，所有狀態的持有者 |
| `ChatInput.tsx` | 3,101 | composer |
| `SessionSidebar.tsx` | 3,067 | 側欄（session 樹、專案、檔案樹）|
| `ModelsConfig.tsx` | 2,736 | 設定 › 模型 |
| `MessageView.tsx` | 2,456 | 訊息渲染（Markdown、工具卡片、diff）|
| `McpConfig.tsx` | 2,280 | 設定 › MCP |
| `ChatWindow.tsx` | 2,277 | 聊天區（transcript + composer + 工具列）|
| `FileViewer.tsx` | 2,151 | 檔案預覽與編輯 |
| `FileExplorer.tsx` | 1,981 | 檔案樹 |
| `SidebarIcons.tsx` | ~330 | **本 fork 改動**：圖標的雙套機制 |

**其他都是小的、單一的元件**（`BranchNavigator`、`ModelSelector`、`McpAddServer`…），改動風險低。

---

## 5. hooks/ —— client 狀態

72 個檔案。分三類：

| 類 | 例 | 說明 |
|---|---|---|
| **領域狀態** | `useAgentSession`（2,666 行，最大）、`useSessionModels`、`useSessionUiState`、`useSessionCatalog` | 一個 session 的完整 client 狀態機 |
| **平台行為** | `useViewportHeight`、`useKeyboardShortcuts`、`useIsMobile`、`usePageHidden`、`useTheme` | 瀏覽器環境 |
| **呈現優化** | `useSkipOffscreenRows`、`useStreamingSelector`、`useTranscriptScroll`、`useLazyLoad` | 大量訊息時的效能 |

`useAgentSession.ts` 是 client 端最大的檔案，改它要讀 `docs/agents/sessions.md`。

---

## 6. lib/ —— 領域邏輯

291 個 `.ts`（120k 行），**這個倉庫真正的重量在這裡**。按子系統分：

| 子系統 | 檔數 | 核心檔 |
|---|---|---|
| **MCP** | 20 | `mcp-host`、`mcp-config-*`、`mcp-add`、`mcp-import`、`mcp-test`、`mcp-sign-in` |
| **檔案與安全** | 18 | `file-access`、`path-security`、`regular-file`、`worktree`、`text-edit` |
| **session 資料** | 14 | `session-path`、`session-tree`、`session-family`、`session-ui-state`、`session-fuzzy` |
| **模型與 provider** | 11 | `model-runtime`、`provider-listing`、`model-scope`、`enabled-models` |
| **agent 核心** | 8 | `rpc-manager`、`agent-session-wrapper`、`session-reader`、`session-fork` |
| **主題與樣式** | 4 | `theme`、`tool-presets`、`extension-ui-theme`、`terminal-theme` |
| 其他 | 216 | 單點工具函式、型別、常數 |

**檔案命名本身就是索引**：`mcp-*`、`session-*`、`model-*`、`file-*` 各自成群。

---

## 7. 本 fork 改了什麼（以及為什麼放在那些位置）

| 檔案 | 改動 | 理由 |
|---|---|---|
| `app/win98.css` | **新建**，913 行 | 上游不碰這個檔案 → rebase 不衝突 |
| `public/icons/win98/**` | **新建**，62 個 PNG | 同上 |
| `scripts/build-win98-icons.mjs` | **新建** | 同上；圖標可從上游素材重建 |
| `lib/theme.ts` | +17 行 | 主題註冊：`THEME_OPTIONS` 加一項、`DEFAULT_THEME`、`THEME_INIT_SCRIPT` |
| `hooks/useTheme.ts` | +13 行 | 無偏好時的預設主題 |
| `app/layout.tsx` | +1 行 | `import "./win98.css"` |
| `lib/i18n/messages/*.ts` | +1 行 ×4 | 主題名稱的翻譯 |
| `components/FileIcons.tsx` | +2 行 | 檔案圖標的 CSS 變數 |
| `components/SidebarIcons.tsx` | +~40 行 | 圖標的 `<image>` 雙套機制 |
| `components/ModelSelector.tsx` | +11 行 | 模型選單加廠商標誌 |
| `components/ProviderIcon.tsx` | +80 行 | 廠商標誌的模糊識別 |

**分佈的原則**：能不動上游的熱檔就不動。上游 90 天內 churn 最多的是
`app/globals.css`（72 次）和 `app/settings.css`（50 次）—— **Win98 主題一個字都沒寫在那裡**。

---

## 8. 領域筆記（docs/agents/）

**改任何檔案前，先讀它對應的筆記。** 這是上游的規則，不是我加的。

| 筆記 | 管什麼 |
|---|---|
| `sessions.md` | AgentSession 生命週期、分支、`.jsonl` 讀寫、SSE 重連 |
| `chat-transcript.md` | 訊息渲染、工具卡片、Markdown、效能 |
| `session-sidebar.md` | 側欄：專案分組、釘選、archive、搜尋 |
| `files-and-access.md` | `/api/files` 白名單（安全邊界）、worktree、檔案樹 |
| `models.md` | 預設模型、provider 目錄、models.json 編輯器 |
| `mcp-*.md`（4 份）| MCP 的執行期、設定、測試、新增 |
| `tools.md` | 工具預設、codemode、MCP 唯讀政策 |
| `settings-ui.md` | 一般設定、插件與技能路由 |
| `side-sessions.md` | 側邊對話（分支副本）|
| `subagents.md` | 內建 subagent 設定與 profiles |
| `web-plugins.md` | 擴充的 web card |
| `client-platform.md` | 快捷鍵、終端機、字型、行動鍵盤 |
| **`toolbox.md`** | **本 fork 新增**：用什麼工具、怎麼用、以及踩過的坑 |

---

## 9. 文件之間的關係

```
AGENTS.md                  ← 入口：快速開始、架構摘要、領域筆記索引
  ├─ docs/agents/*.md      ← 領域筆記：一個領域一份，動之前先讀
  │    └─ toolbox.md       ← 用什麼工具、怎麼用、踩過的坑
  ├─ docs/adr/*.md          ← 架構決策記錄（為什麼是這樣，不是另一樣）
  ├─ docs/win98-architecture.md   ← Win98 主題怎麼組裝、怎麼擴充
  ├─ docs/win98-todo.md           ← 還沒做的事
  └─ README.md                    ← 給使用者看：安裝、指令、與上游的關係
```

**規則**：
- 新增一個領域 → 在 `docs/agents/` 加一份，並在 `AGENTS.md` 的索引列出
- 記錄「為什麼這樣做」→ `docs/adr/`
- 記錄「怎麼做」→ `docs/agents/toolbox.md`
- 記錄「還沒做」→ `docs/win98-todo.md`

---

## 10. 快速定位：我想改 X，該看哪裡

| 我想改… | 先看 |
|---|---|
| 主題的顏色 | `app/win98.css` 的 palette 區塊；`app/status-color-contrast.test.mjs` 驗證 |
| 主題的圖標 | `scripts/build-win98-icons.mjs` 的兩張表；`public/icons/win98/` |
| 圖標的畫法 | `components/SidebarIcons.tsx`；`docs/agents/toolbox.md` §2 |
| 側欄的外觀 | `app/sidebar.css`、`components/SessionSidebar.tsx`、`docs/agents/session-sidebar.md` |
| 聊天區的渲染 | `components/MessageView.tsx`、`lib/message-display.ts`、`docs/agents/chat-transcript.md` |
| 一個 API 端點 | `app/api/**/route.ts`；對應的 `lib/` 領域檔 |
| 模型清單與切換 | `hooks/useSessionModels.ts`、`lib/model-runtime.ts`、`docs/agents/models.md` |
| 檔案存取與安全 | `lib/file-access.ts`、`lib/path-security.ts`、`docs/agents/files-and-access.md` |
| MCP | `lib/mcp-*.ts`、`docs/agents/mcp-*.md`（四份）|
| 終端機 | `lib/terminal-manager.ts`、`docs/agents/client-platform.md` |
| 擴充的 web card | `lib/web-plugins.ts`、`docs/agents/web-plugins.md` |
| 發佈流程 | `.github/workflows/publish.yml`、`docs/agents/toolbox.md` §6 |
| 部署 | `P:\Github\Tool\scripts\deploy-piweb-win98.ps1`、`docs/agents/toolbox.md` §7 |
