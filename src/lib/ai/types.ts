// AI integration constants and the admin-safe view of the settings. Plain module (no server imports),
// shared by server code and the admin form.
export const AI_PROVIDERS = ["openai", "gemini"] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];
export const AI_PROVIDER_NAMES: Record<AiProvider, string> = { openai: "OpenAI", gemini: "Google Gemini" };

export type TestResult = { at: string; ok: boolean; message: string };

/** What an admin page may see: never the key or its ciphertext. */
export type ProviderView = { enabled: boolean; model: string; lastTest: TestResult | null; lastSuccessAt: string | null; keySet: boolean; keySetAt: string | null; keySetBy: string | null };
export type AiSettingsView = {
  active: AiProvider | null;
  providers: Record<AiProvider, ProviderView>;
  limits: { perUserPerDay: number; perWorkspacePerDay: number };
  masterKey: { ok: boolean; reason?: string };
};
