import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

export interface PdfExportOptions {
  filename: string;
  paperElement: HTMLElement;
  answerKeyElement?: HTMLElement | null;
}

// Exact ISO 216 A4 dimensions in millimeters
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_X_MM = 11;
const MARGIN_TOP_MM = 11;
const MARGIN_BOTTOM_MM = 13;
const PRINTABLE_WIDTH_MM = A4_WIDTH_MM - MARGIN_X_MM * 2; // 188mm
const PRINTABLE_HEIGHT_MM = A4_HEIGHT_MM - MARGIN_TOP_MM - MARGIN_BOTTOM_MM; // 273mm

// 188mm at 96 CSS DPI ≈ 711px — guarantees identical A4 typography on mobile & desktop
const TARGET_CONTENT_WIDTH_PX = Math.round((PRINTABLE_WIDTH_MM / 25.4) * 96);
const PIXEL_RATIO = 2.5;

/**
 * Check if a horizontal scanline (row y) in a canvas is essentially blank white.
 */
function isRowBlankWhite(
  data: Uint8ClampedArray,
  width: number,
  y: number
): boolean {
  const rowStart = y * width * 4;
  // Sample every 2nd pixel for speed
  for (let x = 0; x < width; x += 2) {
    const idx = rowStart + x * 4;
    if (data[idx] < 245 || data[idx + 1] < 245 || data[idx + 2] < 245) {
      return false;
    }
  }
  return true;
}

/**
 * Check if an entire slice canvas has meaningful non-white content.
 */
function hasVisibleContent(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const imgData = ctx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < imgData.length; i += 16) {
    if (imgData[i] < 242 || imgData[i + 1] < 242 || imgData[i + 2] < 242) {
      return true;
    }
  }
  return false;
}

/**
 * Find the best clean page-break Y coordinate near `targetBreakY` so we never
 * slice through the middle of a question or Urdu Nastaliq line.
 */
function findCleanBreakY(
  fullCanvas: HTMLCanvasElement,
  startY: number,
  idealBreakY: number,
  safeBreakPoints: number[]
): number {
  const minAllowedY = startY + Math.floor((idealBreakY - startY) * 0.55);

  // 1. Prefer an exact `.avoid-break` element boundary near the bottom of the page
  let bestElementBreak = -1;
  for (const bp of safeBreakPoints) {
    if (bp > minAllowedY && bp <= idealBreakY) {
      if (bp > bestElementBreak) bestElementBreak = bp;
    }
  }
  if (bestElementBreak !== -1 && idealBreakY - bestElementBreak < (idealBreakY - startY) * 0.25) {
    return bestElementBreak;
  }

  // 2. Otherwise scan upward on the rasterized canvas for a clean white horizontal gap
  const ctx = fullCanvas.getContext("2d");
  if (!ctx) return idealBreakY;

  const searchBand = Math.min(260, Math.floor((idealBreakY - startY) * 0.28));
  const scanTop = Math.max(minAllowedY, idealBreakY - searchBand);
  const scanHeight = idealBreakY - scanTop;
  if (scanHeight <= 4) return idealBreakY;

  const bandData = ctx.getImageData(0, scanTop, fullCanvas.width, scanHeight).data;

  // Look for a contiguous band of at least 4 blank white rows
  let consecutiveBlank = 0;
  for (let row = scanHeight - 1; row >= 0; row--) {
    if (isRowBlankWhite(bandData, fullCanvas.width, row)) {
      consecutiveBlank++;
      if (consecutiveBlank >= 4) {
        return scanTop + row + 2;
      }
    } else {
      consecutiveBlank = 0;
    }
  }

  return bestElementBreak !== -1 ? bestElementBreak : idealBreakY;
}

async function renderSectionToA4Pages(
  pdf: jsPDF,
  sourceElement: HTMLElement,
  isFirstSection: boolean
): Promise < void> {
    if(typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

        // Mount an off-screen clone locked to exact A4 printable width (188mm)
        const host = document.createElement("div");
        host.style.position = "fixed";
        host.style.left = "-10000px";
        host.style.top = "0";
        host.style.width = `${TARGET_CONTENT_WIDTH_PX}px`;
        host.style.background = "#ffffff";
        host.style.zIndex = "-1";
        host.style.pointerEvents = "none";

        const clone = sourceElement.cloneNode(true) as HTMLElement;
        clone.classList.remove("no-print");
        clone.style.width = `${TARGET_CONTENT_WIDTH_PX}px`;
        clone.style.maxWidth = `${TARGET_CONTENT_WIDTH_PX}px`;
        clone.style.minHeight = "auto";
        clone.style.padding = "0";
        clone.style.margin = "0";
        clone.style.boxShadow = "none";
        clone.style.border = "none";
        clone.style.borderRadius = "0";
        clone.style.background = "#ffffff";

        // Remove any `.no-print` UI buttons from the clone before measuring & rendering
        clone.querySelectorAll(".no-print").forEach((el) => el.remove());

        host.appendChild(clone);
        document.body.appendChild(host);

        try {
          // Allow browser layout to settle
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          );

          const cloneRect = clone.getBoundingClientRect();
          const safeBreakPointsCss: number[] = [];
          clone.querySelectorAll(".avoid-break, section, header, footer").forEach((el) => {
            const r = el.getBoundingClientRect();
            const bottomOffset = r.bottom - cloneRect.top;
            if (bottomOffset > 20) {
              safeBreakPointsCss.push(bottomOffset);
            }
});

const dataUrl = await toPng(clone, {
  quality: 1,
  pixelRatio: PIXEL_RATIO,
  backgroundColor: "#ffffff",
  width: TARGET_CONTENT_WIDTH_PX,
  cacheBust: true,
});

const img = new Image();
img.src = dataUrl;
await new Promise<void>((resolve, reject) => {
  img.onload = () => resolve();
  img.onerror = (err) => reject(err);
});

const imgWidthPx = img.naturalWidth;
const imgHeightPx = img.naturalHeight;
const scaleFactor = imgWidthPx / TARGET_CONTENT_WIDTH_PX;
const safeBreakPointsPx = safeBreakPointsCss
  .map((y) => Math.round(y * scaleFactor))
  .sort((a, b) => a - b);

// Draw full image onto a working canvas for fast, clean slicing
const fullCanvas = document.createElement("canvas");
fullCanvas.width = imgWidthPx;
fullCanvas.height = imgHeightPx;
const fullCtx = fullCanvas.getContext("2d");
if (!fullCtx) return;
fullCtx.fillStyle = "#ffffff";
fullCtx.fillRect(0, 0, imgWidthPx, imgHeightPx);
fullCtx.drawImage(img, 0, 0);

  const pxPerMm = imgWidthPx / PRINTABLE_WIDTH_MM;
  const maxPageSlicePx = Math.floor(PRINTABLE_HEIGHT_MM * pxPerMm);

  let offsetY = 0;
  let pageIndex = 0;

  while (offsetY < imgHeightPx - 4) {
    const remainingPx = imgHeightPx - offsetY;
    let nextBreakY: number;

    if (remainingPx <= maxPageSlicePx) {
      nextBreakY = imgHeightPx;
    } else {
      nextBreakY = findCleanBreakY(
        fullCanvas,
        offsetY,
        offsetY + maxPageSlicePx,
        safeBreakPointsPx
      );
      if (nextBreakY <= offsetY + 20) {
        nextBreakY = offsetY + maxPageSlicePx;
      }
    }

    const sliceHeightPx = nextBreakY - offsetY;
    const sliceCanvas = document.createElement("canvas");
    sliceCanvas.width = imgWidthPx;
    sliceCanvas.height = sliceHeightPx;
    const sliceCtx = sliceCanvas.getContext("2d");
    if (!sliceCtx) break;

    sliceCtx.fillStyle = "#ffffff";
    sliceCtx.fillRect(0, 0, imgWidthPx, sliceHeightPx);
    sliceCtx.drawImage(
      fullCanvas,
      0,
      offsetY,
      imgWidthPx,
      sliceHeightPx,
      0,
      0,
      imgWidthPx,
      sliceHeightPx
    );

    // Skip accidental blank trailing slices
    if (pageIndex > 0 && !hasVisibleContent(sliceCtx, imgWidthPx, sliceHeightPx)) {
      offsetY = nextBreakY;
      continue;
    }

    if (!isFirstSection || pageIndex > 0) {
      pdf.addPage([A4_WIDTH_MM, A4_HEIGHT_MM], "portrait");
    }

    const sliceData = sliceCanvas.toDataURL("image/png");
    const renderedHeightMm = sliceHeightPx / pxPerMm;

    pdf.addImage(
      sliceData,
      "PNG",
      MARGIN_X_MM,
      MARGIN_TOP_MM,
      PRINTABLE_WIDTH_MM,
      renderedHeightMm,
      undefined,
      "FAST"
    );

    offsetY = nextBreakY;
    pageIndex++;
  }
} finally {
  host.remove();
}
}

export async function downloadExamPaperPdf({
  filename,
  paperElement,
  answerKeyElement,
}: PdfExportOptions): Promise<void> {
  // Explicitly enforce ISO A4 (210mm × 297mm) portrait format
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [A4_WIDTH_MM, A4_HEIGHT_MM],
    compress: true,
  });

  await renderSectionToA4Pages(pdf, paperElement, true);

  if (answerKeyElement) {
    await renderSectionToA4Pages(pdf, answerKeyElement, false);
  }

  // Add subtle A4 page numbers if document has multiple pages
  const totalPages = pdf.getNumberOfPages();
  if (totalPages > 1) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(100, 116, 139);
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      pdf.text(
        `Page ${i} of ${totalPages}`,
        A4_WIDTH_MM / 2,
        A4_HEIGHT_MM - 5.5,
        { align: "center" }
      );
    }
  }

  const safeName = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}
