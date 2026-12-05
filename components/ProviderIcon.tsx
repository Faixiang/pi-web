const PROVIDER_ICONS: Record<string, { symbol: string; color: boolean }> = {
  anthropic: { symbol: "anthropic", color: false },
  openai: { symbol: "openai", color: false },
  "openai-codex": { symbol: "openai", color: false },
  google: { symbol: "google", color: true },
  "google-vertex": { symbol: "google", color: true },
  "ant-ling": { symbol: "antgroup", color: true },
  deepseek: { symbol: "deepseek", color: true },
  groq: { symbol: "groq", color: false },
  "llama.cpp": { symbol: "llama-cpp", color: false },
  mistral: { symbol: "mistral", color: true },
  moonshotai: { symbol: "moonshot", color: false },
  "moonshotai-cn": { symbol: "moonshot", color: false },
  moonshot: { symbol: "moonshot", color: false },
  minimax: { symbol: "minimax", color: true },
  "minimax-cn": { symbol: "minimax", color: true },
  fireworks: { symbol: "fireworks", color: true },
  huggingface: { symbol: "huggingface", color: true },
  cerebras: { symbol: "cerebras", color: true },
  openrouter: { symbol: "openrouter", color: false },
  xai: { symbol: "xai", color: false },
  "cloudflare-ai-gateway": { symbol: "cloudflare", color: true },
  "cloudflare-workers-ai": { symbol: "cloudflare", color: true },
  "vercel-ai-gateway": { symbol: "vercel", color: false },
  "github-copilot": { symbol: "githubcopilot", color: false },
  "amazon-bedrock": { symbol: "aws", color: true },
  azure: { symbol: "azure", color: true },
  // pi's id before 1.0.3; a models.json block may still name it.
  "azure-openai-responses": { symbol: "azure", color: true },
  "kimi-coding": { symbol: "kimi", color: true },
  nvidia: { symbol: "nvidia", color: true },
  opencode: { symbol: "opencode", color: false },
  "opencode-go": { symbol: "opencode", color: false },
  qwen: { symbol: "qwen", color: true },
  xiaomi: { symbol: "xiaomimimo", color: false },
  "xiaomi-token-plan-ams": { symbol: "xiaomimimo", color: false },
  "xiaomi-token-plan-cn": { symbol: "xiaomimimo", color: false },
  "xiaomi-token-plan-sgp": { symbol: "xiaomimimo", color: false },
  zai: { symbol: "zai", color: false },
  "zai-coding-cn": { symbol: "zai", color: false },
  zhipu: { symbol: "zhipu", color: true },
  cohere: { symbol: "cohere", color: true },
  perplexity: { symbol: "perplexity", color: true },
  together: { symbol: "together", color: true },
  grok: { symbol: "grok", color: false },
};

/**
 * Substrings that name a provider, matched against a provider id or a model
 * id when the id itself is not one of the known providers. A models.json
 * block names its own provider ("LLMAPI-Cluade"), and the models under it
 * carry the vendor's name in the model id ("claude-opus-5-5"), so the mark
 * can still be found.
 */
const PROVIDER_HINTS: [string, string][] = [
  ["claude", "anthropic"],
  ["anthropic", "anthropic"],
  ["gpt", "openai"],
  ["openai", "openai"],
  ["chatgpt", "openai"],
  ["o1", "openai"],
  ["o3", "openai"],
  ["o4", "openai"],
  ["gemini", "google"],
  ["google", "google"],
  ["bison", "google"],
  ["deepseek", "deepseek"],
  ["groq", "groq"],
  ["llama", "llama-cpp"],
  ["mistral", "mistral"],
  ["mixtral", "mistral"],
  ["codestral", "mistral"],
  ["moonshot", "moonshot"],
  ["kimi", "kimi"],
  ["minimax", "minimax"],
  ["fireworks", "fireworks"],
  ["huggingface", "huggingface"],
  ["cerebras", "cerebras"],
  ["openrouter", "openrouter"],
  ["grok", "grok"],
  ["xai", "xai"],
  ["cloudflare", "cloudflare"],
  ["vercel", "vercel"],
  ["copilot", "githubcopilot"],
  ["bedrock", "aws"],
  ["nova", "aws"],
  ["azure", "azure"],
  ["qwen", "qwen"],
  ["tongyi", "qwen"],
  ["glm", "zhipu"],
  ["zhipu", "zhipu"],
  ["command", "cohere"],
  ["cohere", "cohere"],
  ["perplexity", "perplexity"],
  ["sonar", "perplexity"],
  ["together", "together"],
  ["ant", "antgroup"],
  ["nvidia", "nvidia"],
  ["opencode", "opencode"],
  ["mimo", "xiaomimimo"],
  ["xiaomi", "xiaomimimo"],
  ["zai", "zai"],
  ["glm-", "zhipu"],
];

/**
 * The provider's mark, from whatever names it. An id that is a known
 * provider wins; otherwise the id and the model id are searched for a
 * vendor's name, so a models.json provider that fronts a known vendor
 * still shows that vendor's mark.
 */
function resolveProviderIcon(provider: string, modelId?: string): { symbol: string; color: boolean } | undefined {
  const known = PROVIDER_ICONS[provider];
  if (known) return known;
  const haystack = `${provider} ${modelId ?? ""}`.toLowerCase();
  for (const [hint, symbol] of PROVIDER_HINTS) {
    if (!haystack.includes(hint)) continue;
    const match = PROVIDER_ICONS[symbol];
    if (match) return match;
  }
  return undefined;
}

export function ProviderIcon({ id, size, modelId }: { id: string; size: number; modelId?: string }) {
  const icon = resolveProviderIcon(id, modelId);
  if (icon) {
    return (
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={icon.color ? undefined : "currentColor"}
        style={{ color: "var(--text-muted)", flexShrink: 0 }}
      >
        <use href={`/provider-icons.svg#${icon.symbol}`} />
      </svg>
    );
  }

  const label = id
    .split(/[-_]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "?";
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        border: "1px solid var(--border)",
        borderRadius: 4,
        color: "var(--text-dim)",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        fontSize: Math.max(8, Math.floor(size * 0.42)),
        fontWeight: 700,
        lineHeight: 1,
      }}
    >
      {label}
    </span>
  );
}
