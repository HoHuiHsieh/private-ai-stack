/**
 * UI strings for the portal. Add a locale by adding a key to LOCALES and a
 * matching object to MESSAGES (TypeScript enforces the same keys everywhere).
 */

export const LOCALES = ["en", "zh-TW"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_COOKIE = "portal_locale";
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "English",
  "zh-TW": "繁體中文",
};

const en = {
  portal: {
    title: "Portal",
    hosts: "Hosts",
    signedInAs: "Signed in as",
    tokenExpires: "Access token expires",
    mcpEndpoints: "MCP endpoints",
    signOut: "Sign out",
    userMenu: "User menu",
    accountSettings: "Account settings",
    authHost: "Auth host",
    open: "Open",
    language: "Language",
    theme: "Theme",
    themeLight: "Light",
    themeDark: "Dark",
    themeSystem: "System",
    mcpDocs: "MCP docs",
    secrets: "Secrets",
    scheduler: "Scheduled tasks",
  },
  hosts: {
    openWebUI: { title: "Open WebUI", description: "Chat with the models." },
    bookstack: { title: "BookStack", description: "Knowledge base and documentation." },
    docling: { title: "Docling", description: "Document conversion (PDF, DOCX to Markdown)." },
  },
  docs: {
    title: "MCP endpoints",
    intro:
      "Each endpoint below is a Model Context Protocol server. Send JSON-RPC requests with HTTP POST and a Keycloak bearer token.",
    back: "Back to portal",
    endpoint: "Endpoint",
    version: "Version",
    auth: "Authentication",
    authBody:
      "Send an access token from the agent-service Keycloak realm as Authorization: Bearer <token>. Requests without a valid token get 401.",
    tools: "Tools",
    parameter: "Parameter",
    type: "Type",
    required: "Required",
    yes: "yes",
    no: "no",
    description: "Description",
    noParams: "No parameters.",
  },
  secrets: {
    title: "Secrets",
    intro:
      "API keys and tokens used by MCP services. Values are encrypted and cannot be viewed after saving; replace them to change.",
    personal: "Personal",
    personalHint: "Only you can read and change these.",
    public: "Public",
    publicHint: "Used when you have no personal value. Only admins can change these.",
    allTitle: "All secrets",
    listHint: "Personal secrets you can change, and public secrets. Values are never shown.",
    updatedBy: "Updated by",
    addTitle: "Save a secret",
    scope: "Scope",
    scopePersonal: "Personal",
    scopePublic: "Public (admins)",
    service: "Service",
    name: "Name",
    value: "Value",
    save: "Save",
    delete: "Delete",
    updated: "Updated",
    by: "by",
    empty: "No secrets yet.",
    saved: "Saved.",
    deleted: "Deleted.",
    nameHint: "Lowercase letters, digits, - or _ (up to 64 characters).",
    errors: {
      unauthorized: "Your session has expired. Sign in again.",
      forbidden: "Only admins can change public secrets.",
      forbidden_origin: "Request refused.",
      invalid_scope: "Choose a scope.",
      invalid_name: "Use lowercase letters, digits, - or _ for service and name.",
      invalid_value: "Enter a value (up to 4096 characters).",
      invalid_body: "The request could not be read.",
      failed: "Something went wrong. Try again.",
    },
  },
  scheduler: {
    title: "Scheduled tasks",
    intro:
      "Your reminders. Ask the assistant in chat to schedule, list, or cancel one; this page only shows them. Only you can see these.",
    tableTitle: "Your reminders",
    tableHint: "Soonest first. Cancelled, done, and failed reminders stay listed.",
    empty: "No scheduled tasks yet.",
    runAt: "Runs at",
    message: "Reminder",
    status: "Status",
    createdAt: "Created",
    actions: "",
    cancel: "Cancel",
    cancelled: "Reminder cancelled.",
    statuses: {
      pending: "Pending",
      done: "Done",
      failed: "Failed",
      cancelled: "Cancelled",
    },
    errors: {
      not_found: "That reminder is no longer pending.",
      unauthorized: "Your session has expired. Sign in again.",
      forbidden_origin: "Request refused.",
      invalid_id: "That reminder could not be identified.",
      failed: "Something went wrong. Try again.",
    },
  },
};

export type Messages = typeof en;

const zhTW: Messages = {
  portal: {
    title: "入口網站",
    hosts: "主機連結",
    signedInAs: "已登入為",
    tokenExpires: "存取權杖到期時間",
    mcpEndpoints: "MCP 端點",
    signOut: "登出",
    userMenu: "使用者選單",
    accountSettings: "帳號設定",
    authHost: "驗證主機",
    open: "開啟",
    language: "語言",
    theme: "主題",
    themeLight: "淺色",
    themeDark: "深色",
    themeSystem: "跟隨系統",
    mcpDocs: "MCP 文件",
    secrets: "密鑰",
    scheduler: "排程任務",
  },
  hosts: {
    openWebUI: { title: "Open WebUI", description: "與模型對話。" },
    bookstack: { title: "BookStack", description: "知識庫與文件。" },
    docling: { title: "Docling", description: "文件轉換（PDF、DOCX 轉 Markdown）。" },
  },
  docs: {
    title: "MCP 端點",
    intro: "以下每個端點都是 Model Context Protocol 伺服器。以 HTTP POST 傳送 JSON-RPC 請求，並附上 Keycloak 的 Bearer 權杖。",
    back: "返回入口網站",
    endpoint: "端點",
    version: "版本",
    auth: "驗證方式",
    authBody: "請以 Authorization: Bearer <權杖> 傳送 agent-service Keycloak 領域的存取權杖。權杖無效的請求會回傳 401。",
    tools: "工具",
    parameter: "參數",
    type: "類型",
    required: "必填",
    yes: "是",
    no: "否",
    description: "說明",
    noParams: "無參數。",
  },
  secrets: {
    title: "密鑰",
    intro: "MCP 服務使用的 API 金鑰與權杖。值會加密保存，儲存後無法再查看；如需變更請直接取代。",
    personal: "個人",
    personalHint: "只有您可以讀取與變更。",
    public: "公用",
    publicHint: "在您沒有個人設定時使用。只有管理員可以變更。",
    allTitle: "所有密鑰",
    listHint: "您可以變更的個人密鑰，以及公用密鑰。值不會顯示。",
    updatedBy: "更新者",
    addTitle: "儲存密鑰",
    scope: "範圍",
    scopePersonal: "個人",
    scopePublic: "公用（僅限管理員）",
    service: "服務",
    name: "名稱",
    value: "值",
    save: "儲存",
    delete: "刪除",
    updated: "更新於",
    by: "由",
    empty: "尚無密鑰。",
    saved: "已儲存。",
    deleted: "已刪除。",
    nameHint: "小寫英文字母、數字、- 或 _（最多 64 個字元）。",
    errors: {
      unauthorized: "您的登入已過期，請重新登入。",
      forbidden: "只有管理員可以變更公用密鑰。",
      forbidden_origin: "請求已被拒絕。",
      invalid_scope: "請選擇範圍。",
      invalid_name: "服務與名稱只能使用小寫英文字母、數字、- 或 _。",
      invalid_value: "請輸入值（最多 4096 個字元）。",
      invalid_body: "無法讀取請求內容。",
      failed: "發生錯誤，請再試一次。",
    },
  },
  scheduler: {
    title: "排程任務",
    intro: "您的提醒。請在對話中請助理新增、列出或取消提醒；此頁面只顯示提醒內容。只有您可以看到這些資料。",
    tableTitle: "您的提醒",
    tableHint: "依時間由近到遠排列。已取消、已完成與失敗的提醒仍會列出。",
    empty: "尚無排程任務。",
    runAt: "執行時間",
    message: "提醒內容",
    status: "狀態",
    createdAt: "建立時間",
    actions: "",
    cancel: "取消",
    cancelled: "已取消提醒。",
    statuses: {
      pending: "等待中",
      done: "已完成",
      failed: "失敗",
      cancelled: "已取消",
    },
    errors: {
      not_found: "此提醒已不在等待中。",
      unauthorized: "您的登入已過期，請重新登入。",
      forbidden_origin: "請求已被拒絕。",
      invalid_id: "無法辨識此提醒。",
      failed: "發生錯誤，請再試一次。",
    },
  },
};

export const MESSAGES: Record<Locale, Messages> = { en, "zh-TW": zhTW };

/** Pick a locale from the saved cookie, then Accept-Language, else English. */
export function resolveLocale(cookieValue: string | undefined, acceptLanguage: string | null): Locale {
  if (cookieValue && (LOCALES as readonly string[]).includes(cookieValue)) return cookieValue as Locale;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const tag = part.split(";")[0].trim().toLowerCase();
    if (tag.startsWith("zh")) return "zh-TW";
    if (tag.startsWith("en")) return "en";
  }
  return "en";
}
