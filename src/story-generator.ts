import Anthropic from "@anthropic-ai/sdk";
import type { BookConfig } from "./config-loader.js";

export type Locale = "fr" | "en" | string;

export interface LocalizedText {
  [locale: string]: string;
}

export interface I18nStoryPage {
  pageNumber: number;
  text: LocalizedText;
  sceneDescription: string; // always English — used as image-generation prompt
}

export interface I18nStory {
  sourceLocale: Locale;
  title: LocalizedText;
  blurb: LocalizedText;
  pages: I18nStoryPage[];
}

// Convenience: a story resolved to a single locale (what the PDF assembler consumes)
export interface StoryPage {
  pageNumber: number;
  text: string;
  sceneDescription: string;
}

export interface Story {
  title: string;
  blurb: string;
  pages: StoryPage[];
}

export function resolveLocale(i18n: I18nStory, locale: Locale): Story {
  const fallback = i18n.sourceLocale;
  return {
    title: i18n.title[locale] ?? i18n.title[fallback],
    blurb: i18n.blurb[locale] ?? i18n.blurb[fallback],
    pages: i18n.pages.map((p) => ({
      pageNumber: p.pageNumber,
      text: p.text[locale] ?? p.text[fallback],
      sceneDescription: p.sceneDescription,
    })),
  };
}

export interface StoryGeneratorOptions {
  client?: Anthropic;
}

const SYSTEM_PROMPT = `Tu es un auteur de livres pour enfants spécialisé dans les livres pour les 4 ans.
Utilise des mots simples (max 2 syllabes si possible), des phrases courtes (max 8 mots), et un ton chaleureux et rassurant.
Génère toujours du JSON valide correspondant au schéma fourni. Ne mets pas de balises markdown autour du JSON.`;

export async function generateStory(
  config: BookConfig,
  options: StoryGeneratorOptions = {}
): Promise<I18nStory> {
  const client = options.client ?? new Anthropic();

  const userPrompt = `Écris un livre illustré pour enfants avec ces détails :
- Titre (en français) : "${config.title}"
- Personnage principal : ${config.mainCharacter}
- Thème : ${config.theme}
- Morale : ${config.moral}
- Nombre de pages (hors couverture) : ${config.pageCount}

Retourne un objet JSON avec cette forme exacte :
{
  "sourceLocale": "fr",
  "title": { "fr": string, "en": string },
  "blurb": { "fr": string (2-3 phrases pour la fiche Amazon, destinées aux parents), "en": string },
  "pages": [
    {
      "pageNumber": number (commence à 1),
      "text": {
        "fr": string (texte de la page en français, max 15 mots, vocabulaire simple pour 4 ans),
        "en": string (traduction anglaise fidèle)
      },
      "sceneDescription": string (description en anglais de l'illustration pour ce passage, style aquarelle douce)
    }
  ]
}

Le tableau pages doit avoir exactement ${config.pageCount} entrées.`;

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 6000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }],
  });

  const textBlock = message.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content");
  }

  let story: I18nStory;
  try {
    story = JSON.parse(textBlock.text) as I18nStory;
  } catch {
    throw new Error(`Failed to parse story JSON from Claude: ${textBlock.text.slice(0, 200)}`);
  }

  if (!Array.isArray(story.pages) || story.pages.length !== config.pageCount) {
    throw new Error(`Expected ${config.pageCount} pages, got ${story.pages?.length ?? 0}`);
  }

  return story;
}
