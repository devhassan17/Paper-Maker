import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

export interface PdfExportOptions {
  filename: string;
  paperElement: HTMLElement;
  answerKeyElement?: HTMLElement | null;
  compact?: boolean;
  twoPerPage?: boolean;
}

// Exact ISO 216 A4 dimensions in millimeters
const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const PIXEL_RATIO = 2.5;

function getMargins(compact: boolean) {
  if (compact) {
    return {
      marginX: 6,
      marginTop: 6,
      marginBottom: 8,
    };
  }
  return {
    marginX: 11,
    marginTop: 11,
    marginBottom: 13,
  };
}

function isRowBlankWhite(
  data: Uint8ClampedArray,
  width: number,
  y: number
): boolean {
  const rowStart = y * width * 4;
  for (let x = 0; x < width; x += 2) {
    const idx = rowStart + x * 4;
    if (data[idx] < 245 || data[idx + 1] < 245 || data[idx + 2] < 245) {
      return false;
    }
  }
  return true;
}

function hasVisibleContent(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): boolean {
  const imgData = ctx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < imgData.length; i += 16) {
    if (imgData[i] < 242 || imgData[i + 1] < 242 || imgData[i + 2] < 242) {
      return true;
    }
  }
  return false;
}

function findCleanBreakY(
  fullCanvas: HTMLCanvasElement,
  startY: number,
  idealBreakY: number,
  safeBreakPoints: number[]
): number {
  const minAllowedY = startY + Math.floor((idealBreakY - startY) * 0.55);

  let bestElementBreak = -1;
  for (const bp of safeBreakPoints) {
    if (bp > minAllowedY && bp <= idealBreakY) {
      if (bp > bestElementBreak) bestElementBreak = bp;
    }
  }
  if (
    bestElementBreak !== -1 &&
    idealBreakY - bestElementBreak < (idealBreakY - startY) * 0.25
  ) {
    return bestElementBreak;
  }

  const ctx = fullCanvas.getContext("2d");
  if (!ctx) return idealBreakY;

  const searchBand = Math.min(260, Math.floor((idealBreakY - startY) * 0.28));
  const scanTop = Math.max(minAllowedY, idealBreakY - searchBand);
  const scanHeight = idealBreakY - scanTop;
  if (scanHeight <= 4) return idealBreakY;

  const bandData = ctx.getImageData(
    0,
    scanTop,
    fullCanvas.width,
    scanHeight
  ).data;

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

async function captureClonedElement(
  sourceElement: HTMLElement,
  targetWidthPx: number
) {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-10000px";
  host.style.top = "0";
  host.style.width = `${targetWidthPx}px`;
  host.style.background = "#ffffff";
  host.style.zIndex = "-1";
  host.style.pointerEvents = "none";

  const clone = sourceElement.cloneNode(true) as HTMLElement;
  clone.classList.remove("no-print");
  clone.style.width = `${targetWidthPx}px`;
  clone.style.maxWidth = `${targetWidthPx}px`;
  clone.style.minHeight = "auto";
  clone.style.padding = "0";
  clone.style.margin = "0";
  clone.style.boxShadow = "none";
  clone.style.border = "none";
  clone.style.borderRadius = "0";
  clone.style.background = "#ffffff";

  clone.querySelectorAll(".no-print").forEach((el) => el.remove());

  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    const cloneRect = clone.getBoundingClientRect();
    const safeBreakPointsCss: number[] = [];
    clone
      .querySelectorAll(".avoid-break, section, header, footer")
      .forEach((el) => {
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
      width: targetWidthPx,
      cacheBust: true,
    });

    const img = new Image();
    img.src = dataUrl;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
    });

    const scaleFactor = img.naturalWidth / targetWidthPx;
    const safeBreakPointsPx = safeBreakPointsCss
      .map((y) => Math.round(y * scaleFactor))
      .sort((a, b) => a - b);

    return { img, dataUrl, safeBreakPointsPx };
  } finally {
    host.remove();
  }
}

/**
 * Renders TWO identical copies of a short test paper onto ONE single A4 sheet
 * (top half + dashed cut line + bottom half) to cut printing cost in half.
 */
async function renderTwoCopiesOnOneA4(
  pdf: jsPDF,
  sourceElement: HTMLElement
): Promise<void> {
  const marginX = 6;
  const marginY = 5;
  const halfGap = 6; // space for scissor cut line in the exact center
  const slotWidthMm = A4_WIDTH_MM - marginX * 2; // 198mm
  const slotHeightMm = (A4_HEIGHT_MM - marginY * 2 - halfGap) / 2; // 140.5mm

  const targetWidthPx = Math.round((slotWidthMm / 25.4) * 96);
  const { img, dataUrl } = await captureClonedElement(
    sourceElement,
    targetWidthPx
  );

  const aspect = img.naturalHeight / img.naturalWidth;
  let drawW = slotWidthMm;
  let drawH = drawW * aspect;

  // Auto-fit into half-A4 slot if slightly taller so 2 copies always fit cleanly on 1 A4 sheet
  if (drawH > slotHeightMm) {
    drawH = slotHeightMm;
    drawW = drawH / aspect;
  }

  const drawX = (A4_WIDTH_MM - drawW) / 2;
  const topY = marginY;
  const cutY = A4_HEIGHT_MM / 2;
  const bottomY = cutY + halfGap / 2;

  // Copy 1 (Top half)
  pdf.addImage(dataUrl, "PNG", drawX, topY, drawW, drawH, undefined, "FAST");

  // Dashed Cut Line right across the middle of A4 (148.5mm)
  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.25);
  pdf.setLineDashPattern([2.5, 2], 0);
  pdf.line(5, cutY, A4_WIDTH_MM - 5, cutY);
  pdf.setLineDashPattern([], 0);

  // Copy 2 (Bottom half)
  pdf.addImage(dataUrl, "PNG", drawX, bottomY, drawW, drawH, undefined, "FAST");
}

async function renderSectionToA4Pages(
  pdf: jsPDF,
  sourceElement: HTMLElement,
  isFirstSection: boolean,
  compact: boolean
): Promise<void> {
  const { marginX, marginTop, marginBottom } = getMargins(compact);
  const printableWidthMm = A4_WIDTH_MM - marginX * 2;
  const printableHeightMm = A4_HEIGHT_MM - marginTop - marginBottom;
  const targetWidthPx = Math.round((printableWidthMm / 25.4) * 96);

  const { img, safeBreakPointsPx } = await captureClonedElement(
    sourceElement,
    targetWidthPx
  );

  const imgWidthPx = img.naturalWidth;
  const imgHeightPx = img.naturalHeight;

  const fullCanvas = document.createElement("canvas");
  fullCanvas.width = imgWidthPx;
  fullCanvas.height = imgHeightPx;
  const fullCtx = fullCanvas.getContext("2d");
  if (!fullCtx) return;
  fullCtx.fillStyle = "#ffffff";
  fullCtx.fillRect(0, 0, imgWidthPx, imgHeightPx);
  fullCtx.drawImage(img, 0, 0);

  const pxPerMm = imgWidthPx / printableWidthMm;
  const maxPageSlicePx = Math.floor(printableHeightMm * pxPerMm);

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

    if (
      pageIndex > 0 &&
      !hasVisibleContent(sliceCtx, imgWidthPx, sliceHeightPx)
    ) {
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
      marginX,
      marginTop,
      printableWidthMm,
      renderedHeightMm,
      undefined,
      "FAST"
    );

    offsetY = nextBreakY;
    pageIndex++;
  }
}

export async function downloadExamPaperPdf({
  filename,
  paperElement,
  answerKeyElement,
  compact = true,
  twoPerPage = false,
}: PdfExportOptions): Promise<void> {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [A4_WIDTH_MM, A4_HEIGHT_MM],
    compress: true,
  });

  if (twoPerPage && !answerKeyElement) {
    await renderTwoCopiesOnOneA4(pdf, paperElement);
  } else {
    await renderSectionToA4Pages(pdf, paperElement, true, compact);

    if (answerKeyElement) {
      await renderSectionToA4Pages(pdf, answerKeyElement, false, compact);
    }

    const totalPages = pdf.getNumberOfPages();
    if (totalPages > 1) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      for (let i = 1; i <= totalPages; i++) {
        pdf.setPage(i);
        pdf.text(
          `Page ${i} of ${totalPages}`,
          A4_WIDTH_MM / 2,
          A4_HEIGHT_MM - 3.5,
          { align: "center" }
        );
      }
    }
  }

  const safeName = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}
