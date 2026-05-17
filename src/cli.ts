import "dotenv/config";
import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { loadConfig } from "./config-loader.js";
import { generateStory } from "./story-generator.js";
import { generateImage } from "./image-generator.js";
import { assemblePdfs } from "./pdf-assembler.js";

function parseArgs(argv: string[]): { configPath?: string; dryRun: boolean; seed?: number } {
  const args = argv.slice(2);
  let configPath: string | undefined;
  let dryRun = false;
  let seed: number | undefined;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--config" && args[i + 1]) configPath = args[++i];
    if (args[i] === "--dry-run") dryRun = true;
    if (args[i] === "--seed" && args[i + 1]) seed = parseInt(args[++i], 10);
  }

  return { configPath, dryRun, seed };
}

async function main() {
  const { configPath, dryRun, seed } = parseArgs(process.argv);

  console.log("📖 Loading config…");
  const config = loadConfig(configPath);

  const runId = new Date().toISOString().replace(/[:.]/g, "-");
  const runDir = join(config.outputDir, runId);
  const imageDir = join(runDir, "images");
  mkdirSync(imageDir, { recursive: true });

  console.log(`✨ Generating story: "${config.title}"…`);
  const story = await generateStory(config);
  writeFileSync(join(runDir, "story.json"), JSON.stringify(story, null, 2));
  console.log(`   Generated ${story.pages.length} pages.`);

  const provider = dryRun ? "placeholder" : config.imageProvider;
  if (dryRun) console.log("🖼  Dry-run mode — using placeholder images.");

  console.log("🎨 Generating cover image…");
  await generateImage(
    `Cover illustration for a children's book titled "${story.title}". ${config.mainCharacter} in a magical setting. ${config.theme}.`,
    "colour",
    0,
    { provider, outputDir: imageDir, seed }
  );
  await generateImage(
    `Cover illustration for a children's book titled "${story.title}". ${config.mainCharacter} in a magical setting. ${config.theme}.`,
    "line-art",
    0,
    { provider, outputDir: imageDir, seed }
  );

  console.log("🖼  Generating page illustrations…");
  for (const page of story.pages) {
    process.stdout.write(`   Page ${page.pageNumber}/${story.pages.length}…\r`);
    await generateImage(page.sceneDescription, "colour", page.pageNumber, {
      provider,
      outputDir: imageDir,
      seed,
    });
    await generateImage(page.sceneDescription, "line-art", page.pageNumber, {
      provider,
      outputDir: imageDir,
      seed,
    });
  }
  console.log("");

  console.log("📄 Assembling PDFs…");
  const { storyBookPath, colouringBookPath } = await assemblePdfs(story, imageDir, {
    outputDir: runDir,
    authorName: config.authorName,
  });

  console.log("");
  console.log("✅ Done!");
  console.log(`   Story book:    ${storyBookPath}`);
  console.log(`   Colouring book: ${colouringBookPath}`);
  console.log(`   Assets saved to: ${runDir}`);
}

main().catch((err) => {
  console.error("❌ Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
