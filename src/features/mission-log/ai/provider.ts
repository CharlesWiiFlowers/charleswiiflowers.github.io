import { DEFAULT_CLASSIFICATIONS, type MissionLogAiMetadata, type MissionLogEntry } from "../types";
import { normalizeClassification, normalizeTags } from "../db";

export type AiStoragePreference = "session" | "local";

export interface AiProviderConfig {
  providerId: "openai-compatible";
  baseUrl: string;
  apiKey: string;
  model: string;
  storage: AiStoragePreference;
}

export interface AiEnrichmentRequest {
  entry: MissionLogEntry;
  availableClassifications: string[];
}

export interface MissionLogAiProvider {
  readonly id: string;
  readonly label: string;
  enrich(
    request: AiEnrichmentRequest,
    config: AiProviderConfig,
    fetchImpl?: typeof fetch,
  ): Promise<MissionLogAiMetadata>;
}

const CONFIG_KEY = "cosmic-place-mission-log-ai-config";

export const DEFAULT_AI_CONFIG: AiProviderConfig = {
  providerId: "openai-compatible",
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  model: "gpt-4o-mini",
  storage: "session",
};

export function loadAiConfig(): AiProviderConfig {
  try {
    const fromSession = sessionStorage.getItem(CONFIG_KEY);
    if (fromSession) {
      const parsed = JSON.parse(fromSession) as Partial<AiProviderConfig>;
      return { ...DEFAULT_AI_CONFIG, ...parsed, storage: "session" };
    }
    const fromLocal = localStorage.getItem(CONFIG_KEY);
    if (fromLocal) {
      const parsed = JSON.parse(fromLocal) as Partial<AiProviderConfig>;
      return { ...DEFAULT_AI_CONFIG, ...parsed, storage: "local" };
    }
  } catch {
    /* ignore storage failures */
  }
  return { ...DEFAULT_AI_CONFIG };
}

export function saveAiConfig(config: AiProviderConfig): void {
  try {
    sessionStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem(CONFIG_KEY);
    const payload = JSON.stringify(config);
    if (config.storage === "local") {
      localStorage.setItem(CONFIG_KEY, payload);
    } else {
      sessionStorage.setItem(CONFIG_KEY, payload);
    }
  } catch {
    /* ignore storage failures */
  }
}

export function clearAiConfig(): void {
  try {
    sessionStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem(CONFIG_KEY);
  } catch {
    /* ignore */
  }
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("AI response did not contain a valid JSON object.");
  }
  return JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
}

export const openAiCompatibleProvider: MissionLogAiProvider = {
  id: "openai-compatible",
  label: "OpenAI-Compatible API (OpenAI, OpenRouter, Ollama /v1)",

  async enrich(request, config, fetchImpl = fetch): Promise<MissionLogAiMetadata> {
    const baseUrl = config.baseUrl.trim().replace(/\/+$/, "");
    const model = config.model.trim();
    if (!baseUrl) {
      throw new Error("AI Base URL is required.");
    }
    if (!model) {
      throw new Error("AI model name is required.");
    }

    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(baseUrl);
    if (!config.apiKey.trim() && !isLocalhost) {
      throw new Error("API key is required for non-local AI endpoints.");
    }

    const needsTitle = request.entry.title.trim().length === 0;
    const classifications =
      request.availableClassifications.length > 0
        ? request.availableClassifications
        : [...DEFAULT_CLASSIFICATIONS];

    const systemPrompt = [
      "You are an assistant for a personal engineering journal called Mission Log.",
      "Analyze the user's raw entry and return ONLY a JSON object with keys:",
      needsTitle
        ? '- "title": concise title (max 8 words) because the entry has no title yet'
        : '- "title": null (the entry already has a title; do not generate one)',
      `- "classification": exactly one of [${classifications.join(", ")}]`,
      '- "summary": 1-2 sentence neutral summary',
      '- "tags": array of 2 to 5 short lowercase kebab-case tags',
      "Never rewrite or alter the user's original text.",
    ].join("\n");

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (config.apiKey.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }

    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: request.entry.originalText },
          ],
        }),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Network error";
      throw new Error(`Could not reach AI endpoint (${reason}).`);
    }

    if (!response.ok) {
      throw new Error(`AI provider returned HTTP ${response.status}.`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("AI provider returned an empty response.");
    }

    const parsed = extractJsonObject(content);
    const suggestedClassification = normalizeClassification(
      typeof parsed.classification === "string"
        ? parsed.classification
        : request.entry.classification,
    );

    return {
      generatedTitle:
        needsTitle && typeof parsed.title === "string" && parsed.title.trim()
          ? parsed.title.trim()
          : undefined,
      suggestedClassification,
      summary:
        typeof parsed.summary === "string" && parsed.summary.trim()
          ? parsed.summary.trim()
          : undefined,
      suggestedTags: Array.isArray(parsed.tags)
        ? normalizeTags(parsed.tags.filter((t): t is string => typeof t === "string"))
        : [],
      provider: this.id,
      model,
      processedAt: new Date().toISOString(),
    };
  },
};

export const AI_PROVIDERS: Record<string, MissionLogAiProvider> = {
  [openAiCompatibleProvider.id]: openAiCompatibleProvider,
};

export function getAiProvider(providerId: string): MissionLogAiProvider {
  return AI_PROVIDERS[providerId] ?? openAiCompatibleProvider;
}
