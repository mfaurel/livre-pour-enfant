/**
 * Assembles PDFs from an existing story.i18n.json without any API calls.
 * Generates one story-book and one colouring-book per locale.
 * Usage: tsx src/assemble-from-story.ts <run-dir> [locale,locale,...]
 */
import { readFileSync } from "fs";
import { join, resolve } from "path";
import { generateImage } from "./image-generator.js";
import { assemblePdfs } from "./pdf-assembler.js";
import { resolveLocale } from "./story-generator.js";
import type { I18nStory } from "./story-generator.js";

const runDir = resolve(process.argv[2] ?? "output/manual-run");
const locales = (process.argv[3] ?? "fr,en").split(",");
const imageDir = join(runDir, "images");

const i18n: I18nStory = JSON.parse(
  readFileSync(join(runDir, "story.i18n.json"), "utf-8")
);

console.log(`📖 Story loaded: "${i18n.title[i18n.sourceLocale]}" — ${i18n.pages.length} pages`);
console.log(`🌐 Locales: ${locales.join(", ")}`);

console.log("🖼  Generating placeholder images…");

for (const style of ["colour", "line-art"] as const) {
  await generateImage("Cover illustration", style, 0, { provider: "placeholder", outputDir: imageDir });
}

for (const page of i18n.pages) {
  process.stdout.write(`   Page ${page.pageNumber}/${i18n.pages.length}…\r`);
  for (const style of ["colour", "line-art"] as const) {
    await generateImage(page.sceneDescription, style, page.pageNumber, {
      provider: "placeholder",
      outputDir: imageDir,
    });
  }
}
console.log(`   All images done.          `);

console.log("📄 Assembling PDFs…");

for (const locale of locales) {
  const story = resolveLocale(i18n, locale);
  const { storyBookPath, colouringBookPath } = await assemblePdfs(story, imageDir, {
    outputDir: runDir,
    authorName: "Votre Nom / Your Name",
    locale,
  });
  console.log(`   [${locale.toUpperCase()}] Story book:     ${storyBookPath}`);
  console.log(`   [${locale.toUpperCase()}] Colouring book: ${colouringBookPath}`);
}

console.log("\n✅ Done!");
