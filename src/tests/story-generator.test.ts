import { describe, it, expect, vi } from "vitest";
import { generateStory } from "../story-generator.js";
import type { BookConfig } from "../config-loader.js";

const BASE_CONFIG: BookConfig = {
  title: "Test Story",
  authorName: "Tester",
  theme: "friendship",
  mainCharacter: "Pip the Mouse",
  moral: "Be kind",
  pageCount: 4,
  outputDir: "output",
  imageProvider: "placeholder",
};

function makeStoryResponse(pageCount: number) {
  return {
    title: "Test Story",
    blurb: "A lovely tale for little ones.",
    pages: Array.from({ length: pageCount }, (_, i) => ({
      pageNumber: i + 1,
      text: `Page ${i + 1} text.`,
      sceneDescription: `Scene ${i + 1}: Pip the Mouse in a meadow.`,
    })),
  };
}

describe("generateStory", () => {
  it("returns a story with the correct number of pages", async () => {
    const mockClient = {
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ type: "text", text: JSON.stringify(makeStoryResponse(4)) }],
        }),
      },
    };

    const story = await generateStory(BASE_CONFIG, { client: mockClient as never });
    expect(story.pages).toHaveLength(4);
    expect(story.title).toBe("Test Story");
    expect(story.blurb).toBeTruthy();
  });

  it("each page has required fields", async () => {
    const mockClient = {
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ type: "text", text: JSON.stringify(makeStoryResponse(4)) }],
        }),
      },
    };

    const story = await generateStory(BASE_CONFIG, { client: mockClient as never });
    for (const page of story.pages) {
      expect(typeof page.pageNumber).toBe("number");
      expect(typeof page.text).toBe("string");
      expect(page.text.length).toBeGreaterThan(0);
      expect(typeof page.sceneDescription).toBe("string");
      expect(page.sceneDescription.length).toBeGreaterThan(0);
    }
  });

  it("throws when Claude returns the wrong page count", async () => {
    const mockClient = {
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ type: "text", text: JSON.stringify(makeStoryResponse(10)) }],
        }),
      },
    };

    await expect(generateStory(BASE_CONFIG, { client: mockClient as never })).rejects.toThrow(
      /Expected 4 pages/
    );
  });

  it("throws when Claude returns non-JSON text", async () => {
    const mockClient = {
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [{ type: "text", text: "Sorry, I cannot do that." }],
        }),
      },
    };

    await expect(generateStory(BASE_CONFIG, { client: mockClient as never })).rejects.toThrow(
      /parse story JSON/
    );
  });
});
