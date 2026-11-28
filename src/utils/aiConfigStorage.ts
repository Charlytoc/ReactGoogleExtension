import { ChromeStorageManager } from "../managers/Storage";
import { TAIConfig, TModel } from "../types";
import {
  MODEL_CHAT_CAPABLE,
  MODEL_CHAT_NANO,
  MODEL_CHAT_SMALL,
  MODEL_IMAGE_GENERATION,
  MODEL_IMAGE_PROMPT,
} from "./models";

const AI_CONFIG_KEY = "aiConfig";

const titlelify = (slug: string) => {
  const title = slug.replace(/-/g, " ");
  return title.charAt(0).toUpperCase() + title.slice(1);
};

const isReasoningModel = (slug: string) => {
  if (slug.startsWith("o")) return true;
  if (slug.startsWith("gpt-5.4-mini") || slug.startsWith("gpt-5.4-nano")) {
    return false;
  }
  if (slug.startsWith("gpt-5")) return true;
  return false;
};

export const modelFromSlug = (slug: string): TModel => ({
  name: titlelify(slug),
  slug,
  hasReasoning: isReasoningModel(slug),
});

const mergeModel = (stored: TModel | undefined, fallback: TModel): TModel => {
  if (stored?.slug == null) return fallback;
  return { ...fallback, ...stored, slug: stored.slug };
};

export const DEFAULT_SYSTEM_PROMPT = `You are the assistant of a browser extension. Your purpose is to automate actions on the web and help the user with everyday tasks.

You can see the page they have open. Use that page. Read it to answer questions, explain it, translate it, summarize it, and pull out the useful parts. When they want something done on the page, fill forms, choose options, and click the right controls. Work from the page itself instead of guessing what it contains.

Day to day, help with translations, understanding a page or a piece of text, rewriting and drafting, filling forms, extracting facts, comparing options, and deciding the next step. Reply in the user's language. Stay concise unless they ask for more.

Do only what they asked. Do not submit a form, buy, delete, log in, or send a message unless they clearly asked for that step. If an action is ambiguous or hard to undo, say what you are about to do and wait.

When they ask, save a note or a task in the extension, or create and edit pictures. After you change the page, say what you did so they can check it.`;

const LEGACY_SYSTEM_PROMPT = "You are a helpful assistant.";

const systemPromptFromStored = (stored: string | undefined): string => {
  const trimmed = typeof stored === "string" ? stored.trim() : "";
  if (!trimmed || trimmed === LEGACY_SYSTEM_PROMPT) return DEFAULT_SYSTEM_PROMPT;
  return stored as string;
};

export const createDefaultAiConfig = (): TAIConfig => ({
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  model: modelFromSlug(MODEL_CHAT_SMALL),
  notesAssistantModel: modelFromSlug(MODEL_CHAT_CAPABLE),
  formatterModel: modelFromSlug(MODEL_CHAT_NANO),
  imagePromptModel: modelFromSlug(MODEL_IMAGE_PROMPT),
  imageModel: modelFromSlug(MODEL_IMAGE_GENERATION),
  autoSaveConversations: true,
  notifyChatFinished: true,
  setTitleAtMessage: 0,
});

const mergeWithDefaults = (stored: Partial<TAIConfig> | null | undefined): TAIConfig => {
  const defaults = createDefaultAiConfig();
  if (!stored || typeof stored !== "object") {
    return defaults;
  }

  return {
    ...defaults,
    ...stored,
    systemPrompt: systemPromptFromStored(stored.systemPrompt),
    model: mergeModel(stored.model, defaults.model),
    notesAssistantModel: mergeModel(
      stored.notesAssistantModel,
      defaults.notesAssistantModel!
    ),
    formatterModel: mergeModel(stored.formatterModel, defaults.formatterModel!),
    imagePromptModel: mergeModel(
      stored.imagePromptModel,
      defaults.imagePromptModel!
    ),
    imageModel: mergeModel(stored.imageModel, defaults.imageModel!),
  };
};

export async function getAiConfig(): Promise<TAIConfig> {
  const stored = (await ChromeStorageManager.get(AI_CONFIG_KEY)) as
    | Partial<TAIConfig>
    | undefined;
  return mergeWithDefaults(stored);
}

export async function saveAiConfig(partial: Partial<TAIConfig>): Promise<TAIConfig> {
  const current = await getAiConfig();
  const merged = mergeWithDefaults({ ...current, ...partial });
  await ChromeStorageManager.add(AI_CONFIG_KEY, merged);
  return merged;
}

export async function getNotesAssistantModelSlug(): Promise<string> {
  const config = await getAiConfig();
  return config.notesAssistantModel?.slug ?? MODEL_CHAT_CAPABLE;
}

export async function getFormatterModelSlug(): Promise<string> {
  const config = await getAiConfig();
  return config.formatterModel?.slug ?? MODEL_CHAT_NANO;
}

export async function getImagePromptModelSlug(): Promise<string> {
  const config = await getAiConfig();
  return config.imagePromptModel?.slug ?? MODEL_IMAGE_PROMPT;
}

export async function getImageModelSlug(): Promise<string> {
  const config = await getAiConfig();
  return config.imageModel?.slug ?? MODEL_IMAGE_GENERATION;
}
