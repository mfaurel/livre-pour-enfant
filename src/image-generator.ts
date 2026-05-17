import { writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { deflateSync, crc32 } from "zlib";

export type ImageStyle = "colour" | "line-art";

export interface ImageGeneratorOptions {
  provider: "fal" | "replicate" | "placeholder";
  outputDir: string;
  seed?: number;
}

export interface GeneratedImage {
  filePath: string;
  style: ImageStyle;
}

export async function generateImage(
  sceneDescription: string,
  style: ImageStyle,
  pageNumber: number,
  options: ImageGeneratorOptions
): Promise<GeneratedImage> {
  mkdirSync(options.outputDir, { recursive: true });

  const fileName = `page-${String(pageNumber).padStart(3, "0")}-${style}.png`;
  const filePath = join(options.outputDir, fileName);

  if (options.provider === "placeholder") {
    return await generatePlaceholder(style, pageNumber, filePath);
  }

  if (options.provider === "fal") {
    return generateWithFal(sceneDescription, style, pageNumber, filePath, options.seed);
  }

  throw new Error(`Unsupported image provider: ${options.provider}`);
}

async function generatePlaceholder(
  style: ImageStyle,
  pageNumber: number,
  filePath: string
): Promise<GeneratedImage> {
  // Try canvas first for a richer placeholder
  try {
    // Dynamic import via eval so TypeScript skips module resolution for this optional dep
    // eslint-disable-next-line no-eval
    const { createCanvas } = await (eval('import("canvas")') as Promise<{ createCanvas: (w: number, h: number) => { getContext: (t: string) => CanvasRenderingContext2D; toBuffer: (t: string) => Buffer } }>);
    const SIZE = 2550;
    const canvas = createCanvas(SIZE, SIZE);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = style === "colour" ? "#f0e8d0" : "#ffffff";
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.strokeStyle = style === "colour" ? "#8b6914" : "#000000";
    ctx.lineWidth = style === "colour" ? 6 : 4;
    ctx.strokeRect(75, 75, SIZE - 150, SIZE - 150);
    ctx.fillStyle = style === "colour" ? "#5a3e1b" : "#000000";
    ctx.font = "bold 80px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`Page ${pageNumber}`, SIZE / 2, SIZE / 2 - 60);
    ctx.font = "bold 60px sans-serif";
    ctx.fillText(style === "colour" ? "COLOUR STORY" : "COLOURING BOOK", SIZE / 2, SIZE - 120);
    writeFileSync(filePath, canvas.toBuffer("image/png"));
    return { filePath, style };
  } catch {
    // canvas not installed — generate a valid PNG from raw bytes using built-in zlib
  }

  writeFileSync(filePath, buildSolidPng(100, 100, style === "colour" ? [240, 232, 208] : [255, 255, 255]));
  return { filePath, style };
}

function buildSolidPng(width: number, height: number, rgb: [number, number, number]): Buffer {
  // Raw scanline data: filter byte (0) + RGB per pixel, for every row
  const rowSize = 1 + width * 3;
  const raw = Buffer.alloc(height * rowSize);
  for (let y = 0; y < height; y++) {
    raw[y * rowSize] = 0; // filter type None
    for (let x = 0; x < width; x++) {
      const off = y * rowSize + 1 + x * 3;
      raw[off] = rgb[0];
      raw[off + 1] = rgb[1];
      raw[off + 2] = rgb[2];
    }
  }

  const PNG_SIG = Buffer.from("89504e470d0a1a0a", "hex");
  const compressed = deflateSync(raw);

  function chunk(type: string, data: Buffer): Buffer {
    const typeBuf = Buffer.from(type, "ascii");
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length);
    const crcVal = crc32(Buffer.concat([typeBuf, data])) as unknown as number;
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crcVal >>> 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;  // bit depth
  ihdrData[9] = 2;  // colour type: RGB
  // bytes 10-12 stay 0: compression=0, filter=0, interlace=0

  return Buffer.concat([
    PNG_SIG,
    chunk("IHDR", ihdrData),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function generateWithFal(
  sceneDescription: string,
  style: ImageStyle,
  pageNumber: number,
  filePath: string,
  seed?: number
): Promise<GeneratedImage> {
  const FAL_KEY = process.env.FAL_KEY;
  if (!FAL_KEY) throw new Error("FAL_KEY environment variable is not set");

  const styleTag =
    style === "line-art"
      ? "black and white coloring book line art, thick outlines, no fill, no shading, white background"
      : "cute children's picture book illustration, soft watercolour, warm colours, pastel";

  const response = await fetch("https://fal.run/fal-ai/fast-sdxl", {
    method: "POST",
    headers: {
      Authorization: `Key ${FAL_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt: `${styleTag}, ${sceneDescription}`,
      image_size: "square_hd",
      num_inference_steps: 30,
      ...(seed !== undefined ? { seed } : {}),
    }),
  });

  if (!response.ok) {
    throw new Error(`fal.ai error (page ${pageNumber}): ${response.status} ${await response.text()}`);
  }

  const data = (await response.json()) as { images: { url: string }[] };
  const imageUrl = data.images[0]?.url;
  if (!imageUrl) throw new Error(`fal.ai returned no image for page ${pageNumber}`);

  const imageResponse = await fetch(imageUrl);
  writeFileSync(filePath, Buffer.from(await imageResponse.arrayBuffer()));
  return { filePath, style };
}
