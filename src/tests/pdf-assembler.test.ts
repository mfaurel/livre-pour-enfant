import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdirSync, rmSync, existsSync, statSync } from "fs";
import { join } from "path";
import { assemblePdfs } from "../pdf-assembler.js";
import { generateImage } from "../image-generator.js";
import type { Story } from "../story-generator.js";

const TMP = join(process.cwd(), "tmp-test-pdf");
const IMAGE_DIR = join(TMP, "images");

const FIXTURE_STORY: Story = {
  title: "The Little Cloud",
  blurb: "A small cloud learns to make rain and helps the flowers grow.",
  pages: [
    { pageNumber: 1, text: "Cloud was small and white.", sceneDescription: "A fluffy white cloud in a blue sky." },
    { pageNumber: 2, text: "He wanted to make rain.", sceneDescription: "Cloud looking down at dry flowers." },
    { pageNumber: 3, text: "He tried very hard.", sceneDescription: "Cloud puffing up with effort." },
    { pageNumber: 4, text: "Rain fell! The flowers smiled.", sceneDescription: "Rain drops falling on colourful flowers." },
  ],
};

beforeAll(async () => {
  mkdirSync(IMAGE_DIR, { recursive: true });

  // Generate placeholder images for cover + 4 pages
  for (let i = 0; i <= FIXTURE_STORY.pages.length; i++) {
    await generateImage(`Scene ${i}`, "colour", i, { provider: "placeholder", outputDir: IMAGE_DIR });
    await generateImage(`Scene ${i}`, "line-art", i, { provider: "placeholder", outputDir: IMAGE_DIR });
  }
});

afterAll(() => rmSync(TMP, { recursive: true, force: true }));

describe("assemblePdfs", () => {
  it("produces both PDF files", async () => {
    const { storyBookPath, colouringBookPath } = await assemblePdfs(FIXTURE_STORY, IMAGE_DIR, {
      outputDir: TMP,
      authorName: "Test Author",
    });

    expect(existsSync(storyBookPath)).toBe(true);
    expect(existsSync(colouringBookPath)).toBe(true);
  });

  it("story book PDF is non-empty", async () => {
    const { storyBookPath } = await assemblePdfs(FIXTURE_STORY, IMAGE_DIR, {
      outputDir: TMP,
      authorName: "Test Author",
    });

    const stat = statSync(storyBookPath);
    expect(stat.size).toBeGreaterThan(1000);
  });

  it("colouring book PDF is non-empty", async () => {
    const { colouringBookPath } = await assemblePdfs(FIXTURE_STORY, IMAGE_DIR, {
      outputDir: TMP,
      authorName: "Test Author",
    });

    const stat = statSync(colouringBookPath);
    expect(stat.size).toBeGreaterThan(1000);
  });

  it("output paths end with .pdf", async () => {
    const { storyBookPath, colouringBookPath } = await assemblePdfs(FIXTURE_STORY, IMAGE_DIR, {
      outputDir: TMP,
      authorName: "Test Author",
    });

    expect(storyBookPath).toMatch(/\.pdf$/);
    expect(colouringBookPath).toMatch(/\.pdf$/);
  });
});
