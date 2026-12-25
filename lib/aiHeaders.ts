/** Headers that carry a visitor's own AI settings with each request. Shared by client and server. */
export const AI_HEADERS = {
  provider: "x-lumen-ai-provider",
  key: "x-lumen-ai-key",
  baseUrl: "x-lumen-ai-base-url",
  model: "x-lumen-ai-model",
} as const;

export type AiProvider = "anthropic" | "openai";

export type AiSettings = {
  provider: AiProvider;
  key: string;
  /** OpenAI-compatible only, e.g. https://api.openai.com/v1 */
  baseUrl: string;
  /** Optional for Anthropic (defaults to the app's model); required for OpenAI-compatible. */
  model: string;
};
