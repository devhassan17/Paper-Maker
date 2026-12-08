import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { createGeminiClient } from "@/lib/gemini";
import { getAuthenticatedContext } from "@/lib/session";

export const maxDuration = 60;

interface ChatHistoryItem {
  role: "user" | "model";
  text: string;
}

const PERSONA_PROMPTS: Record<string, string> = {
  general:
    "You are a helpful, friendly, intelligent AI assistant (like ChatGPT) inside BISE Paper Maker Portal. Answer clearly, accurately, and concisely in the same language the user uses (English, Urdu, or Roman Urdu).",
  tutor:
    "You are an expert Pakistani Board (BISE Punjab / PECTAA) Tutor. Explain concepts step-by-step with easy examples, formulas, and exam tips in English or Urdu as requested.",
  creative:
    "You are a creative writer, social media copywriter, and brainstorm partner. Give vivid, engaging, practical ideas.",
  coder:
    "You are a senior software engineer and computer science teacher. Give clean, correct code examples and clear explanations.",
};

export async function POST(req: NextRequest) {
  await connection();
  const ctx = await getAuthenticatedContext();
  if (!ctx) {
    return NextResponse.json(
      { error: "Please sign in to use AI Services." },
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
      mode?: "chat" | "voice_call";
      persona?: string;
      language?: string;
      message?: string;
      history?: ChatHistoryItem[];
      audioBase64?: string;
      audioMimeType?: string;
      imageBase64?: string;
      imageMimeType?: string;
    };

    const mode = body.mode === "voice_call" ? "voice_call" : "chat";
    const hasAudio = Boolean(body.audioBase64?.trim());

    if (!isAdmin) {
      if (!services.aiHubEnabled) {
        return NextResponse.json(
          { error: "AI Services Hub is currently hidden by Main Admin." },
          { status: 403 }
        );
      }
      if (mode === "voice_call" && !services.aiVoiceCall) {
        return NextResponse.json(
          { error: "AI Voice Call is currently hidden by Main Admin." },
          { status: 403 }
        );
      }
      if (mode === "chat" && !services.aiChatbot && !hasAudio) {
        return NextResponse.json(
          { error: "AI Chatbot is currently hidden by Main Admin." },
          { status: 403 }
        );
      }
      if (mode === "chat" && hasAudio && !services.aiVoiceNotes) {
        return NextResponse.json(
          { error: "Voice Notes service is currently hidden by Main Admin." },
          { status: 403 }
        );
      }
    }

    const messageText = (body.message || "").trim();
    const hasImage = Boolean(body.imageBase64?.trim());
    if (!messageText && !hasAudio && !hasImage) {
      return NextResponse.json(
        { error: "Please enter a message, record a voice note, or attach an image." },
        { status: 400 }
      );
    }

    const baseSystem =
      PERSONA_PROMPTS[body.persona || "general"] || PERSONA_PROMPTS.general;
    const systemInstruction =
      mode === "voice_call"
        ? `${baseSystem} You are on a LIVE VOICE PHONE CALL with the user. Keep replies warm, natural, conversational, and concise (2 to 3 short clear sentences unless they ask for a detailed explanation). Do NOT use markdown bullets, asterisks, emojis, hashes, or code blocks because your response will be spoken aloud by a voice synthesizer. CRITICAL LANGUAGE RULE: ${
            body.language === "ur-PK"
              ? "ALWAYS reply in pure, natural Pakistani Urdu written in proper Urdu script (اردو رسم الخط) with proper Urdu punctuation (، ۔ ؟). NEVER reply in Roman Urdu (English letters) because Urdu script is needed for authentic Urdu voice pronunciation."
              : body.language === "en-US"
                ? "Reply in clear, natural spoken English."
                : "If the user speaks Urdu or Roman Urdu, reply in pure natural Pakistani Urdu script (اردو) — NEVER Roman Urdu — so the voice engine pronounces Urdu naturally. If the user speaks English, reply in natural spoken English."
          }`
        : hasAudio
          ? `${baseSystem} The user sent a recorded voice note. Listen carefully to the audio, understand their question or request (in Urdu, English, or Roman Urdu), and give a clear, helpful reply.`
          : baseSystem;

    const history = Array.isArray(body.history) ? body.history.slice(-16) : [];
    const contents: Array<{
      role: "user" | "model";
      parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      >;
    }> = [];

    for (const h of history) {
      if (!h?.text?.trim()) continue;
      contents.push({
        role: h.role === "model" ? "model" : "user",
        parts: [{ text: h.text.trim() }],
      });
    }

    const currentParts: Array<
      { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [];

    if (hasImage && body.imageBase64) {
      currentParts.push({
        inlineData: {
          mimeType: body.imageMimeType || "image/jpeg",
          data: body.imageBase64.replace(/^data:[^;]+;base64,/, ""),
        },
      });
    }

    if (hasAudio && body.audioBase64) {
      currentParts.push({
        inlineData: {
          mimeType: body.audioMimeType || "audio/webm",
          data: body.audioBase64.replace(/^data:[^;]+;base64,/, ""),
        },
      });
    }

    if (messageText) {
      currentParts.push({ text: messageText });
    } else if (hasAudio) {
      currentParts.push({
        text:
          mode === "voice_call"
            ? "Listen to what I just said on our voice call and reply naturally."
            : "Listen to this voice note and respond helpfully.",
      });
    } else if (hasImage) {
      currentParts.push({ text: "Please describe and help me with this image." });
    }

    contents.push({ role: "user", parts: currentParts });

    const ai = createGeminiClient();
    const candidates = Array.from(
      new Set([
        ctx.settings.defaultGeminiModel || "gemini-3.5-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-flash-lite-latest",
        "gemini-flash-latest",
      ])
    );

    let lastErr: unknown = null;
    for (const model of candidates) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: mode === "voice_call" ? 0.75 : 0.7,
          },
        });
        const reply = res.text?.trim();
        if (reply) {
          return NextResponse.json({ reply, model });
        }
      } catch (err: unknown) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        const retryable =
          msg.includes("503") ||
          msg.includes("429") ||
          msg.includes("404") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("NOT_FOUND") ||
          msg.includes("overloaded") ||
          msg.includes("high demand");
        if (!retryable) break;
      }
    }

    const msg =
      lastErr instanceof Error
        ? lastErr.message
        : "AI is temporarily busy. Please try again.";
    return NextResponse.json({ error: msg }, { status: 500 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "AI chat request failed.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

