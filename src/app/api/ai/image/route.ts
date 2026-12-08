import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { createGeminiClient } from "@/lib/gemini";
import { getAuthenticatedContext } from "@/lib/session";

export const maxDuration = 60;

const IMAGE_MODELS = [
  "gemini-3.1-flash-lite-image",
  "gemini-3.1-flash-image-preview",
  "gemini-2.5-flash-image",
];

const SVG_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-flash-latest",
];

function getDimensionsForRatio(ratio: string): { w: number; h: number } {
  if (ratio === "16:9") return { w: 768, h: 432 };
  if (ratio === "9:16") return { w: 432, h: 768 };
  if (ratio === "4:3") return { w: 640, h: 480 };
  return { w: 512, h: 512 };
}

function extractAndSanitizeSvg(raw: string, w: number, h: number): string | null {
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "")
    .replace(/javascript:/gi, "");
  if (!/xmlns=/.test(svg)) {
    svg = svg.replace(
      /<svg/i,
      `<svg xmlns="http://www.w3.org/2000/svg"`
    );
  }
  if (!/viewBox=/i.test(svg)) {
    svg = svg.replace(/<svg/i, `<svg viewBox="0 0 ${w} ${h}"`);
  }
  return svg;
}

export async function POST(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json(
      { error: "Please sign in to use AI Image & Sticker services." },
      { status: 401 }
    );
  }

  if (ctx.publicUser.effectiveStatus === "suspended") {
    return NextResponse.json(
      { error: "Your account is suspended." },
      { status: 403 }
    );
  }

  const isAdmin = ctx.user.role === "admin";
  const services = ctx.settings.enabledServices;

  try {
    const body = (await req.json()) as {
      mode?: "image" | "sticker" | "gif_frames";
      prompt?: string;
      style?: string;
      aspectRatio?: string;
    };

    const mode =
      body.mode === "sticker" || body.mode === "gif_frames"
        ? body.mode
        : "image";
    const prompt = (body.prompt || "").trim();

    if (!isAdmin) {
      if (!services.aiHubEnabled) {
        return NextResponse.json(
          { error: "AI Services Hub is currently hidden by Main Admin." },
          { status: 403 }
        );
      }
      if (mode === "image" && !services.aiImageGenerator) {
        return NextResponse.json(
          { error: "AI Image Generator is currently hidden by Main Admin." },
          { status: 403 }
        );
      }
      if (
        (mode === "sticker" || mode === "gif_frames") &&
        !services.aiStickerGifMaker
      ) {
        return NextResponse.json(
          { error: "Sticker & GIF Maker is currently hidden by Main Admin." },
          { status: 403 }
        );
      }
    }

    if (!prompt || prompt.length < 2) {
      return NextResponse.json(
        { error: "Please enter a prompt describing what you want to create." },
        { status: 400 }
      );
    }

    const style = (body.style || "").trim();
    const ratio = (body.aspectRatio || "1:1").trim();

    let finalPrompt = prompt;
    if (mode === "image") {
      finalPrompt = `Create a high-quality, visually stunning ${
        style ? `${style} style ` : ""
      }image: ${prompt}. Composition aspect ratio: ${ratio}. Clean, crisp detail, no unwanted watermarks.`;
    } else if (mode === "sticker") {
      finalPrompt = `Create a vibrant, expressive WhatsApp-ready die-cut sticker illustration of: ${prompt}. Style: ${
        style || "cute glossy 3D cartoon sticker"
      }. Design rules: single centered subject with a thick clean white die-cut sticker outline, placed on a PURE SOLID WHITE (#FFFFFF) background with ZERO background scenery, ZERO drop shadow on the background, and ZERO extra clutter. Crisp, bold, expressive colors.`;
    } else {
      finalPrompt = `Create a clean 2x2 square sprite-sheet grid containing 4 sequential animation frames of: ${prompt}. Style: ${
        style || "cute vibrant cartoon"
      }. CRITICAL LAYOUT RULES: Divide the square image into 4 EXACT equal quadrants (top-left = frame 1, top-right = frame 2, bottom-left = frame 3, bottom-right = frame 4). Keep the exact same character, exact same scale, exact same centered position, and exact same plain solid white background in all 4 frames, showing smooth playful motion across frames 1 -> 2 -> 3 -> 4. NO grid lines, NO borders, NO numbers, NO text labels.`;
    }

    const ai = createGeminiClient();
    let lastError: unknown = null;

    // 1. Try native Gemini raster image models first (works automatically on paid Gemini tier)
    for (const model of IMAGE_MODELS) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: finalPrompt,
          config: {
            responseModalities: ["IMAGE", "TEXT"],
          },
        });

        const parts = res.candidates?.[0]?.content?.parts || [];
        let imageDataUrl = "";
        let mimeType = "image/png";
        let caption = "";

        for (const p of parts) {
          if (p.inlineData?.data) {
            mimeType = p.inlineData.mimeType || "image/png";
            imageDataUrl = `data:${mimeType};base64,${p.inlineData.data}`;
          } else if (p.text) {
            caption += p.text;
          }
        }

        if (imageDataUrl) {
          return NextResponse.json({
            imageDataUrl,
            mimeType,
            caption: caption.trim(),
            model,
            engine: "gemini-native-image",
          });
        }
      } catch (err: unknown) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // If quota is 0 on Free Tier, immediately jump to our Free-Tier SVG artwork generator
        if (msg.includes("limit: 0") || msg.includes("RESOURCE_EXHAUSTED")) {
          break;
        }
      }
    }

    // 2. Automatic Free-Tier Fallback: Rich multi-layered Gemini Vector Illustration (SVG -> PNG/GIF)
    const { w, h } =
      mode === "image" ? getDimensionsForRatio(ratio) : { w: 512, h: 512 };

    const svgPrompt =
      mode === "sticker"
        ? `Return ONLY a clean, concise standalone SVG (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">...</svg>) under 3500 characters with NO markdown fences and NO explanation.
Design a colorful, expressive die-cut WhatsApp sticker illustration of: "${prompt}" (style: ${style || "Cute 3D Sticker"}).
Rules:
- Start with <rect width="512" height="512" fill="#FFFFFF"/> so transparent PNG extraction works cleanly.
- Use <defs> gradients, bold clean outlines, expressive details, and 15-25 crisp layered shapes centered inside x=64..448, y=64..448.
- No external URLs or <script>.`
        : mode === "gif_frames"
          ? `Return ONLY a clean, concise standalone SVG (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">...</svg>) under 4000 characters with NO markdown fences and NO explanation.
Design a 2x2 animation sprite sheet (4 equal 256x256 quadrants: (0,0), (256,0), (0,256), (256,256)) of: "${prompt}" (style: ${style || "Vibrant Cartoon"}).
Rules:
- Solid #FFFFFF background (<rect width="512" height="512" fill="#FFFFFF"/>), NO grid lines, NO borders, NO labels.
- Draw the same colorful subject in each quadrant with smooth joyful motion progression across frames 1 -> 2 -> 3 -> 4 using clean <g transform="translate(...)"> groups.`
          : `Return ONLY a clean, concise standalone SVG (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">...</svg>) under 4500 characters with NO markdown fences and NO explanation.
Create a vibrant, polished digital vector illustration of: "${prompt}" (style: ${style || "Vibrant Digital Art"}).
Rules:
- Include a colorful gradient background, rich <defs> gradients, foreground details, lighting, and 20-35 clean SVG shapes.
- No external URLs or <script>.`;

    for (const model of SVG_FALLBACK_MODELS) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: svgPrompt,
          config: { temperature: 0.75, maxOutputTokens: 2800 },
        });
        const raw = res.text || "";
        const svg = extractAndSanitizeSvg(raw, w, h);
        if (svg) {
          const base64 = Buffer.from(svg, "utf8").toString("base64");
          return NextResponse.json({
            imageDataUrl: `data:image/svg+xml;base64,${base64}`,
            mimeType: "image/svg+xml",
            caption:
              "Created with AI Vector Illustration Studio (add Gemini billing anytime for photorealistic Imagen)",
            model,
            engine: "gemini-vector-studio",
          });
        }
      } catch (err: unknown) {
        lastError = err;
      }
    }

    const msg =
      lastError instanceof Error
        ? lastError.message
        : "Could not generate image right now. Please try another prompt.";
    return NextResponse.json({ error: msg }, { status: 500 });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : "Image generation request failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
