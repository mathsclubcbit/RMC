import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { getTemplate } from './config';
import { getVerificationUrl } from './qr';

interface StyledToken {
  text: string;
  bold: boolean;
}

/**
 * Format a clean PDF filename using the participant's name.
 */
export function getPdfCertificateFileName(participantName: string): string {
  const cleaned = (participantName || 'Participant')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '');
  return `${cleaned || 'Participant'}.pdf`;
}

function formatScoreValue(rawScore: string): string {
  const value = (rawScore || '').trim();
  if (!value) return '';
  return value.endsWith('%') ? value : `${value}%`;
}

function resolveBodyText(bodyTemplate: string, data: Record<string, string>): string {
  const normalizedData: Record<string, string> = {
    ...data,
    organization: (data.organization || data.college || '').trim(),
    score: formatScoreValue(data.score || ''),
    eventName: (data.eventName || 'National Level E-Quiz').trim(),
    eventDates: (data.eventDates || '30th October 2026 to 6th November 2026').trim(),
  };

  let resolved = bodyTemplate.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    return normalizedData[key] ?? '';
  });

  // Clean up optional clauses if organization or score was left blank
  resolved = resolved
    .replace(/,\s*of\s*\*\*\*\*\s*,/g, ',')
    .replace(/,\s*with a score of\s*\*\*\*\*\s*\./g, '.');

  return resolved;
}

function parseStyledRuns(markup: string): StyledToken[] {
  const runs: StyledToken[] = [];
  const parts = markup.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      runs.push({ text: part.slice(2, -2), bold: true });
    } else {
      runs.push({ text: part, bold: false });
    }
  }
  return runs;
}

function wrapStyledRuns(
  runs: StyledToken[],
  maxWidth: number,
  fontSize: number,
  regularFont: Awaited<ReturnType<PDFDocument['embedFont']>>,
  boldFont: Awaited<ReturnType<PDFDocument['embedFont']>>
): StyledToken[][] {
  // Split runs into word-level + whitespace tokens while preserving bold flag
  const pieces: StyledToken[] = [];
  for (const run of runs) {
    const chunks = run.text.split(/(\s+)/);
    for (const chunk of chunks) {
      if (chunk) pieces.push({ text: chunk, bold: run.bold });
    }
  }

  const measure = (token: StyledToken) =>
    (token.bold ? boldFont : regularFont).widthOfTextAtSize(token.text, fontSize);

  const lines: StyledToken[][] = [];
  let currentLine: StyledToken[] = [];
  let currentWidth = 0;

  for (const piece of pieces) {
    const isSpace = /^\s+$/.test(piece.text);
    if (isSpace && currentLine.length === 0) continue;

    const pieceWidth = measure(piece);
    if (currentWidth + pieceWidth > maxWidth && currentLine.length > 0 && !isSpace) {
      // Trim trailing whitespace from finished line
      while (currentLine.length > 0 && /^\s+$/.test(currentLine[currentLine.length - 1].text)) {
        currentLine.pop();
      }
      lines.push(currentLine);
      currentLine = [piece];
      currentWidth = pieceWidth;
    } else {
      currentLine.push(piece);
      currentWidth += pieceWidth;
    }
  }

  if (currentLine.length > 0) {
    while (currentLine.length > 0 && /^\s+$/.test(currentLine[currentLine.length - 1].text)) {
      currentLine.pop();
    }
    if (currentLine.length > 0) lines.push(currentLine);
  }

  return lines;
}

/**
 * Generate a PDF certificate from a registered PDF template (e.g., 'equiz-certificate').
 */
export async function generateCertificatePdf(
  templateId: string,
  data: Record<string, string>,
  certificateId: string
): Promise<Buffer> {
  const template = getTemplate(templateId);
  if (template.outputFormat !== 'pdf' || !template.backgroundPdf) {
    throw new Error(`Template "${templateId}" is not configured as a PDF template.`);
  }

  const pdfRelPath = template.backgroundPdf.replace(/^\//, '');
  const pdfPath = path.join(process.cwd(), 'public', pdfRelPath);
  if (!fs.existsSync(pdfPath)) {
    throw new Error(`PDF template file not found: ${pdfPath}`);
  }

  const templateBytes = new Uint8Array(fs.readFileSync(pdfPath));
  const pdfDoc = await PDFDocument.load(templateBytes);
  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new Error('PDF template has no pages');
  }

  const page = pages[0];
  const { x: x0, y: y0, width, height } = page.getMediaBox();

  const regularFont = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const boldFont = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

  const layout = template.pdfLayout || {};
  const maxWidth = Math.min(layout.bodyMaxWidth ?? 660, width - 160);
  const bodyTopY = y0 + height * (layout.bodyTopRatio ?? 0.59);
  const textColor = rgb(0.1, 0.14, 0.21);

  const resolvedMarkup = resolveBodyText(template.bodyTemplate, data);
  const runs = parseStyledRuns(resolvedMarkup);

  let fontSize = layout.fontSize ?? 17.5;
  let lineHeight = layout.lineHeight ?? 25.5;
  let lines: StyledToken[][] = [];

  while (fontSize >= 13) {
    lines = wrapStyledRuns(runs, maxWidth, fontSize, regularFont, boldFont);
    if (lines.length * lineHeight <= 155) break;
    fontSize -= 0.5;
    lineHeight -= 0.7;
  }

  // Draw centered multi-line styled paragraph
  let cursorY = bodyTopY - fontSize;
  for (const line of lines) {
    const lineWidth = line.reduce(
      (sum, tok) => sum + (tok.bold ? boldFont : regularFont).widthOfTextAtSize(tok.text, fontSize),
      0
    );
    let cursorX = x0 + (width - lineWidth) / 2;

    for (const tok of line) {
      const font = tok.bold ? boldFont : regularFont;
      page.drawText(tok.text, {
        x: cursorX,
        y: cursorY,
        size: fontSize,
        font,
        color: textColor,
      });
      cursorX += font.widthOfTextAtSize(tok.text, fontSize);
    }
    cursorY -= lineHeight;
  }

  // Generate high-ECC QR code pointing to /verify/<certificateId>
  const verifyUrl = getVerificationUrl(certificateId);
  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    errorCorrectionLevel: 'H',
    width: 320,
    margin: 1,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
  const qrImage = await pdfDoc.embedPng(new Uint8Array(qrBuffer));

  const qrSize = layout.qrSize ?? 76;
  const qrX = x0 + (layout.qrOffsetX ?? 86.5);
  const qrY = y0 + (layout.qrOffsetY ?? 111.0);

  page.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  // Optional RMC logo in quiet center of high-ECC QR
  const logoPath = path.join(process.cwd(), 'public', 'full logo.png');
  if (fs.existsSync(logoPath)) {
    const logoBytes = new Uint8Array(fs.readFileSync(logoPath));
    const logoImage = await pdfDoc.embedPng(logoBytes);
    const logoSize = 11.5;
    const backing = logoSize + 5;
    const logoX = qrX + (qrSize - backing) / 2;
    const logoY = qrY + (qrSize - backing) / 2;

    page.drawRectangle({
      x: logoX,
      y: logoY,
      width: backing,
      height: backing,
      color: rgb(1, 1, 1),
    });
    page.drawImage(logoImage, {
      x: logoX + 2.5,
      y: logoY + 2.5,
      width: logoSize,
      height: logoSize,
    });
  }

  const outBytes = await pdfDoc.save();
  return Buffer.from(outBytes);
}
