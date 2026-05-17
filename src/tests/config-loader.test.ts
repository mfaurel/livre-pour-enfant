import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { writeFileSync, mkdirSync, rmSync } from "fs";
import { join } from "path";
import { loadConfig } from "../config-loader.js";

const TMP = join(process.cwd(), "tmp-test-config");

beforeEach(() => mkdirSync(TMP, { recursive: true }));
afterEach(() => rmSync(TMP, { recursive: true, force: true }));

function writeConfig(name: string, content: unknown) {
  const path = join(TMP, name);
  writeFileSync(path, JSON.stringify(content));
  return path;
}

describe("loadConfig", () => {
  it("loads a valid config with defaults applied", () => {
    const path = writeConfig("valid.json", {
      title: "Test Book",
      authorName: "Alice",
      theme: "adventure",
      mainCharacter: "Benny the Bear",
      moral: "Kindness matters",
    });

    const config = loadConfig(path);
    expect(config.title).toBe("Test Book");
    expect(config.pageCount).toBe(24);
    expect(config.imageProvider).toBe("placeholder");
    expect(config.outputDir).toBe("output");
  });

  it("throws when config file does not exist", () => {
    expect(() => loadConfig(join(TMP, "missing.json"))).toThrow(/not found/);
  });

  it("throws when a required field is missing", () => {
    const path = writeConfig("no-title.json", {
      authorName: "Bob",
      theme: "x",
      mainCharacter: "y",
      moral: "z",
    });
    expect(() => loadConfig(path)).toThrow(/title/);
  });

  it("throws when pageCount is out of range", () => {
    const path = writeConfig("bad-page-count.json", {
      title: "T",
      authorName: "A",
      theme: "x",
      mainCharacter: "y",
      moral: "z",
      pageCount: 100,
    });
    expect(() => loadConfig(path)).toThrow(/pageCount/);
  });

  it("overrides defaults with provided values", () => {
    const path = writeConfig("override.json", {
      title: "My Book",
      authorName: "Carol",
      theme: "friendship",
      mainCharacter: "Dino",
      moral: "Share",
      pageCount: 32,
      imageProvider: "fal",
    });
    const config = loadConfig(path);
    expect(config.pageCount).toBe(32);
    expect(config.imageProvider).toBe("fal");
  });

  it("throws when config JSON is malformed", () => {
    const path = join(TMP, "bad.json");
    writeFileSync(path, "{ not valid json }");
    expect(() => loadConfig(path)).toThrow(/parse/i);
  });
});
