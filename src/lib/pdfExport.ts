import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

export interface PdfExportOptions {
  filename: string;
  paperElement: HTMLElement;
  answerKeyElement?: HTMLElement | null;
}

async function appendElementToPdf(
  pdf: jsPDF,
  element: HTMLElement,
  isFirstSection: boolean
) {
  // Ensure fonts (including Noto Nastaliq Urdu) are loaded before rasterizing
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: true,
    filter: (node) => {
      if (node instanceof HTMLElement) {
        return !node.classList.contains("no-print");
      }
      return true;
    },
  });

  const img = new Image();
  img.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = (err) => reject(err);
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const marginMm = 10;
  const printableWidthMm = pageWidthMm - marginMm * 2;
  const printableHeightMm = pageHeightMm - marginMm * 2;

  const imgWidthPx = img.naturalWidth;
  const imgHeightPx = img.naturalHeight;
  const pxPerMm = imgWidthPx / printableWidthMm;
  const pageSliceHeightPx = Math.floor(printableHeightMm * pxPerMm);

  let offsetY = 0;
  let pageIndex = 0;

  while (offsetY < imgHeightPx) {
    const sliceHeightPx = Math.min(pageSliceHeightPx, imgHeightPx - offsetY);

    const sliceCanvas = document.createElement("canvas");
    sliceCanvas.width = imgWidthPx;
    sliceCanvas.height = sliceHeightPx;
    const ctx = sliceCanvas.getContext("2d");
    if (!ctx) break;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
    ctx.drawImage(
      img,
      0,
      offsetY,
      imgWidthPx,
      sliceHeightPx,
      0,
      0,
      imgWidthPx,
      sliceHeightPx
    );

    const sliceData = sliceCanvas.toDataURL("image/png");
    const renderedHeightMm = sliceHeightPx / pxPerMm;

    if (!isFirstSection || pageIndex > 0) {
      pdf.addPage("a4", "portrait");
    }

    pdf.addImage(
      sliceData,
      "PNG",
      marginMm,
      marginMm,
      printableWidthMm,
      renderedHeightMm,
      undefined,
      "FAST"
    );

    offsetY += sliceHeightPx;
    pageIndex++;
  }
}

export async function downloadExamPaperPdf({
  filename,
  paperElement,
  answerKeyElement,
}: PdfExportOptions): Promise<void> {
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  await appendElementToPdf(pdf, paperElement, true);

  if (answerKeyElement) {
    await appendElementToPdf(pdf, answerKeyElement, false);
  }

  const safeName = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  pdf.save(safeName);
}

