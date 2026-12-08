import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { createGeminiClient } from "@/lib/gemini";
import { getAuthenticatedContext } from "@/lib/session";

export const maxDuration = 60;

const TTS_MODELS = [
  "gemini-2.5-flash-preview-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-3.8-flash-lite-tts",
];

const ALLOWED_VOICES = new Set(["Aoede", "Puck", "Kore", "Charon", "Fenrir"]);

function parseSampleRate(mimeType: string): number {
  const m = mimeType.match(/rate=(\d+)/i);
  if (m) {
    const parsed = Number(m[1]);
    if (Number.isFinite(parsed) && parsed >= 8000 && parsed <= 96000) {
      return parsed;
    }
  }
  return 24000;
}

/**
 * Wraps raw signed 16-bit little-endian mono PCM bytes into a valid RIFF/WAVE buffer
 * so every mobile & desktop browser <audio> element plays it smoothly with zero glitches.
 */
function pcm16ToWav(pcmBuffer: Buffer, sampleRate = 24000, channels = 1): Buffer {
  const bitsPerSample = 16;
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8, 4, "ascii");
  header.write("fmt ", 12, 4, "ascii");
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, 4, "ascii");
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_`#~|<>]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export async function POST(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (ctx.publicUser.effectiveStatus === "suspended") {
    return NextResponse.json(
      { error: "Your account is suspended." },
      { status: 403 }
    );
  }

  const isAdmin = ctx.user.role === "admin";
  const services = ctx.settings.enabledServices;
  if (
    !isAdmin &&
    (!services.aiHubEnabled ||
      (!services.aiVoiceCall && !services.aiChatbot && !services.aiVoiceNotes))
  ) {
    return NextResponse.json(
      { error: "Voice service is currently hidden by Main Admin." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as {
      text?: string;
      voice?: string;
      language?: string;
    };

    const cleanText = cleanTextForSpeech(body.text || "");
    if (!cleanText) {
      return NextResponse.json(
        { error: "Text is required for speech synthesis." },
        { status: 400 }
      );
    }

    const voiceName =
      body.voice && ALLOWED_VOICES.has(body.voice) ? body.voice : "Aoede";
    const hasUrdu = /[\u0600-\u06FF]/.test(cleanText);
    const speechPrompt =
      hasUrdu || body.language === "ur-PK"
        ? `Speak the following Urdu text naturally, clearly, and warmly with authentic Pakistani Urdu pronunciation. Read only the text verbatim:\n\n${cleanText}`
        : `Speak the following text naturally, warmly, and clearly in a conversational tone. Read only the text verbatim:\n\n${cleanText}`;

    const ai = createGeminiClient();
    let lastError: unknown = null;

    for (const model of TTS_MODELS) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: speechPrompt,
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });

        const parts = res.candidates?.[0]?.content?.parts || [];
        const audioPart = parts.find((p) => p.inlineData?.data);
        if (audioPart?.inlineData?.data) {
          const mime = audioPart.inlineData.mimeType || "audio/L16;rate=24000";
          const rawBuf = Buffer.from(audioPart.inlineData.data, "base64");

          let finalBuf: Buffer;
          let contentType: string;
          if (/audio\/(L16|pcm)/i.test(mime)) {
            const rate = parseSampleRate(mime);
            finalBuf = pcm16ToWav(rawBuf, rate, 1);
            contentType = "audio/wav";
          } else {
            finalBuf = rawBuf;
            contentType = mime.split(";")[0] || "audio/wav";
          }

          return new NextResponse(new Uint8Array(finalBuf), {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Cache-Control": "no-store",
              "X-TTS-Model": model,
            },
          });
        }
      } catch (err: unknown) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const retryable =
          msg.includes("503") ||
          msg.includes("429") ||
          msg.includes("404") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("NOT_FOUND") ||
          msg.includes("overloaded");
        if (!retryable) break;
      }
    }

    const msg =
      lastError instanceof Error ? lastError.message : "Neural TTS unavailable.";
    return NextResponse.json({ error: msg }, { status: 503 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "TTS request failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

