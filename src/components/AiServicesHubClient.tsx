"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Phone,
  PhoneOff,
  Plus,
  Send,
  Shield,
  Sparkles,
  Square,
  Sticker,
  Trash2,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { encodeAnimatedGif } from "@/lib/gifEncoder";
import LegalFooter from "./LegalFooter";
import MobileBottomNav from "./MobileBottomNav";
import {
  AppSettings,
  PortalServicesConfig,
  PublicUser,
} from "@/types/saas";

type ServiceTab = "chat" | "call" | "images" | "stickers";

interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  audioUrl?: string;
  imagePreview?: string;
  createdAt: string;
}

interface ChatSession {
  id: string;
  title: string;
  persona: string;
  messages: ChatMessage[];
  updatedAt: string;
}

interface GeneratedImageItem {
  id: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  dataUrl: string;
  createdAt: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const DEFAULT_SERVICES: PortalServicesConfig = {
  aiHubEnabled: true,
  aiChatbot: true,
  aiVoiceCall: true,
  aiImageGenerator: true,
  aiVoiceNotes: true,
  aiStickerGifMaker: true,
};

const CHATS_STORAGE_KEY = "bise_ai_hub_chats_v1";

function loadSavedChats(): ChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHATS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((c) => ({
      ...c,
      messages: (c.messages || []).map((m) => ({
        ...m,
        audioUrl: undefined, // blob URLs don't survive reload
      })),
    }));
  } catch {
    return [];
  }
}

let clientIdSeq = 0;
function makeClientId(prefix: string): string {
  clientIdSeq += 1;
  return `${prefix}_${Date.now()}_${clientIdSeq}`;
}

function createEmptyChat(persona = "general"): ChatSession {
  return {
    id: makeClientId("chat"),
    title: "New Chat",
    persona,
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode generated image."));
    img.src = src;
  });
}

function drawCaptionOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number
) {
  const clean = text.trim();
  if (!clean) return;
  ctx.save();
  const fontSize = Math.max(20, Math.round(size * 0.1));
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.24));
  ctx.strokeStyle = "#0f172a";
  ctx.strokeText(clean, size / 2, size - Math.round(size * 0.05), size * 0.9);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(clean, size / 2, size - Math.round(size * 0.05), size * 0.9);
  ctx.restore();
}

/**
 * Flood-fills pure white exterior background pixels to transparent while preserving
 * interior white areas (like eyes or inner highlights) and die-cut outlines.
 */
function removeExteriorWhiteBg(imageData: ImageData, threshold = 240) {
  const { width, height, data } = imageData;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx: number) => {
    const p = idx * 4;
    return (
      data[p] >= threshold &&
      data[p + 1] >= threshold &&
      data[p + 2] >= threshold
    );
  };

  const enqueue = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = y * width + x;
    if (visited[idx]) return;
    if (!isNearWhite(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;
    const x = idx % width;
    const y = (idx - x) / width;
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }
}

export default function AiServicesHubClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get("tab") as ServiceTab | null;

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [services, setServices] =
    useState<PortalServicesConfig>(DEFAULT_SERVICES);
  const [activeTab, setActiveTab] = useState<ServiceTab>(
    initialTabParam &&
      ["chat", "call", "images", "stickers"].includes(initialTabParam)
      ? initialTabParam
      : "chat"
  );
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // ==================== CHAT & VOICE NOTES STATE ====================
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const saved = loadSavedChats();
    return saved.length > 0 ? saved : [createEmptyChat()];
  });
  const [activeChatId, setActiveChatId] = useState<string>("");
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [showMobileChats, setShowMobileChats] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Voice Note recording
  const [isRecordingNote, setIsRecordingNote] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [pendingAudio, setPendingAudio] = useState<{
    base64: string;
    mimeType: string;
    url: string;
    durationSec: number;
  } | null>(null);
  const [pendingImage, setPendingImage] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // ==================== LIVE VOICE CALL STATE ====================
  const [callActive, setCallActive] = useState(false);
  const [callStatus, setCallStatus] = useState<
    "idle" | "listening" | "thinking" | "speaking" | "recording"
  >("idle");
  const [callSeconds, setCallSeconds] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [callLang, setCallLang] = useState<"ur-PK" | "auto" | "en-US">("ur-PK");
  const [callVoice, setCallVoice] = useState<"Aoede" | "Puck" | "Kore" | "Charon">("Aoede");
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [callTranscript, setCallTranscript] = useState<
    Array<{ id: string; role: "user" | "model"; text: string }>
  >([]);
  const [liveHeardText, setLiveHeardText] = useState("");

  const callActiveRef = useRef(false);
  const callMutedRef = useRef(false);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const audioObjectUrlRef = useRef<string | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const callTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const callRecorderRef = useRef<MediaRecorder | null>(null);
  const callChunksRef = useRef<Blob[]>([]);
  const callHistoryRef = useRef<Array<{ role: "user" | "model"; text: string }>>(
    []
  );

  // ==================== AI IMAGE GENERATOR STATE ====================
  const [imgPrompt, setImgPrompt] = useState("");
  const [imgStyle, setImgStyle] = useState("Photorealistic");
  const [imgRatio, setImgRatio] = useState("1:1");
  const [imgGenerating, setImgGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImageItem[]>(
    []
  );

  // ==================== STICKER & GIF MAKER STATE ====================
  const [craftMode, setCraftMode] = useState<"sticker" | "gif">("sticker");
  const [craftPrompt, setCraftPrompt] = useState("");
  const [craftCaption, setCraftCaption] = useState("");
  const [craftStyle, setCraftStyle] = useState("Cute 3D Sticker");
  const [removeBg, setRemoveBg] = useState(true);
  const [gifAnimStyle, setGifAnimStyle] = useState<
    "sprite" | "bounce" | "pulse" | "wobble" | "spin" | "float"
  >("bounce");
  const [gifSpeed, setGifSpeed] = useState<"slow" | "normal" | "fast">(
    "normal"
  );
  const [craftGenerating, setCraftGenerating] = useState(false);
  const [stickerOutputUrl, setStickerOutputUrl] = useState<string | null>(null);
  const [gifOutputUrl, setGifOutputUrl] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let mounted = true;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(
        (d: {
          authenticated?: boolean;
          user?: PublicUser | null;
          settings?: AppSettings;
        }) => {
          if (!mounted) return;
          if (!d.authenticated || !d.user) {
            router.replace("/login");
            return;
          }
          setUser(d.user);
          const cfg: PortalServicesConfig = {
            ...DEFAULT_SERVICES,
            ...(d.settings?.enabledServices || {}),
          };
          setServices(cfg);

          const isAdmin = d.user.role === "admin";
          const tabAllowed = (t: ServiceTab) => {
            if (isAdmin) return true;
            if (t === "chat") return cfg.aiChatbot || cfg.aiVoiceNotes;
            if (t === "call") return cfg.aiVoiceCall;
            if (t === "images") return cfg.aiImageGenerator;
            if (t === "stickers") return cfg.aiStickerGifMaker;
            return false;
          };

          setActiveTab((prev) => {
            if (tabAllowed(prev)) return prev;
            const order: ServiceTab[] = ["chat", "call", "images", "stickers"];
            return order.find(tabAllowed) || "chat";
          });
          setLoading(false);
        }
      )
      .catch(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [router]);

  // Persist chats safely
  useEffect(() => {
    try {
      const compact = sessions.slice(0, 15).map((s) => ({
        ...s,
        messages: s.messages.slice(-40).map((m) => ({
          ...m,
          audioUrl: undefined,
          imagePreview: undefined,
        })),
      }));
      window.localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  const currentChat =
    sessions.find((s) => s.id === activeChatId) || sessions[0];

  const scrollToChatBottom = () => {
    setTimeout(() => {
      chatScrollRef.current?.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 60);
  };

  const stopAllSpeech = useCallback(() => {
    try {
      ttsAbortRef.current?.abort();
    } catch {
      // ignore
    }
    ttsAbortRef.current = null;
    if (audioPlayerRef.current) {
      audioPlayerRef.current.onended = null;
      audioPlayerRef.current.onerror = null;
      audioPlayerRef.current.pause();
      audioPlayerRef.current.currentTime = 0;
    }
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
      audioObjectUrlRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  }, []);

  const unlockMobileAudio = () => {
    if (typeof window === "undefined") return;
    if (!audioPlayerRef.current) {
      audioPlayerRef.current = new Audio();
    }
    // 1-sample silent WAV unlocks iOS Safari / Android Chrome autoplay inside user tap
    const silentWav =
      "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
    const audio = audioPlayerRef.current;
    audio.src = silentWav;
    audio.volume = 0.01;
    audio.play().catch(() => {});
  };

  const speakText = useCallback(
    async (
      text: string,
      onEnd?: () => void,
      opts?: { msgId?: string; isCall?: boolean }
    ) => {
      stopAllSpeech();
      const clean = text
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/[*_`#>]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      if (!clean) {
        onEnd?.();
        return;
      }

      if (opts?.msgId) setSpeakingMsgId(opts.msgId);

      // Pause recognition so mic never picks up AI voice echo
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;

      try {
        const res = await fetch("/api/ai/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: clean,
            voice: callVoice,
            language: callLang,
          }),
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;
        if (opts?.isCall && !callActiveRef.current) return;

        if (res.ok) {
          const blob = await res.blob();
          if (controller.signal.aborted) return;
          if (opts?.isCall && !callActiveRef.current) return;

          const url = URL.createObjectURL(blob);
          audioObjectUrlRef.current = url;
          if (!audioPlayerRef.current) {
            audioPlayerRef.current = new Audio();
          }
          const audio = audioPlayerRef.current;
          audio.volume = 1;
          audio.src = url;
          audio.onended = () => {
            if (audioObjectUrlRef.current === url) {
              URL.revokeObjectURL(url);
              audioObjectUrlRef.current = null;
            }
            setSpeakingMsgId(null);
            onEnd?.();
          };
          audio.onerror = () => {
            setSpeakingMsgId(null);
            onEnd?.();
          };
          await audio.play();
          return;
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }

      // Fallback to browser SpeechSynthesis only if Neural TTS is unavailable
      if (opts?.isCall && !callActiveRef.current) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setSpeakingMsgId(null);
        onEnd?.();
        return;
      }
      const utter = new SpeechSynthesisUtterance(clean);
      const hasUrdu = /[\u0600-\u06FF]/.test(clean);
      utter.lang =
        callLang === "ur-PK" || hasUrdu
          ? "ur-PK"
          : callLang === "en-US"
            ? "en-US"
            : "en-US";
      utter.rate = 0.98;
      utter.onend = () => {
        setSpeakingMsgId(null);
        onEnd?.();
      };
      utter.onerror = () => {
        setSpeakingMsgId(null);
        onEnd?.();
      };
      window.speechSynthesis.speak(utter);
    },
    [callLang, callVoice, stopAllSpeech]
  );

  // ==================== VOICE NOTE RECORDER ====================
  const startVoiceNote = async () => {
    setError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setError("Microphone recording is not supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];
      let secs = 0;
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = String(reader.result || "");
          setPendingAudio({
            base64,
            mimeType: mimeType.split(";")[0],
            url,
            durationSec: Math.max(1, secs),
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingNote(true);
      recordTimerRef.current = setInterval(() => {
        secs += 1;
        setRecordSeconds(secs);
      }, 1000);
    } catch {
      setError(
        "Microphone permission denied. Please allow microphone access to record voice notes."
      );
    }
  };

  const stopVoiceNote = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecordingNote(false);
  };

  const handleAttachImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError("Please choose an image smaller than 4 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || "");
      setPendingImage({
        base64: dataUrl,
        mimeType: file.type || "image/jpeg",
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSendChat = async (overrideText?: string) => {
    const textToSend = (overrideText ?? chatInput).trim();
    if (!textToSend && !pendingAudio && !pendingImage) return;
    if (!currentChat || chatSending) return;

    setError(null);
    setChatSending(true);

    const audioToSend = pendingAudio;
    const imageToSend = pendingImage;
    setChatInput("");
    setPendingAudio(null);
    setPendingImage(null);

    const userMsg: ChatMessage = {
      id: makeClientId("mu"),
      role: "user",
      text:
        textToSend ||
        (audioToSend
          ? `Voice note (${audioToSend.durationSec}s)`
          : "Attached image"),
      audioUrl: audioToSend?.url,
      imagePreview: imageToSend?.previewUrl,
      createdAt: new Date().toISOString(),
    };

    const targetChatId = currentChat.id;
    const historyForApi = currentChat.messages.slice(-14).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetChatId
          ? {
              ...s,
              title:
                s.messages.length === 0
                  ? userMsg.text.slice(0, 36)
                  : s.title,
              messages: [...s.messages, userMsg],
              updatedAt: new Date().toISOString(),
            }
          : s
      )
    );
    scrollToChatBottom();

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "chat",
          persona: currentChat.persona,
          message: textToSend,
          history: historyForApi,
          audioBase64: audioToSend?.base64,
          audioMimeType: audioToSend?.mimeType,
          imageBase64: imageToSend?.base64,
          imageMimeType: imageToSend?.mimeType,
        }),
      });
      const json = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !json.reply) {
        setError(json.error || "AI failed to reply. Please try again.");
        return;
      }

      const aiMsg: ChatMessage = {
        id: makeClientId("ma"),
        role: "model",
        text: json.reply,
        createdAt: new Date().toISOString(),
      };
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetChatId
            ? {
                ...s,
                messages: [...s.messages, aiMsg],
                updatedAt: new Date().toISOString(),
              }
            : s
        )
      );
      scrollToChatBottom();
    } catch {
      setError("Network error while contacting AI.");
    } finally {
      setChatSending(false);
    }
  };

  // ==================== LIVE VOICE CALL ENGINE ====================
  const sendVoiceCallTurn = useCallback(
    async (opts: {
      spokenText?: string;
      audioBase64?: string;
      audioMimeType?: string;
      resumeListen?: () => void;
    }) => {
      setCallStatus("thinking");
      const displayUser = opts.spokenText?.trim() || "Voice message";
      setCallTranscript((prev) => [
        ...prev,
        { id: `c_${Date.now()}_u`, role: "user", text: displayUser },
      ]);

      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "voice_call",
            language: callLang,
            message: opts.spokenText || "",
            history: callHistoryRef.current.slice(-10),
            audioBase64: opts.audioBase64,
            audioMimeType: opts.audioMimeType,
          }),
        });
        const json = (await res.json()) as { reply?: string; error?: string };
        if (!res.ok || !json.reply) {
          setError(json.error || "Voice call AI error.");
          if (callActiveRef.current) {
            setCallStatus("listening");
            opts.resumeListen?.();
          }
          return;
        }

        callHistoryRef.current = [
          ...callHistoryRef.current.slice(-10),
          { role: "user", text: displayUser },
          { role: "model", text: json.reply },
        ];
        setCallTranscript((prev) => [
          ...prev,
          { id: `c_${Date.now()}_a`, role: "model", text: json.reply || "" },
        ]);

        if (!callActiveRef.current) return;
        setCallStatus("speaking");
        void speakText(
          json.reply,
          () => {
            if (callActiveRef.current) {
              setCallStatus("listening");
              setTimeout(() => {
                if (callActiveRef.current && !callMutedRef.current) {
                  opts.resumeListen?.();
                }
              }, 350);
            }
          },
          { isCall: true }
        );
      } catch {
        setError("Connection error during AI Voice Call.");
        if (callActiveRef.current) {
          setCallStatus("listening");
          opts.resumeListen?.();
        }
      }
    },
    [callLang, speakText]
  );

  const startHandsFreeListenRef = useRef<() => void>(() => {});

  const startHandsFreeListen = useCallback(() => {
    if (!callActiveRef.current || callMutedRef.current) return;
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecCtor) {
      setCallStatus("listening");
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    const rec = new RecCtor();
    // In Auto or Urdu mode, ur-PK recognizes Pakistani Urdu + English terms far better than en-US
    rec.lang = callLang === "en-US" ? "en-US" : "ur-PK";
    rec.continuous = false;
    rec.interimResults = true;

    let finalTranscript = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript + " ";
        } else {
          interim += res[0].transcript;
        }
      }
      setLiveHeardText((finalTranscript + interim).trim());
    };

    rec.onerror = (ev) => {
      if (ev.error === "not-allowed") {
        setError("Microphone permission blocked. Please enable mic access.");
      }
    };

    rec.onend = () => {
      const heard = finalTranscript.trim();
      setLiveHeardText("");
      if (!callActiveRef.current) return;
      if (heard) {
        void sendVoiceCallTurn({
          spokenText: heard,
          resumeListen: () => startHandsFreeListenRef.current(),
        });
      } else if (!callMutedRef.current) {
        setTimeout(() => {
          if (callActiveRef.current && !callMutedRef.current) {
            startHandsFreeListenRef.current();
          }
        }, 450);
      }
    };

    recognitionRef.current = rec;
    setCallStatus("listening");
    try {
      rec.start();
    } catch {
      // ignore start race
    }
  }, [callLang, sendVoiceCallTurn]);

  useEffect(() => {
    startHandsFreeListenRef.current = startHandsFreeListen;
  }, [startHandsFreeListen]);

  const startVoiceCall = () => {
    setError(null);
    unlockMobileAudio();
    callActiveRef.current = true;
    callMutedRef.current = false;
    callHistoryRef.current = [];
    setCallActive(true);
    setCallMuted(false);
    setCallSeconds(0);
    setCallTranscript([]);
    setCallStatus("speaking");

    callTimerRef.current = setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);

    const greeting =
      callLang === "en-US"
        ? "Assalam-o-Alaikum! I'm your AI Voice Assistant. How can I help you today?"
        : "السلام علیکم! میں آپ کا اے آئی اسسٹنٹ ہوں۔ آپ مجھ سے اردو یا انگلش میں کچھ بھی پوچھ سکتے ہیں۔";
    setCallTranscript([{ id: "greet", role: "model", text: greeting }]);
    void speakText(
      greeting,
      () => {
        if (callActiveRef.current) {
          setTimeout(() => {
            if (callActiveRef.current && !callMutedRef.current) {
              startHandsFreeListen();
            }
          }, 350);
        }
      },
      { isCall: true }
    );
  };

  const endVoiceCall = useCallback(() => {
    callActiveRef.current = false;
    setCallActive(false);
    setCallStatus("idle");
    setLiveHeardText("");
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    if (
      callRecorderRef.current &&
      callRecorderRef.current.state !== "inactive"
    ) {
      callRecorderRef.current.stop();
    }
    stopAllSpeech();
  }, [stopAllSpeech]);

  useEffect(() => {
    return () => {
      endVoiceCall();
    };
  }, [endVoiceCall]);

  // Manual Tap-to-Speak recorder during Call (works even on iOS Safari!)
  const startCallPushToTalk = async () => {
    setError(null);
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    stopAllSpeech();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/webm";
      const rec = new MediaRecorder(stream, { mimeType });
      callChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) callChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(callChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = String(reader.result || "");
          if (callActiveRef.current && base64) {
            void sendVoiceCallTurn({
              audioBase64: base64,
              audioMimeType: mimeType.split(";")[0],
              resumeListen: startHandsFreeListen,
            });
          }
        };
        reader.readAsDataURL(blob);
      };
      callRecorderRef.current = rec;
      rec.start();
      setCallStatus("recording");
    } catch {
      setError("Could not access microphone for voice call.");
    }
  };

  const stopCallPushToTalk = () => {
    if (
      callRecorderRef.current &&
      callRecorderRef.current.state !== "inactive"
    ) {
      callRecorderRef.current.stop();
    }
  };

  // ==================== AI IMAGE GENERATOR ====================
  const handleGenerateImage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!imgPrompt.trim() || imgGenerating) return;
    setError(null);
    setImgGenerating(true);

    try {
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "image",
          prompt: imgPrompt.trim(),
          style: imgStyle,
          aspectRatio: imgRatio,
        }),
      });
      const json = (await res.json()) as {
        imageDataUrl?: string;
        error?: string;
      };
      if (!res.ok || !json.imageDataUrl) {
        setError(json.error || "Image generation failed.");
        return;
      }
      setGeneratedImages((prev) => [
        {
          id: `img_${Date.now()}`,
          prompt: imgPrompt.trim(),
          style: imgStyle,
          aspectRatio: imgRatio,
          dataUrl: json.imageDataUrl || "",
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      showToast("Image generated!");
    } catch {
      setError("Network error while generating image.");
    } finally {
      setImgGenerating(false);
    }
  };

  // ==================== STICKER & ANIMATED GIF MAKER ====================
  const handleGenerateCraft = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!craftPrompt.trim() || craftGenerating) return;
    setError(null);
    setCraftGenerating(true);

    try {
      if (craftMode === "sticker") {
        const res = await fetch("/api/ai/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "sticker",
            prompt: craftPrompt.trim(),
            style: craftStyle,
          }),
        });
        const json = (await res.json()) as {
          imageDataUrl?: string;
          error?: string;
        };
        if (!res.ok || !json.imageDataUrl) {
          setError(json.error || "Sticker generation failed.");
          return;
        }

        // Render clean 512x512 WhatsApp-ready sticker on canvas
        const img = await loadImageElement(json.imageDataUrl);
        const size = 512;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas unsupported.");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        const pad = 16;
        ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);

        if (removeBg) {
          const imgData = ctx.getImageData(0, 0, size, size);
          removeExteriorWhiteBg(imgData, 238);
          ctx.putImageData(imgData, 0, 0);
        }

        if (craftCaption.trim()) {
          drawCaptionOnCanvas(ctx, craftCaption, size);
        }

        setStickerOutputUrl(canvas.toDataURL("image/png"));
        showToast("WhatsApp-ready 512x512 sticker created!");
      } else {
        // Animated GIF Maker
        const isSprite = gifAnimStyle === "sprite";
        const res = await fetch("/api/ai/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: isSprite ? "gif_frames" : "sticker",
            prompt: craftPrompt.trim(),
            style: craftStyle,
          }),
        });
        const json = (await res.json()) as {
          imageDataUrl?: string;
          error?: string;
        };
        if (!res.ok || !json.imageDataUrl) {
          setError(json.error || "GIF artwork generation failed.");
          return;
        }

        const img = await loadImageElement(json.imageDataUrl);
        const size = 320;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas unsupported.");

        const frames: ImageData[] = [];

        if (isSprite) {
          // Slice 2x2 grid into 4 sequential frames
          const halfW = img.width / 2;
          const halfH = img.height / 2;
          const quads = [
            [0, 0],
            [halfW, 0],
            [0, halfH],
            [halfW, halfH],
          ];
          for (const [sx, sy] of quads) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, size, size);
            ctx.drawImage(img, sx, sy, halfW, halfH, 0, 0, size, size);
            if (craftCaption.trim()) {
              drawCaptionOnCanvas(ctx, craftCaption, size);
            }
            frames.push(ctx.getImageData(0, 0, size, size));
          }
        } else {
          // 12-frame smooth procedural animation of the AI sticker
          const totalFrames = 12;
          for (let f = 0; f < totalFrames; f++) {
            const t = (f / totalFrames) * Math.PI * 2;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, size, size);
            ctx.save();
            ctx.translate(size / 2, size / 2);

            if (gifAnimStyle === "bounce") {
              const dy = -Math.abs(Math.sin(t)) * 34;
              const sx = 1 + Math.cos(t * 2) * 0.06;
              const sy = 1 - Math.cos(t * 2) * 0.06;
              ctx.translate(0, dy + 14);
              ctx.scale(sx, sy);
            } else if (gifAnimStyle === "pulse") {
              const sc = 0.88 + Math.sin(t) * 0.14;
              ctx.scale(sc, sc);
            } else if (gifAnimStyle === "wobble") {
              ctx.rotate(Math.sin(t) * 0.24);
              ctx.scale(0.9, 0.9);
            } else if (gifAnimStyle === "spin") {
              ctx.rotate(t);
              ctx.scale(0.84, 0.84);
            } else {
              // float + sparkle
              ctx.translate(Math.cos(t) * 8, Math.sin(t) * 16);
              ctx.scale(0.88, 0.88);
            }

            const drawSize = size * 0.82;
            ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
            ctx.restore();

            if (gifAnimStyle === "float") {
              // Cute animated corner sparkles
              const sp = (Math.sin(t * 2) + 1) / 2;
              ctx.fillStyle = `rgba(16, 185, 129, ${0.3 + sp * 0.7})`;
              ctx.beginPath();
              ctx.arc(44, 44, 6 + sp * 6, 0, Math.PI * 2);
              ctx.arc(size - 44, 56, 5 + (1 - sp) * 6, 0, Math.PI * 2);
              ctx.fill();
            }

            if (craftCaption.trim()) {
              drawCaptionOnCanvas(ctx, craftCaption, size);
            }
            frames.push(ctx.getImageData(0, 0, size, size));
          }
        }

        const delayMs = isSprite
          ? gifSpeed === "fast"
            ? 180
            : gifSpeed === "slow"
              ? 420
              : 280
          : gifSpeed === "fast"
            ? 60
            : gifSpeed === "slow"
              ? 150
              : 95;

        const gifBlob = encodeAnimatedGif(frames, delayMs);
        if (gifOutputUrl) URL.revokeObjectURL(gifOutputUrl);
        setGifOutputUrl(URL.createObjectURL(gifBlob));
        showToast("Animated .GIF created!");
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to create sticker / GIF."
      );
    } finally {
      setCraftGenerating(false);
    }
  };

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadImageAsPng = async (dataUrl: string, filename: string) => {
    if (!dataUrl.startsWith("data:image/svg+xml")) {
      triggerDownload(dataUrl, filename);
      return;
    }
    try {
      const img = await loadImageElement(dataUrl);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1024, img.naturalWidth || 1024);
      canvas.height = Math.max(1024, img.naturalHeight || 1024);
      if (img.naturalWidth && img.naturalHeight) {
        const scale = 1024 / Math.max(img.naturalWidth, img.naturalHeight);
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        triggerDownload(dataUrl, filename.replace(/\.png$/i, ".svg"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      triggerDownload(canvas.toDataURL("image/png"), filename);
    } catch {
      triggerDownload(dataUrl, filename.replace(/\.png$/i, ".svg"));
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          Loading AI Services Hub...
        </div>
      </div>
    );
  }

  const isAdmin = user.role === "admin";
  if (!isAdmin && !services.aiHubEnabled) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Sparkles className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <h1 className="text-lg font-extrabold text-slate-900">
            AI Services Currently Hidden
          </h1>
          <p className="mt-2 text-xs text-slate-600">
            The Main Admin has currently hidden extra AI Services in this portal.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <Link
              href="/studio"
              className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
            >
              Open Paper Studio
            </Link>
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Back to Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const allTabs: Array<{
    id: ServiceTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    enabled: boolean;
  }> = [
    {
      id: "chat",
      label: services.aiVoiceNotes
        ? "AI Chat & Voice Notes"
        : "AI Chatbot",
      icon: MessageSquare,
      enabled: services.aiChatbot || services.aiVoiceNotes,
    },
    {
      id: "call",
      label: "Call AI (Voice)",
      icon: Phone,
      enabled: services.aiVoiceCall,
    },
    {
      id: "images",
      label: "AI Image Generator",
      icon: ImageIcon,
      enabled: services.aiImageGenerator,
    },
    {
      id: "stickers",
      label: "Stickers & GIFs",
      icon: Sticker,
      enabled: services.aiStickerGifMaker,
    },
  ];

  const visibleTabs = isAdmin ? allTabs : allTabs.filter((t) => t.enabled);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, "0");
    const s = (sec % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-emerald-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                  AI Services Hub
                </h1>
                {isAdmin && !services.aiHubEnabled && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                    Hidden from Users (Admin Preview)
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                ChatGPT-Style Chat • Live Voice Call • Image Generator • Voice Notes • Stickers &amp; GIFs
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/dashboard"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Portal</span>
            </Link>
            <Link
              href="/studio"
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 transition"
            >
              Paper Studio
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Manage Visibility</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 sm:px-4 py-4 sm:py-5 pb-24 lg:pb-6 space-y-4">
        {/* SERVICE TABS */}
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0 sm:flex-wrap items-center gap-2 pb-0.5">
          {visibleTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (activeTab === "call" && t.id !== "call" && callActive) {
                    endVoiceCall();
                  }
                  setError(null);
                  setActiveTab(t.id);
                }}
                className={
                  active
                    ? "shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs font-bold text-white shadow-xs transition"
                    : "shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                }
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
                {isAdmin && !t.enabled && (
                  <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                    Hidden
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-rose-500 hover:text-rose-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {toast && (
          <div className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
            {toast}
          </div>
        )}

        {/* ==================== TAB 1: AI CHATBOT & VOICE NOTES ==================== */}
        {activeTab === "chat" && currentChat && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Mobile Compact Chat Controls */}
            <div className="flex lg:hidden items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowMobileChats((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700"
              >
                <MessageSquare className="h-3.5 w-3.5 text-emerald-700" />
                {showMobileChats ? "Hide Chats" : `Chats (${sessions.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fresh = createEmptyChat(currentChat.persona);
                  setSessions((prev) => [fresh, ...prev]);
                  setActiveChatId(fresh.id);
                  setShowMobileChats(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> New Chat
              </button>
            </div>

            {/* Left Sidebar: Chat History */}
            <aside
              className={`${showMobileChats ? "flex" : "hidden"} lg:flex lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-3 flex-col gap-2.5 max-h-[50vh] lg:max-h-[76vh]`}
            >
              <button
                type="button"
                onClick={() => {
                  const fresh = createEmptyChat(currentChat.persona);
                  setSessions((prev) => [fresh, ...prev]);
                  setActiveChatId(fresh.id);
                  setShowMobileChats(false);
                }}
                className="hidden lg:inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 transition"
              >
                <Plus className="h-4 w-4" /> New Chat
              </button>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  AI Mode / Persona
                </label>
                <select
                  value={currentChat.persona}
                  onChange={(e) => {
                    const nextPersona = e.target.value;
                    setSessions((prev) =>
                      prev.map((s) =>
                        s.id === currentChat.id
                          ? { ...s, persona: nextPersona }
                          : s
                      )
                    );
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800"
                >
                  <option value="general">ChatGPT General Assistant</option>
                  <option value="tutor">BISE / Punjab Board Tutor</option>
                  <option value="creative">Creative &amp; Social Writer</option>
                  <option value="coder">Coding &amp; Tech Expert</option>
                </select>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className={
                      s.id === currentChat.id
                        ? "group flex items-center justify-between gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-2 text-xs font-bold text-emerald-900"
                        : "group flex items-center justify-between gap-1 rounded-xl hover:bg-slate-50 px-2.5 py-2 text-xs text-slate-600 cursor-pointer"
                    }
                    onClick={() => {
                      setActiveChatId(s.id);
                      setShowMobileChats(false);
                    }}
                  >
                    <span className="truncate">{s.title || "New Chat"}</span>
                    {sessions.length > 1 && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSessions((prev) => {
                            const next = prev.filter((x) => x.id !== s.id);
                            return next.length > 0 ? next : [createEmptyChat()];
                          });
                        }}
                        className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-0.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </aside>

            {/* Right Main Chat Area */}
            <section className="lg:col-span-9 rounded-2xl border border-slate-200 bg-white flex flex-col h-[calc(100dvh-250px)] min-h-[420px] lg:h-[76vh] overflow-hidden">
              <div
                ref={chatScrollRef}
                className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
              >
                {currentChat.messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
                    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-emerald-600 to-indigo-600 text-white flex items-center justify-center shadow-md mb-4">
                      <Bot className="h-7 w-7" />
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      How can I help you today, {user.fullName.split(" ")[0]}?
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 max-w-md">
                      Type in English or Urdu, attach a photo, or record a voice
                      note — just like ChatGPT!
                    </p>
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl">
                      {[
                        "Explain Newton's 3 Laws of Motion in simple English & Urdu",
                        "Write a professional parent-teacher meeting WhatsApp message",
                        "Create a 7-day board exam revision timetable for Class 10",
                        "Write a short motivational speech for morning assembly",
                      ].map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void handleSendChat(prompt)}
                          className="text-left rounded-xl border border-slate-200 bg-slate-50 hover:border-emerald-300 hover:bg-emerald-50/50 p-3 text-xs font-semibold text-slate-700 transition"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  currentChat.messages.map((m) => (
                    <div
                      key={m.id}
                      className={
                        m.role === "user"
                          ? "flex justify-end"
                          : "flex justify-start"
                      }
                    >
                      <div
                        className={
                          m.role === "user"
                            ? "max-w-[85%] rounded-2xl rounded-br-sm bg-emerald-700 px-4 py-3 text-xs sm:text-sm text-white shadow-xs space-y-2"
                            : "max-w-[88%] rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-900 space-y-2"
                        }
                      >
                        {m.imagePreview && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.imagePreview}
                            alt="Uploaded"
                            className="max-h-52 rounded-xl border border-white/20"
                          />
                        )}
                        {m.audioUrl && (
                          <audio
                            controls
                            src={m.audioUrl}
                            className="h-9 max-w-[240px]"
                          />
                        )}
                        <div className="whitespace-pre-wrap leading-relaxed">
                          {m.text}
                        </div>
                        {m.role === "model" && (
                          <div className="flex items-center gap-2 pt-1 border-t border-slate-200/70">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(m.text);
                                setCopiedId(m.id);
                                setTimeout(() => setCopiedId(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900"
                            >
                              {copiedId === m.id ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedId === m.id ? "Copied" : "Copy"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (speakingMsgId === m.id) {
                                  stopAllSpeech();
                                } else {
                                  unlockMobileAudio();
                                  void speakText(m.text, undefined, {
                                    msgId: m.id,
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-700"
                            >
                              {speakingMsgId === m.id ? (
                                <>
                                  <Square className="h-3 w-3 text-rose-600" />{" "}
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3 w-3" /> HD Listen
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}

                {chatSending && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600">
                      <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                      Thinking...
                    </div>
                  </div>
                )}
              </div>

              {/* Pending Attachments Bar */}
              {(pendingAudio || pendingImage || isRecordingNote) && (
                <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 flex flex-wrap items-center gap-3">
                  {isRecordingNote && (
                    <div className="inline-flex items-center gap-2 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700 animate-pulse">
                      <span className="h-2 w-2 rounded-full bg-rose-600" />
                      Recording voice note... {formatTimer(recordSeconds)}
                    </div>
                  )}
                  {pendingAudio && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5">
                      <audio
                        controls
                        src={pendingAudio.url}
                        className="h-7 w-44"
                      />
                      <button
                        type="button"
                        onClick={() => setPendingAudio(null)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                  {pendingImage && (
                    <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pendingImage.previewUrl}
                        alt="Attachment"
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                      <span className="text-[11px] font-semibold text-slate-600">
                        Image ready
                      </span>
                      <button
                        type="button"
                        onClick={() => setPendingImage(null)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Composer */}
              <div className="border-t border-slate-200 p-3 bg-white flex items-center gap-2">
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAttachImage}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  title="Attach image"
                  className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 hover:text-emerald-700 transition"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                {(services.aiVoiceNotes || isAdmin) && (
                  <button
                    type="button"
                    onClick={isRecordingNote ? stopVoiceNote : startVoiceNote}
                    title={
                      isRecordingNote
                        ? "Stop recording voice note"
                        : "Record voice note"
                    }
                    className={
                      isRecordingNote
                        ? "rounded-xl bg-rose-600 p-2.5 text-white shadow-sm hover:bg-rose-700 transition"
                        : "rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-rose-50 hover:text-rose-700 transition"
                    }
                  >
                    {isRecordingNote ? (
                      <Square className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                )}

                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendChat();
                    }
                  }}
                  placeholder={
                    pendingAudio
                      ? "Add a caption or press Send to send your voice note..."
                      : "Message AI in English or Urdu..."
                  }
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:border-emerald-500 focus:outline-none"
                />

                <button
                  type="button"
                  disabled={
                    chatSending ||
                    (!chatInput.trim() && !pendingAudio && !pendingImage)
                  }
                  onClick={() => void handleSendChat()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 transition"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ==================== TAB 2: LIVE AI VOICE CALL ==================== */}
        {activeTab === "call" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rounded-3xl bg-gradient-to-b from-slate-950 via-indigo-950 to-emerald-950 p-6 sm:p-8 text-white shadow-xl flex flex-col items-center justify-between min-h-[460px]">
              <div className="w-full flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold">
                  <Phone className="h-3.5 w-3.5 text-emerald-400" />
                  {callActive
                    ? `HD Call • ${formatTimer(callSeconds)}`
                    : "HD AI Voice Call"}
                </span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={callLang}
                    disabled={callActive}
                    onChange={(e) =>
                      setCallLang(e.target.value as "ur-PK" | "auto" | "en-US")
                    }
                    className="rounded-lg bg-white/10 border border-white/20 px-2 py-1 text-[11px] font-semibold text-white"
                  >
                    <option value="ur-PK" className="text-slate-900">
                      Urdu (اردو)
                    </option>
                    <option value="auto" className="text-slate-900">
                      Auto (Urdu + EN)
                    </option>
                    <option value="en-US" className="text-slate-900">
                      English
                    </option>
                  </select>
                  <select
                    value={callVoice}
                    onChange={(e) =>
                      setCallVoice(
                        e.target.value as "Aoede" | "Puck" | "Kore" | "Charon"
                      )
                    }
                    className="rounded-lg bg-white/10 border border-white/20 px-2 py-1 text-[11px] font-semibold text-white"
                    title="AI Voice"
                  >
                    <option value="Aoede" className="text-slate-900">
                      Aoede (Warm)
                    </option>
                    <option value="Puck" className="text-slate-900">
                      Puck (Male)
                    </option>
                    <option value="Kore" className="text-slate-900">
                      Kore (Clear)
                    </option>
                    <option value="Charon" className="text-slate-900">
                      Charon (Deep)
                    </option>
                  </select>
                </div>
              </div>

              {/* Animated Voice Orb */}
              <div className="my-8 flex flex-col items-center">
                <div className="relative flex items-center justify-center">
                  {callActive && (
                    <div
                      className={
                        callStatus === "speaking"
                          ? "absolute h-44 w-44 rounded-full bg-emerald-400/25 animate-ping"
                          : callStatus === "listening" ||
                              callStatus === "recording"
                            ? "absolute h-40 w-40 rounded-full bg-indigo-400/25 animate-pulse"
                            : "absolute h-36 w-36 rounded-full bg-amber-400/20 animate-spin"
                      }
                    />
                  )}
                  <div
                    className={
                      callActive
                        ? "relative h-32 w-32 rounded-full bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-600 shadow-2xl flex items-center justify-center ring-4 ring-white/20"
                        : "relative h-32 w-32 rounded-full bg-white/10 border border-white/20 flex items-center justify-center"
                    }
                  >
                    <Bot className="h-14 w-14 text-white" />
                  </div>
                </div>

                <p className="mt-5 text-sm font-extrabold tracking-wide text-center">
                  {!callActive
                    ? "Tap Start Call — Crystal-Clear HD Urdu & English Voice"
                    : callStatus === "listening"
                      ? "Listening... speak Urdu or English (or tap Speak HD)"
                      : callStatus === "recording"
                        ? "Recording HD audio... tap Send Voice"
                        : callStatus === "thinking"
                          ? "AI is thinking..."
                          : "AI is speaking (HD Neural Voice)..."}
                </p>

                {liveHeardText && (
                  <p className="mt-2 rounded-xl bg-white/10 px-3 py-1.5 text-xs text-emerald-200 max-w-xs text-center">
                    &ldquo;{liveHeardText}&rdquo;
                  </p>
                )}
              </div>

              {/* Call Controls */}
              <div className="w-full flex flex-wrap items-center justify-center gap-3">
                {!callActive ? (
                  <button
                    type="button"
                    onClick={startVoiceCall}
                    className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-7 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-emerald-400 transition"
                  >
                    <Phone className="h-5 w-5" /> Start Voice Call
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !callMuted;
                        setCallMuted(next);
                        callMutedRef.current = next;
                        if (next) {
                          try {
                            recognitionRef.current?.abort();
                          } catch {
                            // ignore
                          }
                        } else {
                          startHandsFreeListen();
                        }
                      }}
                      className={
                        callMuted
                          ? "rounded-full bg-amber-400 p-3.5 text-slate-950 hover:bg-amber-300"
                          : "rounded-full bg-white/15 p-3.5 text-white hover:bg-white/25"
                      }
                      title={callMuted ? "Unmute mic" : "Mute mic"}
                    >
                      {callMuted ? (
                        <MicOff className="h-5 w-5" />
                      ) : (
                        <Mic className="h-5 w-5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={
                        callStatus === "recording"
                          ? stopCallPushToTalk
                          : startCallPushToTalk
                      }
                      className={
                        callStatus === "recording"
                          ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-5 py-3 text-xs font-extrabold text-slate-950"
                          : "inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-5 py-3 text-xs font-bold text-white hover:bg-white/25"
                      }
                    >
                      {callStatus === "recording" ? (
                        <>
                          <Send className="h-4 w-4" /> Send Voice
                        </>
                      ) : (
                        <>
                          <Mic className="h-4 w-4" /> Speak HD (Urdu/EN)
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={endVoiceCall}
                      className="rounded-full bg-rose-600 p-3.5 text-white shadow-lg hover:bg-rose-700"
                      title="End Call"
                    >
                      <PhoneOff className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Live Transcript Panel */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-5 flex flex-col min-h-[460px] max-h-[600px]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h2 className="text-sm font-extrabold text-slate-900">
                  Live Call Transcript
                </h2>
                <span className="text-[11px] text-slate-500">
                  Works hands-free on Chrome/Edge or Push-to-Talk on iPhone/Safari
                </span>
              </div>
              <div className="flex-1 overflow-y-auto py-4 space-y-3">
                {callTranscript.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-16">
                    Start a voice call to speak directly with AI — your live
                    conversation will appear here.
                  </p>
                ) : (
                  callTranscript.map((item) => (
                    <div
                      key={item.id}
                      className={
                        item.role === "user"
                          ? "flex justify-end"
                          : "flex justify-start"
                      }
                    >
                      <div
                        className={
                          item.role === "user"
                            ? "max-w-[82%] rounded-2xl bg-emerald-700 px-3.5 py-2.5 text-xs text-white"
                            : "max-w-[82%] rounded-2xl bg-slate-100 px-3.5 py-2.5 text-xs text-slate-900"
                        }
                      >
                        <div className="text-[10px] font-bold opacity-70 mb-0.5">
                          {item.role === "user" ? "You" : "AI Assistant"}
                        </div>
                        {item.text}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: AI IMAGE GENERATOR ==================== */}
        {activeTab === "images" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleGenerateImage}
              className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 h-fit"
            >
              <div className="flex items-center gap-2">
                <Wand2 className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  AI Image Generator
                </h2>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Describe your image *
                </label>
                <textarea
                  rows={4}
                  required
                  value={imgPrompt}
                  onChange={(e) => setImgPrompt(e.target.value)}
                  placeholder="e.g. A glowing 3D futuristic classroom in Lahore with holographic solar system, vibrant lighting..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  "Cute 3D robot teacher at chalkboard",
                  "Badshahi Mosque at golden sunset",
                  "Human heart labeled diagram",
                  "Modern emerald school emblem logo",
                ].map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setImgPrompt(idea)}
                    className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    + {idea}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Art Style
                  </label>
                  <select
                    value={imgStyle}
                    onChange={(e) => setImgStyle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold"
                  >
                    <option>Photorealistic</option>
                    <option>3D Pixar Cartoon</option>
                    <option>Anime</option>
                    <option>Educational Diagram</option>
                    <option>Oil Painting</option>
                    <option>Logo / Minimal Icon</option>
                    <option>Islamic Geometric Art</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Aspect Ratio
                  </label>
                  <select
                    value={imgRatio}
                    onChange={(e) => setImgRatio(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="1:1">1:1 Square</option>
                    <option value="16:9">16:9 Wide</option>
                    <option value="9:16">9:16 Portrait</option>
                    <option value="4:3">4:3 Standard</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={imgGenerating || !imgPrompt.trim()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 transition"
              >
                {imgGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Generating Image...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Generate Image
                  </>
                )}
              </button>
            </form>

            <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-extrabold text-slate-900 mb-3">
                Generated Images ({generatedImages.length})
              </h3>
              {generatedImages.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 p-14 text-center">
                  <ImageIcon className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-semibold text-slate-600">
                    Your AI-generated images will appear here
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Create diagrams for worksheets, school posters, logos, or
                    creative art in seconds.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {generatedImages.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 flex flex-col"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.dataUrl}
                        alt={item.prompt}
                        className="w-full aspect-square object-cover bg-white"
                      />
                      <div className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {item.prompt}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {item.style} • {item.aspectRatio}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void downloadImageAsPng(
                              item.dataUrl,
                              `ai-image-${item.id}.png`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 shrink-0"
                        >
                          <Download className="h-3.5 w-3.5" /> PNG
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: STICKERS & ANIMATED GIFS ==================== */}
        {activeTab === "stickers" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleGenerateCraft}
              className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 h-fit"
            >
              {/* Mode Toggle */}
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setCraftMode("sticker")}
                  className={
                    craftMode === "sticker"
                      ? "inline-flex items-center justify-center gap-1.5 rounded-lg bg-white py-2 text-xs font-extrabold text-emerald-800 shadow-2xs"
                      : "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-slate-600"
                  }
                >
                  <Sticker className="h-4 w-4" /> Sticker Maker
                </button>
                <button
                  type="button"
                  onClick={() => setCraftMode("gif")}
                  className={
                    craftMode === "gif"
                      ? "inline-flex items-center justify-center gap-1.5 rounded-lg bg-white py-2 text-xs font-extrabold text-purple-800 shadow-2xs"
                      : "inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-slate-600"
                  }
                >
                  <Film className="h-4 w-4" /> Animated GIF
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {craftMode === "sticker"
                    ? "What sticker do you want? *"
                    : "What animated GIF do you want? *"}
                </label>
                <textarea
                  rows={3}
                  required
                  value={craftPrompt}
                  onChange={(e) => setCraftPrompt(e.target.value)}
                  placeholder={
                    craftMode === "sticker"
                      ? "e.g. Happy golden star wearing graduation cap giving thumbs up"
                      : "e.g. Cute cat dancing with party confetti"
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(craftMode === "sticker"
                  ? [
                      "Cute owl teacher holding A+ trophy",
                      "Smiling chai cup with sunglasses",
                      "Golden star stamp with sparkles",
                      "Cute cat waving salam",
                    ]
                  : [
                      "Happy rocket blasting off",
                      "Cute puppy clapping paws",
                      "Glowing celebration fireworks heart",
                      "Dancing smiling sun",
                    ]
                ).map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => setCraftPrompt(idea)}
                    className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-purple-50 hover:text-purple-800"
                  >
                    + {idea}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Optional Bold Caption Overlay
                </label>
                <input
                  type="text"
                  maxLength={28}
                  value={craftCaption}
                  onChange={(e) => setCraftCaption(e.target.value)}
                  placeholder="e.g. SHABASH! / WELL DONE! / GOOD MORNING"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Style
                  </label>
                  <select
                    value={craftStyle}
                    onChange={(e) => setCraftStyle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold"
                  >
                    <option>Cute 3D Sticker</option>
                    <option>Vibrant Cartoon Vector</option>
                    <option>Kawaii Chibi Emoji</option>
                    <option>Teacher Gold Stamp</option>
                    <option>Funny Desi Reaction</option>
                  </select>
                </div>

                {craftMode === "gif" ? (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Animation Effect
                    </label>
                    <select
                      value={gifAnimStyle}
                      onChange={(e) =>
                        setGifAnimStyle(
                          e.target.value as
                            | "sprite"
                            | "bounce"
                            | "pulse"
                            | "wobble"
                            | "spin"
                            | "float"
                        )
                      }
                      className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-semibold"
                    >
                      <option value="bounce">Bounce Jump</option>
                      <option value="pulse">Heartbeat Pulse</option>
                      <option value="wobble">Happy Wobble</option>
                      <option value="float">Float + Sparkles</option>
                      <option value="spin">360 Spin</option>
                      <option value="sprite">AI 4-Frame Action Sheet</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex items-end pb-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={removeBg}
                        onChange={(e) => setRemoveBg(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      Transparent PNG
                    </label>
                  </div>
                )}
              </div>

              {craftMode === "gif" && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Animation Speed
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["slow", "normal", "fast"] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setGifSpeed(sp)}
                        className={
                          gifSpeed === sp
                            ? "rounded-lg bg-purple-700 py-1.5 text-xs font-bold text-white capitalize"
                            : "rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-600 capitalize"
                        }
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={craftGenerating || !craftPrompt.trim()}
                className={
                  craftMode === "sticker"
                    ? "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                    : "w-full inline-flex items-center justify-center gap-2 rounded-xl bg-purple-700 py-2.5 text-xs font-bold text-white hover:bg-purple-800 disabled:opacity-50"
                }
              >
                {craftGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {craftMode === "sticker"
                      ? "Creating Sticker..."
                      : "Building Animated .GIF..."}
                  </>
                ) : craftMode === "sticker" ? (
                  <>
                    <Sticker className="h-4 w-4" /> Create WhatsApp Sticker
                  </>
                ) : (
                  <>
                    <Film className="h-4 w-4" /> Create Animated GIF
                  </>
                )}
              </button>
            </form>

            {/* Preview & Download */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 flex flex-col items-center justify-center min-h-[420px]">
              {craftMode === "sticker" ? (
                stickerOutputUrl ? (
                  <div className="flex flex-col items-center gap-4">
                    <div
                      className="rounded-2xl border border-slate-200 p-4 shadow-inner"
                      style={{
                        backgroundImage:
                          "linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)",
                        backgroundSize: "16px 16px",
                        backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={stickerOutputUrl}
                        alt="Generated Sticker"
                        className="h-72 w-72 object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          stickerOutputUrl,
                          `bise-sticker-${Date.now()}.png`
                        )
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 shadow-sm"
                    >
                      <Download className="h-4 w-4" /> Download 512x512 Sticker
                      (PNG)
                    </button>
                  </div>
                ) : (
                  <div className="text-center max-w-xs">
                    <Sticker className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-sm font-bold text-slate-700">
                      WhatsApp-Ready Die-Cut Stickers
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Describe any sticker, add an optional bold caption, and
                      download a crisp 512x512 transparent PNG.
                    </p>
                  </div>
                )
              ) : gifOutputUrl ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="rounded-2xl border border-purple-200 bg-slate-50 p-3 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={gifOutputUrl}
                      alt="Generated Animated GIF"
                      className="h-72 w-72 rounded-xl object-contain bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      triggerDownload(
                        gifOutputUrl,
                        `bise-animated-${Date.now()}.gif`
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-purple-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-purple-800 shadow-sm"
                  >
                    <Download className="h-4 w-4" /> Download Animated .GIF
                  </button>
                </div>
              ) : (
                <div className="text-center max-w-xs">
                  <Film className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-sm font-bold text-slate-700">
                    Real Looping Animated .GIF Creator
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Choose an animation effect or 4-frame AI sprite sheet and
                    download a real looping .GIF for WhatsApp &amp; social
                    media.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
      <div className="pb-16 lg:pb-0">
        <LegalFooter compact />
      </div>
      <MobileBottomNav
        isAdmin={isAdmin}
        showAiServices={services.aiHubEnabled}
      />
    </div>
  );
}

