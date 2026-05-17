import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

export interface BookConfig {
  title: string;
  authorName: string;
  theme: string;
  mainCharacter: string;
  moral: string;
  pageCount: number;
  outputDir: string;
  imageProvider: "fal" | "replicate" | "placeholder";
  locales: string[];   // e.g. ["fr", "en"] — first entry is the source locale
  seed?: number;
}

const DEFAULTS: Partial<BookConfig> = {
  pageCount: 24,
  outputDir: "output",
  imageProvider: "placeholder",
  locales: ["fr", "en"],
};

const REQUIRED: (keyof BookConfig)[] = [
  "title",
  "authorName",
  "theme",
  "mainCharacter",
  "moral",
];

export function loadConfig(configPath?: string): BookConfig {
  const path = resolve(configPath ?? "book.config.json");

  if (!existsSync(path)) {
    throw new Error(
      `Config file not found: ${path}\nCreate book.config.json or pass --config <path>`
    );
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf-8"));
  } catch {
    throw new Error(`Failed to parse config file: ${path}`);
  }

  if (typeof raw !== "object" || raw === null) {
    throw new Error("Config file must be a JSON object");
  }

  const merged = { ...DEFAULTS, ...(raw as Record<string, unknown>) } as BookConfig;

  for (const key of REQUIRED) {
    if (!merged[key]) {
      throw new Error(`Missing required config field: "${key}"`);
    }
  }

  if (typeof merged.pageCount !== "number" || merged.pageCount < 8 || merged.pageCount > 48) {
    throw new Error("pageCount must be a number between 8 and 48");
  }

  return merged;
}
