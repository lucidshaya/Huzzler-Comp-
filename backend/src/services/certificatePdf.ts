import { readFileSync } from "node:fs";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";

/**
 * Draws the Huzzler certificate (A4 landscape): a column of five puzzle pieces on the left, one per
 * team project with the capstone on top in orange, then the logo, the learner's name, their track,
 * the average score, the issue date and a QR code that opens the public verify page.
 */
export type CertificateData = {
  name: string;
  roleName: string;
  code: string;
  /** Average of the five project scores, 0–100. */
  average: number;
  issuedAt: Date;
  /** Full public verify link, e.g. https://huzzler.tech/verify/HZ-7K3Q-2M9D */
  verifyUrl: string;
};

const FONT_DIR = new URL("../content/fonts/", import.meta.url);
const font = (file: string) => readFileSync(new URL(file, FONT_DIR));

const BLUE = "#22B8F0";
const ORANGE = "#F7A81B";
const LOGO_BLUE = "#00BFFF";
const NAME_BLUE = "#0A72B3";
const INK = "#0F172A";
const MUTED = "#5B6470";
const RULE = "#E5E7EB";

/** Only the first and last pieces carry a label, so the column stays calm. */
const PIECE_LABELS: Record<number, string> = { 1: "Warm-up feature", 5: "Full product" };

// The logo from frontend/public/huzzler-logo.svg (viewBox 384 × 88).
const LOGO_PATHS: Array<[string, string]> = [
  ["M128.955 54.7381V25.2835H147.773V77.6472H129.909V67.6926H129.364C128.227 71.0335 126.239 73.6472 123.398 75.5335C120.557 77.3972 117.182 78.329 113.273 78.329C109.614 78.329 106.409 77.4881 103.659 75.8063C100.932 74.1244 98.8068 71.8063 97.2841 68.8517C95.7841 65.8972 99.5 60.8404 95 58.6926C90.5 56.5449 95 25.2835 95 25.2835H113.818V54.7381C113.841 57.329 114.5 59.3631 115.795 60.8404C117.114 62.3176 118.955 63.0563 121.318 63.0563C122.886 63.0563 124.239 62.7267 125.375 62.0676C126.534 61.3858 127.42 60.4313 128.034 59.204C128.67 57.954 128.977 56.4654 128.955 54.7381Z", LOGO_BLUE],
  ["M157.889 77.6472V67.2835L180.798 39.8745V39.6017H158.707V25.2835H203.026V36.7381L182.162 63.0563V63.329H203.844V77.6472H157.889Z", LOGO_BLUE],
  ["M208.14 77.6472L207.129 67.333L227.253 37.8189L227.227 37.5474L205.241 39.7035L203.844 25.4537L247.95 21.1282L249.068 32.5281L230.873 60.7569L230.9 61.0283L252.478 58.9122L253.875 73.162L208.14 77.6472Z", LOGO_BLUE],
  ["M283.793 9.08988L276.039 78.4762L257.338 76.3863L265.091 7L283.793 9.08988Z", LOGO_BLUE],
  ["M314.653 78.6017C309.063 78.6017 304.244 77.5335 300.199 75.3972C296.176 73.2381 293.074 70.1472 290.892 66.1245C288.733 62.079 287.653 57.2381 287.653 51.6017C287.653 46.1926 288.744 41.4654 290.926 37.4199C293.108 33.3745 296.188 30.2267 300.165 27.9767C304.142 25.7267 308.835 24.6017 314.244 24.6017C318.199 24.6017 321.778 25.2154 324.983 26.4426C328.188 27.6699 330.926 29.454 333.199 31.7949C335.472 34.1131 337.222 36.9313 338.449 40.2495C339.676 43.5676 340.29 47.3063 340.29 51.4654V55.829H293.517V45.4654H322.972C322.949 43.9654 322.563 42.6472 321.813 41.5108C321.085 40.3517 320.097 39.454 318.847 38.8176C317.619 38.1585 316.222 37.829 314.653 37.829C313.131 37.829 311.733 38.1585 310.46 38.8176C309.188 39.454 308.165 40.3404 307.392 41.4767C306.642 42.6131 306.244 43.9426 306.199 45.4654V56.6472C306.199 58.329 306.551 59.829 307.256 61.1472C307.96 62.4654 308.972 63.4995 310.29 64.2495C311.608 64.9995 313.199 65.3745 315.063 65.3745C316.358 65.3745 317.54 65.1926 318.608 64.829C319.699 64.4654 320.631 63.9426 321.403 63.2608C322.176 62.5563 322.744 61.7154 323.108 60.7381H340.29C339.699 64.3745 338.301 67.5335 336.097 70.2154C333.892 72.8744 330.972 74.9426 327.335 76.4199C323.722 77.8745 319.494 78.6017 314.653 78.6017Z", LOGO_BLUE],
  ["M347.969 77.6472V25.2835H366.242V35.2381H366.787C367.742 31.5563 369.253 28.8631 371.321 27.1585C373.412 25.454 375.855 24.6017 378.651 24.6017C379.469 24.6017 380.276 24.6699 381.071 24.8063C381.889 24.9199 382.673 25.0904 383.423 25.3176V41.3745C382.492 41.0563 381.344 40.8176 379.98 40.6585C378.616 40.4994 377.446 40.4199 376.469 40.4199C374.628 40.4199 372.969 40.8404 371.492 41.6813C370.037 42.4994 368.889 43.6585 368.048 45.1585C367.207 46.6358 366.787 48.3745 366.787 50.3745V77.6472H347.969Z", LOGO_BLUE],
  ["M0 23C0 10.2975 10.2975 0 23 0C41.7307 5.24201 52.0051 4.9214 70 0C82.7025 0 93 10.2975 93 23C90.3431 40.2497 90.598 49.3691 93 65C93 77.7025 82.7025 88 70 88C52.0056 83.8841 41.729 83.6021 23 88C10.2975 88 0 77.7025 0 65C1.71153 50.8483 2.0134 42.0503 0 23Z", LOGO_BLUE],
  ["M18 78.8182C16.3431 78.8182 15 77.475 15 75.8182V12C15 10.3432 16.3431 9 18 9H30.9545C32.6114 9 33.9545 10.3431 33.9545 12V36.2727H59.0455V12C59.0455 10.3431 60.3886 9 62.0455 9H75C76.6569 9 78 10.3431 78 12V75.8182C78 77.475 76.6569 78.8182 75 78.8182H62.0455C60.3886 78.8182 59.0455 77.475 59.0455 75.8182V51.5455H33.9545V75.8182C33.9545 77.475 32.6114 78.8182 30.9545 78.8182H18Z", "#FFFFFF"],
  ["M93.0005 65.0004L92.5 61L82.2616 62.8411L79.7911 66.4469L83.8117 68.4374L93.0005 65.0004Z", "#FFFFFF"],
];

// Page geometry, in points (A4 landscape is 841.89 × 595.28).
const COL = 150; // width of the puzzle column
const LEFT = 228; // left edge of the text
const RIGHT = 800; // right edge of the text
const KNOB_R = 17.6; // radius of a puzzle knob
const NECK = 13; // half the width of a knob's neck
const KNOB_OFFSET = 23.4; // knob centre's distance from the edge it sticks out of
const NECK_JOIN = Math.sqrt(KNOB_R ** 2 - NECK ** 2); // where the neck meets the circle

export async function renderCertificatePdf(d: CertificateData): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 0,
    info: { Title: `Huzzler certificate ${d.code}`, Author: "Huzzler", Subject: `Certificate of experience: ${d.name}` },
  });
  const chunks: Buffer[] = [];
  doc.on("data", (c) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));

  doc.registerFont("body", font("Inter-Regular.ttf"));
  doc.registerFont("medium", font("Inter-Medium.ttf"));
  doc.registerFont("semibold", font("Inter-SemiBold.ttf"));
  doc.registerFont("display", font("InterDisplay-Bold.ttf"));

  drawPuzzle(doc);
  drawLogo(doc, LEFT, 43, 148);

  doc.font("body").fontSize(10).fillColor(MUTED).text(`ID ${d.code}`, LEFT, 54, { width: RIGHT - LEFT, align: "right", lineBreak: false });

  doc.font("display").fontSize(33.5).fillColor(INK).text("Certificate of experience", LEFT, 152, { characterSpacing: -0.6, lineBreak: false });

  doc.font("body").fontSize(13).fillColor(MUTED).text("This certifies that", LEFT, 217, { lineBreak: false });

  // The name shrinks to fit one line if it is long.
  const name = d.name.normalize("NFC");
  let nameSize = 46;
  doc.font("display");
  while (nameSize > 16 && nameWidth(doc.fontSize(nameSize), name) > RIGHT - LEFT) nameSize -= 1;
  doc.fillColor(NAME_BLUE);
  drawName(doc, name, LEFT, 237 + (46 - nameSize) * 0.6, nameSize);

  doc.fontSize(13).fillColor(INK);
  const body = { width: 376, lineGap: 5.3 };
  doc.font("body").text("completed Huzzler’s ", LEFT, 310, { ...body, continued: true });
  doc.font("semibold").text(d.roleName, { ...body, continued: true });
  doc.font("body").text(" track: onboarding assessments and five team projects, including a full software product built and shipped with a real team.", body);

  doc.moveTo(LEFT, 451).lineTo(RIGHT, 451).lineWidth(0.75).strokeColor(RULE).stroke();

  stat(doc, LEFT, "Average project score", `${d.average.toFixed(1)}%`);
  stat(doc, 368, "Issued", d.issuedAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }));

  // Verify block: label and link right-aligned against the QR code.
  const qrSize = 87;
  const qrX = RIGHT - qrSize;
  const textRight = qrX - 12;
  const blockW = 220;
  const shown = d.verifyUrl.replace(/^https?:\/\//, "");
  const slash = shown.lastIndexOf("/");
  doc.font("semibold").fontSize(10).fillColor(INK).text("Verify this certificate", textRight - blockW, 513, { width: blockW, align: "right", lineBreak: false });
  doc.font("body").fontSize(10).fillColor(NAME_BLUE);
  for (const [i, line] of [shown.slice(0, slash + 1), shown.slice(slash + 1)].entries()) {
    const y = 528 + i * 15;
    doc.text(line, textRight - blockW, y, { width: blockW, align: "right", underline: true, lineBreak: false });
    const w = doc.widthOfString(line);
    doc.link(textRight - w, y, w, 14, d.verifyUrl);
  }
  drawQr(doc, d.verifyUrl, qrX, 469, qrSize);

  doc.end();
  return done;
}

const NAME_SPACING = -1;
/** Accents Unicode can't join to a letter (Yoruba tone marks on ọ, ẹ, ṣ, ń…), drawn as spacing forms. */
const TONE_MARKS: Record<string, string> = { "\u0300": "\u02CB", "\u0301": "\u02CA", "\u0304": "\u02C9", "\u0303": "\u02DC" };
const clusters = (name: string) => name.match(/\P{M}\p{M}*/gu) ?? [];
const hasMarks = (name: string) => /\p{M}/u.test(name);

function nameWidth(doc: PDFKit.PDFDocument, name: string) {
  if (!hasMarks(name)) return doc.widthOfString(name, { characterSpacing: NAME_SPACING });
  return clusters(name).reduce((w, c) => w + doc.widthOfString(c.replace(/\p{M}/gu, ""), { characterSpacing: NAME_SPACING }), 0);
}

/**
 * PDFKit can't position combining accents, so a name that still has them after NFC is drawn letter by
 * letter, with each tone mark centred over its letter (raised for capitals). Other names draw normally.
 */
function drawName(doc: PDFKit.PDFDocument, name: string, x: number, y: number, size: number) {
  if (!hasMarks(name)) {
    doc.text(name, x, y, { characterSpacing: NAME_SPACING, lineBreak: false });
    return;
  }
  let cx = x;
  for (const cluster of clusters(name)) {
    const base = cluster.replace(/\p{M}/gu, "");
    const w = doc.widthOfString(base, { characterSpacing: NAME_SPACING });
    doc.text(base, cx, y, { characterSpacing: NAME_SPACING, lineBreak: false });
    const capital = base !== base.toLowerCase();
    const marks = [...cluster.slice(base.length ? cluster.indexOf(base) + base.length : 0)].filter((m) => /\p{M}/u.test(m));
    for (const m of marks) {
      const glyph = TONE_MARKS[m];
      if (!glyph) continue;
      const mw = doc.widthOfString(glyph);
      doc.text(glyph, cx + (w - mw) / 2, y - (capital ? size * 0.19 : size * 0.02), { lineBreak: false });
    }
    cx += w;
  }
}

function stat(doc: PDFKit.PDFDocument, x: number, label: string, value: string) {
  doc.font("body").fontSize(10).fillColor(MUTED).text(label, x, 514, { lineBreak: false });
  doc.font("display").fontSize(24).fillColor(INK).text(value, x, 528, { characterSpacing: -0.2, lineBreak: false });
}

function drawLogo(doc: PDFKit.PDFDocument, x: number, y: number, width: number) {
  doc.save().translate(x, y).scale(width / 384);
  for (const [d, color] of LOGO_PATHS) doc.path(d).fill(color);
  doc.rect(93.0752, 60.5068, 2.69441, 4).fill(LOGO_BLUE);
  doc.restore();
}

/** Five stacked pieces, level 1 at the bottom. Knobs alternate out to the right, sockets in. */
function drawPuzzle(doc: PDFKit.PDFDocument) {
  const h = doc.page.height / 5;
  const top = (level: number) => (5 - level) * h;
  const color = (level: number) => (level === 5 ? ORANGE : BLUE);

  for (let level = 1; level <= 5; level++) doc.rect(0, top(level), COL, h).fill(color(level));

  for (let level = 1; level <= 5; level++) {
    const mid = top(level) + h / 2;
    if (level % 2 === 1) {
      // A knob sticking out into the page.
      const cx = COL + KNOB_OFFSET;
      doc.path(`M${COL - 1} ${mid - NECK} L${cx - NECK_JOIN} ${mid - NECK} A${KNOB_R} ${KNOB_R} 0 1 1 ${cx - NECK_JOIN} ${mid + NECK} L${COL - 1} ${mid + NECK} Z`).fill(color(level));
    } else {
      // A socket cut into the piece.
      const cx = COL - KNOB_OFFSET;
      doc.path(`M${COL + 1} ${mid - NECK} L${cx + NECK_JOIN} ${mid - NECK} A${KNOB_R} ${KNOB_R} 0 1 0 ${cx + NECK_JOIN} ${mid + NECK} L${COL + 1} ${mid + NECK} Z`).fill("#FFFFFF");
    }
  }

  // Each piece pushes a knob up into the one above it, outlined in white.
  for (let level = 1; level <= 4; level++) {
    const y = top(level);
    const cx = 75;
    const knob = `L${cx - NECK} ${y} L${cx - NECK} ${y - KNOB_OFFSET + NECK_JOIN} A${KNOB_R} ${KNOB_R} 0 1 1 ${cx + NECK} ${y - KNOB_OFFSET + NECK_JOIN} L${cx + NECK} ${y}`;
    doc.path(`M${cx - NECK} ${y + 1} ${knob.slice(knob.indexOf("L", 1))} L${cx + NECK} ${y + 1} Z`).fill(color(level));
    doc.path(`M0 ${y} ${knob} L${COL} ${y}`).lineWidth(3).lineJoin("round").strokeColor("#FFFFFF").stroke();
  }

  for (let level = 1; level <= 5; level++) {
    const y = top(level);
    doc.font("display").fontSize(22).fillColor(INK).text(String(level), 30, y + 27, { lineBreak: false });
    const label = PIECE_LABELS[level];
    if (label) doc.font("semibold").fontSize(11).fillColor(INK).text(label, 30, y + 55, { lineBreak: false });
  }
}

function drawQr(doc: PDFKit.PDFDocument, text: string, x: number, y: number, size: number) {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const cell = size / n;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) doc.rect(x + c * cell, y + r * cell, cell + 0.05, cell + 0.05);
  doc.fill(INK);
}
