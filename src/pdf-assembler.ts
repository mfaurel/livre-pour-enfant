import PDFDocument from "pdfkit";
import { createWriteStream, existsSync } from "fs";
import { join } from "path";
import type { Story } from "./story-generator.js";

// KDP 8.5x8.5 in square trim, 300 dpi
// PDFKit uses points (72 per inch)
const INCH = 72;
const TRIM = 8.5 * INCH;             // 612 pt
const BLEED = 0.125 * INCH;          // 9 pt
const MARGIN = 0.5 * INCH;           // 36 pt
const PAGE_WITH_BLEED = TRIM + BLEED * 2; // 630 pt

const BACK_COVER_LABEL: Record<string, string> = {
  fr: "À propos de ce livre",
  en: "About this book",
};

const BY_LABEL: Record<string, string> = {
  fr: "par",
  en: "by",
};

export interface PdfAssemblerOptions {
  outputDir: string;
  authorName: string;
  locale?: string;
}

export interface AssembledPdfs {
  storyBookPath: string;
  colouringBookPath: string;
}

export async function assemblePdfs(
  story: Story,
  imageDir: string,
  options: PdfAssemblerOptions
): Promise<AssembledPdfs> {
  const locale = options.locale ?? "fr";
  const suffix = `-${locale}`;
  const storyBookPath = join(options.outputDir, `story-book${suffix}.pdf`);
  const colouringBookPath = join(options.outputDir, `colouring-book${suffix}.pdf`);

  await Promise.all([
    buildPdf(story, imageDir, storyBookPath, "colour", options.authorName, locale),
    buildPdf(story, imageDir, colouringBookPath, "line-art", options.authorName, locale),
  ]);

  return { storyBookPath, colouringBookPath };
}

function buildPdf(
  story: Story,
  imageDir: string,
  outputPath: string,
  style: "colour" | "line-art",
  authorName: string,
  locale: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [PAGE_WITH_BLEED, PAGE_WITH_BLEED],
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      autoFirstPage: false,
      info: {
        Title: story.title,
        Author: authorName,
        Subject: style === "colour" ? "Children's story book" : "Children's colouring book",
        Language: locale,
      },
    });

    const stream = createWriteStream(outputPath);
    doc.pipe(stream);
    stream.on("error", reject);
    stream.on("finish", resolve);

    addCoverPage(doc, story.title, authorName, imageDir, style, locale);

    for (const page of story.pages) {
      addStoryPage(doc, page.text, page.pageNumber, imageDir, style);
    }

    addBackCoverPage(doc, story.blurb, authorName, style, locale);

    doc.end();
  });
}

function addCoverPage(
  doc: InstanceType<typeof PDFDocument>,
  title: string,
  authorName: string,
  imageDir: string,
  style: "colour" | "line-art",
  locale: string
): void {
  doc.addPage();

  addPageBackground(doc, join(imageDir, `page-000-${style}.png`), style);

  const bandY = PAGE_WITH_BLEED * 0.65;
  doc.rect(BLEED, bandY, TRIM, PAGE_WITH_BLEED * 0.22)
    .fill(style === "colour" ? "#ffffffcc" : "#ffffff");

  doc.fillColor(style === "colour" ? "#2c1a0e" : "#000000")
    .font("Helvetica-Bold")
    .fontSize(48)
    .text(title, BLEED + MARGIN, bandY + 18, {
      width: TRIM - MARGIN * 2,
      align: "center",
    });

  const byLabel = BY_LABEL[locale] ?? BY_LABEL["en"];
  doc.fontSize(24)
    .text(`${byLabel} ${authorName}`, BLEED + MARGIN, bandY + 90, {
      width: TRIM - MARGIN * 2,
      align: "center",
    });
}

function addStoryPage(
  doc: InstanceType<typeof PDFDocument>,
  text: string,
  pageNumber: number,
  imageDir: string,
  style: "colour" | "line-art"
): void {
  doc.addPage();

  const paddedNum = String(pageNumber).padStart(3, "0");
  addPageBackground(doc, join(imageDir, `page-${paddedNum}-${style}.png`), style);

  const textBandH = INCH * 1.8;
  const textBandY = PAGE_WITH_BLEED - BLEED - textBandH;

  doc.rect(BLEED, textBandY, TRIM, textBandH)
    .fill(style === "colour" ? "#ffffffdd" : "#ffffff");

  doc.fillColor(style === "colour" ? "#1a1a1a" : "#000000")
    .font("Helvetica")
    .fontSize(30)
    .text(text, BLEED + MARGIN, textBandY + 20, {
      width: TRIM - MARGIN * 2,
      align: "center",
      lineGap: 6,
    });
}

function addBackCoverPage(
  doc: InstanceType<typeof PDFDocument>,
  blurb: string,
  authorName: string,
  style: "colour" | "line-art",
  locale: string
): void {
  doc.addPage();

  doc.rect(0, 0, PAGE_WITH_BLEED, PAGE_WITH_BLEED)
    .fill(style === "colour" ? "#fdf6e3" : "#ffffff");

  const heading = BACK_COVER_LABEL[locale] ?? BACK_COVER_LABEL["en"];

  doc.fillColor(style === "colour" ? "#2c1a0e" : "#000000")
    .font("Helvetica-Bold")
    .fontSize(28)
    .text(heading, BLEED + MARGIN, BLEED + MARGIN * 2, {
      width: TRIM - MARGIN * 2,
      align: "center",
    });

  doc.font("Helvetica")
    .fontSize(22)
    .text(blurb, BLEED + MARGIN, BLEED + MARGIN * 3 + 40, {
      width: TRIM - MARGIN * 2,
      align: "center",
      lineGap: 8,
    });

  doc.fontSize(18)
    .text(`© ${new Date().getFullYear()} ${authorName}`, BLEED + MARGIN, PAGE_WITH_BLEED - BLEED - 60, {
      width: TRIM - MARGIN * 2,
      align: "center",
    });
}

function addPageBackground(
  doc: InstanceType<typeof PDFDocument>,
  imagePath: string,
  style: "colour" | "line-art"
): void {
  if (existsSync(imagePath)) {
    try {
      doc.image(imagePath, 0, 0, { width: PAGE_WITH_BLEED, height: PAGE_WITH_BLEED });
      return;
    } catch {
      // corrupt or unsupported image — fall through to background fill
    }
  }
  doc.rect(0, 0, PAGE_WITH_BLEED, PAGE_WITH_BLEED)
    .fill(style === "colour" ? "#fdf6e3" : "#ffffff");
}
