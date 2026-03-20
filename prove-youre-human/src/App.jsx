import { useState, useEffect, useRef, useCallback } from "react";
import "./App.css";

const ROUND1_PROMPTS = [
  {
    title: "What is your biggest regret in life?",
    subtitle: "Be painfully specific. Generic sadness is suspicious.",
    placeholder: "Pour your soul into this box...",
  },
  {
    title: "Confess a tiny lie you still feel weird about.",
    subtitle: "The pettier, the more human.",
    placeholder: "Confess the dumb thing...",
  },
  {
    title: "Describe a moment you overreacted for no reason.",
    subtitle: "Emotional instability is excellent proof of humanity.",
    placeholder: "Relive your chaos...",
  },
  {
    title: "What memory makes you cringe at 2 AM?",
    subtitle: "We need second-hand embarrassment energy.",
    placeholder: "Type the cursed memory...",
  },
];

const ROUND2_PROMPTS = [
  {
    title: "Say something completely pointless.",
    subtitle: "No jokes. No meaning. No hidden agenda. Just noise.",
    placeholder: "Embrace the void...",
  },
  {
    title: "Write a sentence that sounds important but means nothing.",
    subtitle: "Corporate nonsense is allowed. Clarity is not.",
    placeholder: "Synergize the meaningless...",
  },
  {
    title: "Invent a fake rule for imaginary furniture.",
    subtitle: "It must be useless and unnecessary.",
    placeholder: "Regulate the invisible couch...",
  },
  {
    title: "Describe a dream that was 95% static.",
    subtitle: "Confusion is ideal.",
    placeholder: "Narrate the nonsense...",
  },
];

const ROUND3_CHAOS_EVENTS = [
  {
    type: "tiny-brush",
    label: "CHAOS: Tiny Brush Mode (6s)",
    durationMs: 6000,
  },
  {
    type: "fat-brush",
    label: "CHAOS: Thick Brush Mode (6s)",
    durationMs: 6000,
  },
  { type: "shake", label: "CHAOS: Earthquake Canvas (5s)", durationMs: 5000 },
  {
    type: "rainbow",
    label: "CHAOS: Unstable Ink Color (6s)",
    durationMs: 6000,
  },
];

const START_DIRECTLY_AT_ROUND3 = false;

function pickRandomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function fallbackRound1Judge(input, promptTitle) {
  const text = input.trim();
  const lower = text.toLowerCase();
  const emotionalSignals = [
    "sorry",
    "regret",
    "ashamed",
    "embarrassed",
    "guilty",
    "cringe",
    "cry",
    "broke",
    "hurt",
  ];
  const emotionalHits = emotionalSignals.filter((word) =>
    lower.includes(word),
  ).length;
  const sentenceCount = text.split(/[.!?]+/).filter(Boolean).length;
  const score = Math.min(
    92,
    45 + emotionalHits * 9 + sentenceCount * 4 + Math.floor(text.length / 18),
  );
  const pass = text.length >= 40 && (emotionalHits > 0 || sentenceCount >= 2);

  return {
    result: pass ? "PASS" : "FAIL",
    humanity_score: pass ? score : 31,
    roast: pass
      ? `Emergency judge accepted your "${promptTitle}" confession. You sound gloriously imperfect.`
      : "Your confession felt emotionally undercooked. Add mess, detail, and regret.",
    verdict: pass ? "HUMANITY LIKELY" : "SUSPICIOUSLY COMPOSED",
  };
}

function fallbackRound2Judge(input) {
  const text = input.trim();
  const lower = text.toLowerCase();
  const blocked = /haha|joke|funny|meaning|philosophy|quote|life advice|deep/;
  const words = text.split(/\s+/).filter(Boolean);
  const uniqueRatio = words.length
    ? new Set(words.map((word) => word.toLowerCase())).size / words.length
    : 0;
  const pass = text.length >= 20 && !blocked.test(lower) && uniqueRatio >= 0.6;

  return {
    result: pass ? "PASS" : "FAIL",
    humanity_score: pass
      ? Math.min(
          89,
          60 + Math.floor(uniqueRatio * 20) + Math.floor(text.length / 20),
        )
      : 29,
    roast: pass
      ? "Utterly unhelpful and magnificently pointless. This is premium human noise."
      : "I detected intent. Pointlessness requires chaos, not strategy.",
    verdict: pass ? "MEANINGLESSNESS VERIFIED" : "PURPOSE DETECTED",
  };
}

function sanitizeRoastText(text) {
  const roast = String(text || "").trim();
  const blockedPatterns = [
    /\b(kill|killed|killing|murder|stab|shoot|assault|abuse)\b/i,
    /\b(suicide|self[-\s]?harm|harm yourself|end your life)\b/i,
    /\b(rape|sexual assault|molest)\b/i,
    /\b(robbery|bomb|terror)\b/i,
  ];

  if (!roast)
    return "Our judge glitched and forgot the roast. That's... human.";
  if (blockedPatterns.some((pattern) => pattern.test(roast))) {
    return "Safety filter activated: your humanity was verified without spicy violence.";
  }
  return roast;
}

// Typewriter component for AI responses
function TypewriterText({ text, speed = 25, onComplete }) {
  const [displayText, setDisplayText] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showCursor, setShowCursor] = useState(true);

  useEffect(() => {
    if (currentIndex < text.length) {
      const timer = setTimeout(() => {
        setDisplayText((prev) => prev + text[currentIndex]);
        setCurrentIndex((prev) => prev + 1);
      }, speed);
      return () => clearTimeout(timer);
    } else if (onComplete) {
      onComplete();
    }
  }, [currentIndex, text, speed, onComplete]);

  useEffect(() => {
    const cursorTimer = setInterval(() => {
      setShowCursor((prev) => !prev);
    }, 500);
    return () => clearInterval(cursorTimer);
  }, []);

  return (
    <span>
      {displayText}
      {currentIndex < text.length && (
        <span className={`${showCursor ? "opacity-100" : "opacity-0"}`}>|</span>
      )}
    </span>
  );
}

// Loading dots animation
function LoadingDots() {
  const [dots, setDots] = useState("");

  useEffect(() => {
    const timer = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 400);
    return () => clearInterval(timer);
  }, []);

  return <span>{dots}</span>;
}

function App() {
  // App state
  const [currentScreen, setCurrentScreen] = useState("landing");
  const geminiApiKey = import.meta.env.VITE_GEMINI_API_KEY || "";
  const [scores, setScores] = useState({
    round1: null,
    round2: null,
    round3: null,
  });
  const [roasts, setRoasts] = useState({ round1: "", round2: "", round3: "" });
  const [isLoading, setIsLoading] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [submitUnlocked, setSubmitUnlocked] = useState(false);
  const [error, setError] = useState("");

  // Round 1 & 2 state
  const [userInput, setUserInput] = useState("");
  const [currentRoast, setCurrentRoast] = useState("");
  const [currentScore, setCurrentScore] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [passed, setPassed] = useState(false);
  const [round1Prompt, setRound1Prompt] = useState(ROUND1_PROMPTS[0]);
  const [round2Prompt, setRound2Prompt] = useState(ROUND2_PROMPTS[0]);
  const [round2Mode, setRound2Mode] = useState("text");
  const [micStatus, setMicStatus] = useState("idle");
  const [micPeak, setMicPeak] = useState(0);
  const [micBurstProgress, setMicBurstProgress] = useState(0);
  const [micPassed, setMicPassed] = useState(false);
  const [micError, setMicError] = useState("");
  const [animatedFinalScore, setAnimatedFinalScore] = useState(0);
  const [showVerdictDetails, setShowVerdictDetails] = useState(false);

  // Round 3 canvas state
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [strokeCount, setStrokeCount] = useState(0);
  const [round3Timer, setRound3Timer] = useState(90);
  const [canSubmitDrawing, setCanSubmitDrawing] = useState(false);
  const [chaosLabel, setChaosLabel] = useState("");
  const [brushWidth, setBrushWidth] = useState(3);
  const [isRainbowInk, setIsRainbowInk] = useState(false);
  const [canvasShake, setCanvasShake] = useState(false);

  // Timer refs
  const timerRef = useRef(null);
  const round3TimerRef = useRef(null);
  const chaosIntervalRef = useRef(null);
  const chaosTimeoutRef = useRef(null);
  const micStreamRef = useRef(null);
  const micAudioContextRef = useRef(null);
  const micAnalyserRef = useRef(null);
  const micAnimationRef = useRef(null);
  const micBurstMsRef = useRef(0);
  const micLastFrameRef = useRef(null);

  // Round timer logic
  useEffect(() => {
    if (
      (currentScreen === "round1" || currentScreen === "round2") &&
      !showResult &&
      !isLoading
    ) {
      const minTime = currentScreen === "round1" ? 20 : 15;
      timerRef.current = setInterval(() => {
        setTimeElapsed((prev) => {
          const newTime = prev + 1;
          if (newTime >= minTime) {
            setSubmitUnlocked(true);
          }
          return newTime;
        });
      }, 1000);
      return () => clearInterval(timerRef.current);
    }
  }, [currentScreen, showResult, isLoading]);

  // Round 3 canvas timer
  useEffect(() => {
    if (currentScreen === "round3" && !showResult && !isLoading) {
      round3TimerRef.current = setInterval(() => {
        setRound3Timer((prev) => {
          if (prev <= 1) {
            clearInterval(round3TimerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(round3TimerRef.current);
    }
  }, [currentScreen, showResult, isLoading]);

  // Check if drawing can be submitted
  useEffect(() => {
    if (currentScreen === "round3") {
      setCanSubmitDrawing(hasDrawn);
    }
  }, [hasDrawn, currentScreen]);

  // Reset round state
  const resetRoundState = useCallback(() => {
    setUserInput("");
    setCurrentRoast("");
    setCurrentScore(null);
    setShowResult(false);
    setPassed(false);
    setTimeElapsed(0);
    setSubmitUnlocked(false);
    setError("");
    setIsLoading(false);
  }, []);

  const stopMicCapture = useCallback(() => {
    if (micAnimationRef.current) {
      cancelAnimationFrame(micAnimationRef.current);
      micAnimationRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }

    if (micAudioContextRef.current) {
      micAudioContextRef.current.close().catch(() => {});
      micAudioContextRef.current = null;
    }

    micAnalyserRef.current = null;
    micBurstMsRef.current = 0;
    micLastFrameRef.current = null;
    setMicPeak(0);
    setMicBurstProgress(0);
  }, []);

  const startMicCapture = useCallback(async () => {
    if (micPassed || micStatus === "requesting" || micStatus === "listening") {
      return;
    }

    setMicError("");
    setMicStatus("requesting");
    stopMicCapture();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioContext = new AudioCtx();
      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.15;
      source.connect(analyser);

      micStreamRef.current = stream;
      micAudioContextRef.current = audioContext;
      micAnalyserRef.current = analyser;
      setMicStatus("listening");

      const buffer = new Uint8Array(analyser.fftSize);
      const requiredBurstMs = 650;
      const threshold = 0.075;

      const tick = (timestamp) => {
        analyser.getByteTimeDomainData(buffer);

        let sumSquares = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          const normalized = (buffer[i] - 128) / 128;
          sumSquares += normalized * normalized;
        }
        const rms = Math.sqrt(sumSquares / buffer.length);
        const intensity = Math.min(1, rms * 12);

        setMicPeak((prev) => prev * 0.45 + intensity * 0.55);

        const lastTime = micLastFrameRef.current || timestamp;
        const deltaMs = Math.min(80, Math.max(0, timestamp - lastTime));
        micLastFrameRef.current = timestamp;

        if (intensity >= threshold) {
          micBurstMsRef.current = Math.min(
            requiredBurstMs,
            micBurstMsRef.current + deltaMs,
          );
        } else {
          micBurstMsRef.current = Math.max(
            0,
            micBurstMsRef.current - deltaMs * 0.8,
          );
        }

        const progress = Math.round(
          (micBurstMsRef.current / requiredBurstMs) * 100,
        );
        setMicBurstProgress(progress);

        if (micBurstMsRef.current >= requiredBurstMs) {
          setMicPassed(true);
          setMicStatus("passed");
          stopMicCapture();
          return;
        }

        micAnimationRef.current = requestAnimationFrame(tick);
      };

      micAnimationRef.current = requestAnimationFrame(tick);
    } catch {
      setMicStatus("error");
      setMicError(
        "Microphone access blocked. Allow mic to unlock this round, or use the demo failsafe.",
      );
      stopMicCapture();
    }
  }, [micPassed, micStatus, stopMicCapture]);

  useEffect(() => {
    if (currentScreen !== "round2") {
      stopMicCapture();
    }
  }, [currentScreen, stopMicCapture]);

  useEffect(() => () => stopMicCapture(), [stopMicCapture]);

  // Start a round
  const startRound = useCallback(
    (round) => {
      resetRoundState();
      setCurrentScreen(round);
      if (round !== "round2") {
        stopMicCapture();
        setMicStatus("idle");
        setMicPassed(false);
        setMicError("");
      }
      if (round === "round3") {
        setRound3Timer(90);
        setHasDrawn(false);
        setStrokeCount(0);
        setCanSubmitDrawing(false);
        setChaosLabel("");
        setBrushWidth(3);
        setIsRainbowInk(false);
        setCanvasShake(false);
      }
      if (round === "round1") {
        setRound1Prompt(pickRandomItem(ROUND1_PROMPTS));
      }
      if (round === "round2") {
        setRound2Prompt(pickRandomItem(ROUND2_PROMPTS));
        setRound2Mode("text");
        setMicStatus("idle");
        setMicPeak(0);
        setMicBurstProgress(0);
        setMicPassed(false);
        setMicError("");
      }
    },
    [resetRoundState, stopMicCapture],
  );

  const resolveGeminiModel = useCallback(async () => {
    const candidates = [
      "gemini-2.5-flash",
      "gemini-2.0-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash-lite",
    ];

    try {
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models",
        {
          headers: {
            "x-goog-api-key": geminiApiKey,
          },
        },
      );

      if (!response.ok) {
        return candidates[0];
      }

      const data = await response.json();
      const models = Array.isArray(data?.models) ? data.models : [];
      const available = models
        .filter((model) =>
          model?.supportedGenerationMethods?.includes("generateContent"),
        )
        .map((model) => (model?.name || "").replace(/^models\//, ""))
        .filter(Boolean);

      const candidateMatch = candidates.find((candidate) =>
        available.includes(candidate),
      );
      if (candidateMatch) return candidateMatch;

      const geminiFallback = available.find((name) =>
        name.startsWith("gemini-"),
      );
      if (geminiFallback) return geminiFallback;

      throw new Error(
        "No Gemini generateContent model is available for this API key.",
      );
    } catch (err) {
      if (err instanceof Error) throw err;
      return candidates[0];
    }
  }, [geminiApiKey]);

  const parseGeminiJSON = useCallback((rawText) => {
    const trimmed = (rawText || "").trim();
    const noFence = trimmed
      .replace(/^```json/i, "")
      .replace(/^```/, "")
      .replace(/```$/, "")
      .trim();

    try {
      return JSON.parse(noFence);
    } catch {
      const objectMatch = noFence.match(/\{[\s\S]*\}/);
      if (!objectMatch) {
        throw new Error("Gemini returned a non-JSON response.");
      }
      return JSON.parse(objectMatch[0]);
    }
  }, []);

  // API call to Gemini
  const callGeminiAPI = useCallback(
    async (systemPrompt, userMessage, isVision = false, imageData = null) => {
      const model = await resolveGeminiModel();
      const parts = [{ text: userMessage }];

      if (isVision && imageData) {
        const [prefix, base64Data] = imageData.split(",");
        const mimeTypeMatch = prefix?.match(/data:(.*?);base64/);
        const mimeType = mimeTypeMatch?.[1] || "image/png";
        parts.unshift({
          inline_data: {
            mime_type: mimeType,
            data: base64Data,
          },
        });
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiApiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: [
              {
                role: "user",
                parts,
              },
            ],
            generationConfig: {
              temperature: 0.8,
              maxOutputTokens: 300,
              responseMimeType: "application/json",
            },
          }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        const detail =
          errorData?.error?.message ||
          errorData?.detail ||
          `API error: ${response.status}`;
        throw new Error(detail);
      }

      const data = await response.json();
      const rawText =
        data?.candidates?.[0]?.content?.parts
          ?.map((part) => part?.text)
          .filter(Boolean)
          .join("\n") || "";

      if (!rawText) {
        throw new Error("Gemini returned an empty response.");
      }

      return parseGeminiJSON(rawText);
    },
    [geminiApiKey, parseGeminiJSON, resolveGeminiModel],
  );

  // Submit Round 1
  const submitRound1 = useCallback(async () => {
    if (userInput.length < 40 || !submitUnlocked) return;

    setIsLoading(true);
    setError("");

    const systemPrompt = `You are a deeply suspicious CAPTCHA security system judging whether a human or robot wrote this response.

Rules:
- Too short or vague = FAIL
- Too perfect, logical, or structured = FAIL  
- Grammatically flawless with no emotion = FAIL
- Messy, emotional, rambling, slightly off-topic = PASS
- Sounds like a therapy session gone wrong = PASS

Respond ONLY in this JSON format, nothing else:
{
  "result": "PASS" or "FAIL",
  "humanity_score": (integer 0-100),
  "roast": "(1-2 sentences, sarcastic, under 30 words)",
  "verdict": "(one dramatic short line)"
}`;

    try {
      const result = await callGeminiAPI(
        systemPrompt,
        `Prompt: ${round1Prompt.title}\nResponse: ${userInput}`,
      );
      const safeRoast = sanitizeRoastText(result.roast);
      setCurrentRoast(safeRoast);
      setCurrentScore(result.humanity_score);
      setPassed(result.result === "PASS");
      setShowResult(true);

      if (result.result === "PASS") {
        setScores((prev) => ({ ...prev, round1: result.humanity_score }));
        setRoasts((prev) => ({ ...prev, round1: safeRoast }));
        setTimeout(() => startRound("round2"), 2000);
      }
    } catch {
      const fallback = fallbackRound1Judge(userInput, round1Prompt.title);
      const safeRoast = sanitizeRoastText(fallback.roast);
      setCurrentRoast(safeRoast);
      setCurrentScore(fallback.humanity_score);
      setPassed(fallback.result === "PASS");
      setShowResult(true);
      setError("AI judge timed out. Emergency human detector engaged.");

      if (fallback.result === "PASS") {
        setScores((prev) => ({ ...prev, round1: fallback.humanity_score }));
        setRoasts((prev) => ({ ...prev, round1: safeRoast }));
        setTimeout(() => startRound("round2"), 2000);
      }
    } finally {
      setIsLoading(false);
    }
  }, [
    callGeminiAPI,
    round1Prompt.title,
    startRound,
    submitUnlocked,
    userInput,
  ]);

  // Submit Round 2
  const submitRound2 = useCallback(async () => {
    const round2Ready =
      round2Mode === "text" ? userInput.length >= 20 : micPassed;
    if (!round2Ready || !submitUnlocked) return;

    setIsLoading(true);
    setError("");

    const systemPrompt = `You are a CAPTCHA judge evaluating true pointlessness.

Rules:
- Trying to be funny = FAIL (purpose detected)
- Philosophical nonsense = FAIL (too meaningful)
- Famous quotes or references = FAIL
- Genuinely random, incoherent, no detectable goal = PASS
- If you cannot determine what they were thinking = PASS

This is the hardest round. True pointlessness is rare.

Respond ONLY in this JSON format:
{
  "result": "PASS" or "FAIL",
  "humanity_score": (integer 0-100),
  "roast": "(point out exactly why it failed or reluctantly accept it, under 30 words)",
  "verdict": "(one dramatic short line)"
}`;

    try {
      const responseText =
        round2Mode === "text"
          ? userInput
          : "[User chose scream verification and passed the audio chaos check.]";
      const result = await callGeminiAPI(
        systemPrompt,
        `Prompt: ${round2Prompt.title}\nMode: ${round2Mode}\nResponse: ${responseText}`,
      );
      const safeRoast = sanitizeRoastText(result.roast);
      setCurrentRoast(safeRoast);
      setCurrentScore(result.humanity_score);
      setPassed(result.result === "PASS");
      setShowResult(true);

      if (result.result === "PASS") {
        setScores((prev) => ({ ...prev, round2: result.humanity_score }));
        setRoasts((prev) => ({ ...prev, round2: safeRoast }));
        setTimeout(() => startRound("round3"), 2000);
      }
    } catch {
      const fallback =
        round2Mode === "scream"
          ? {
              result: "PASS",
              humanity_score: 74,
              roast:
                "You solved pointlessness with raw noise instead of language. Chaotic, loud, and deeply human.",
              verdict: "AUDIO CHAOS VERIFIED",
            }
          : fallbackRound2Judge(userInput);
      const safeRoast = sanitizeRoastText(fallback.roast);
      setCurrentRoast(safeRoast);
      setCurrentScore(fallback.humanity_score);
      setPassed(fallback.result === "PASS");
      setShowResult(true);
      setError("AI judge timed out. Emergency absurdity detector engaged.");

      if (fallback.result === "PASS") {
        setScores((prev) => ({ ...prev, round2: fallback.humanity_score }));
        setRoasts((prev) => ({ ...prev, round2: safeRoast }));
        setTimeout(() => startRound("round3"), 2000);
      }
    } finally {
      setIsLoading(false);
    }
  }, [
    callGeminiAPI,
    micPassed,
    round2Mode,
    round2Prompt.title,
    startRound,
    submitUnlocked,
    userInput,
  ]);

  // Canvas drawing handlers
  const getCanvasCoordinates = useCallback((e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    if (e.touches) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }, []);

  const startDrawing = useCallback(
    (e) => {
      e.preventDefault();
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      const coords = getCanvasCoordinates(e);

      ctx.beginPath();
      ctx.moveTo(coords.x, coords.y);
      setIsDrawing(true);
      setHasDrawn(true);
      setStrokeCount((prev) => prev + 1);
    },
    [getCanvasCoordinates],
  );

  const draw = useCallback(
    (e) => {
      if (!isDrawing) return;
      e.preventDefault();

      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      const coords = getCanvasCoordinates(e);

      ctx.lineTo(coords.x, coords.y);
      ctx.strokeStyle = isRainbowInk
        ? `hsl(${Math.floor(Math.random() * 360)}deg 90% 65%)`
        : "#ffffff";
      ctx.lineWidth = brushWidth;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    },
    [brushWidth, getCanvasCoordinates, isDrawing, isRainbowInk],
  );

  const stopDrawing = useCallback(() => {
    setIsDrawing(false);
  }, []);

  const triggerRound3Chaos = useCallback(() => {
    const event = pickRandomItem(ROUND3_CHAOS_EVENTS);
    setChaosLabel(event.label);

    if (event.type === "tiny-brush") setBrushWidth(1);
    if (event.type === "fat-brush") setBrushWidth(7);
    if (event.type === "shake") setCanvasShake(true);
    if (event.type === "rainbow") setIsRainbowInk(true);

    clearTimeout(chaosTimeoutRef.current);
    chaosTimeoutRef.current = setTimeout(() => {
      setChaosLabel("");
      setBrushWidth(3);
      setCanvasShake(false);
      setIsRainbowInk(false);
    }, event.durationMs);
  }, []);

  // Initialize canvas
  useEffect(() => {
    if (currentScreen === "round3" && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [currentScreen]);

  useEffect(() => {
    if (currentScreen === "round3" && !showResult && !isLoading) {
      chaosIntervalRef.current = setInterval(() => {
        triggerRound3Chaos();
      }, 12000);

      return () => {
        clearInterval(chaosIntervalRef.current);
        clearTimeout(chaosTimeoutRef.current);
      };
    }

    return undefined;
  }, [currentScreen, isLoading, showResult, triggerRound3Chaos]);

  const calculateDrawingCoverage = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext("2d");
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let nonBlackPixels = 0;

    for (let i = 0; i < data.length; i += 4) {
      const brightness = data[i] + data[i + 1] + data[i + 2];
      if (brightness > 30) nonBlackPixels += 1;
    }

    return (nonBlackPixels / (canvas.width * canvas.height)) * 100;
  }, []);

  const getRound3FallbackResult = useCallback(
    (coveragePercent, timeUsed, currentStrokeCount) => {
      if (coveragePercent < 0.6 || currentStrokeCount < 2) {
        return {
          result: "FAIL",
          humanity_score: 16,
          roast:
            "You submitted a minimalist incident, not a house. Add more lines before calling this architecture.",
          verdict: "INSUFFICIENT HUMAN EFFORT DETECTED",
        };
      }

      if (coveragePercent < 1.2 || currentStrokeCount < 3) {
        return {
          result: "FAIL",
          humanity_score: 28,
          roast:
            "This looks like a confused symbol, not a childhood home. Commit to walls, roof, or emotional chaos.",
          verdict: "HUMANITY EVIDENCE TOO WEAK",
        };
      }

      if (coveragePercent < 4.0) {
        return {
          result: "PASS",
          humanity_score: 61,
          roast:
            "Architecturally cursed, emotionally sincere. Barely acceptable, but undeniably human.",
          verdict: "HUMANITY ACCEPTED WITH CONCERNS",
        };
      }

      const scoreBoost = Math.min(25, Math.floor(timeUsed / 3));
      return {
        result: "PASS",
        humanity_score: Math.min(95, 70 + scoreBoost),
        roast:
          "Chaotic perspective, inconsistent lines, absolutely no ruler in sight. Beautifully human disaster.",
        verdict: "DISTURBINGLY HUMAN",
      };
    },
    [],
  );

  // Submit Round 3 (Drawing)
  const submitRound3 = useCallback(async () => {
    if (!canSubmitDrawing) return;

    setIsLoading(true);
    setError("");
    clearInterval(round3TimerRef.current);

    const canvas = canvasRef.current;
    const imageData = canvas.toDataURL("image/png");
    const coveragePercent = calculateDrawingCoverage();
    const timeUsed = 90 - round3Timer;

    // Hard gate so tiny doodles do not pass even if model is lenient.
    if (coveragePercent < 0.6 || strokeCount < 2) {
      const instantFail = getRound3FallbackResult(
        coveragePercent,
        timeUsed,
        strokeCount,
      );
      const safeRoast = sanitizeRoastText(instantFail.roast);
      setCurrentRoast(safeRoast);
      setCurrentScore(instantFail.humanity_score);
      setPassed(false);
      setShowResult(true);
      setIsLoading(false);
      setTimeout(() => startRound("round1"), 2000);
      return;
    }

    const systemPrompt = `You are a CAPTCHA judge and harsh art critic analyzing a hand-drawn sketch of someone's childhood home.

Rules:
- Completely blank canvas = FAIL
- Suspiciously perfect or geometric = FAIL
- Genuine attempt with human imperfection = PASS
- Chaotic but recognizable as a building = PASS
- Abstract but shows real effort = PASS

Roast the drawing specifically — comment on what you see or don't see. Be like an art critic who has given up on humanity.

Respond ONLY in this JSON format:
{
  "result": "PASS" or "FAIL",
  "humanity_score": (integer 0-100),
  "roast": "(specific roast of the drawing, 2 sentences, under 40 words)",
  "verdict": "(one dramatic short line)"
}`;

    try {
      const result = await callGeminiAPI(
        systemPrompt,
        `Judge this drawing of a childhood home. Coverage: ${coveragePercent.toFixed(2)}%. Time used: ${timeUsed}s. Stroke count: ${strokeCount}.`,
        true,
        imageData,
      );
      const safeRoast = sanitizeRoastText(result.roast);
      setCurrentRoast(safeRoast);
      setCurrentScore(result.humanity_score);
      setPassed(result.result === "PASS");
      setShowResult(true);

      // Mercy pass: if model is harsh but drawing clearly has human effort, allow progress.
      const effortLooksHuman = coveragePercent >= 2.2 && strokeCount >= 5;

      if (result.result === "PASS" || effortLooksHuman) {
        const finalScore = effortLooksHuman
          ? Math.max(62, result.humanity_score || 62)
          : result.humanity_score;
        const finalRoast = effortLooksHuman
          ? "Model was too strict, but your drawing clearly shows effort. Humanity accepted under protest."
          : safeRoast;
        setScores((prev) => ({ ...prev, round3: finalScore }));
        setRoasts((prev) => ({ ...prev, round3: finalRoast }));
        setCurrentRoast(finalRoast);
        setCurrentScore(finalScore);
        setPassed(true);
        setTimeout(() => setCurrentScreen("verdict"), 2000);
      } else {
        // FAIL → restart from round 1
        setTimeout(() => startRound("round1"), 2000);
      }
    } catch {
      // Fallback judge keeps Round 3 playable even if vision model access fails.
      const fallback = getRound3FallbackResult(
        coveragePercent,
        timeUsed,
        strokeCount,
      );
      const safeRoast = sanitizeRoastText(fallback.roast);
      setCurrentRoast(safeRoast);
      setCurrentScore(fallback.humanity_score);
      setPassed(fallback.result === "PASS");
      setShowResult(true);

      if (fallback.result === "PASS") {
        setScores((prev) => ({ ...prev, round3: fallback.humanity_score }));
        setRoasts((prev) => ({ ...prev, round3: safeRoast }));
        setTimeout(() => setCurrentScreen("verdict"), 2000);
      } else {
        setTimeout(() => startRound("round1"), 2000);
      }
    } finally {
      setIsLoading(false);
    }
  }, [
    canSubmitDrawing,
    calculateDrawingCoverage,
    callGeminiAPI,
    getRound3FallbackResult,
    round3Timer,
    strokeCount,
    startRound,
  ]);

  // Calculate final score
  const finalScore =
    scores.round1 && scores.round2 && scores.round3
      ? Math.round((scores.round1 + scores.round2 + scores.round3) / 3)
      : 0;

  useEffect(() => {
    if (currentScreen !== "verdict") return;

    setAnimatedFinalScore(0);
    setShowVerdictDetails(false);

    let displayScore = 0;
    const step = Math.max(1, Math.ceil(finalScore / 24));
    const timer = setInterval(() => {
      displayScore = Math.min(finalScore, displayScore + step);
      setAnimatedFinalScore(displayScore);
      if (displayScore >= finalScore) {
        clearInterval(timer);
        setTimeout(() => setShowVerdictDetails(true), 420);
      }
    }, 45);

    return () => clearInterval(timer);
  }, [currentScreen, finalScore]);

  // Get verdict based on score
  const getVerdict = (score) => {
    if (score >= 80)
      return "Disturbingly human. We're sorry you had to go through this.";
    if (score >= 60) return "Mostly human. We'll allow it. Probably.";
    if (score >= 40) return "Questionable. We are watching you.";
    return "Our systems are confused. That's oddly impressive. Enter anyway.";
  };

  // Landing Screen
  if (currentScreen === "landing") {
    return (
      <div className='min-h-screen bg-black text-white font-mono flex flex-col items-center justify-center p-4'>
        <div className='max-w-md w-full space-y-6 md:space-y-7'>
          <div className='bg-gray-900/80 border border-gray-800 rounded p-4 space-y-3'>
            <p className='text-xs text-gray-400 uppercase tracking-wider'>
              How This CAPTCHA Works
            </p>
            <div className='space-y-2 text-sm text-gray-300'>
              <p>1. Round 1: Emotional check (write a messy confession).</p>
              <p>
                2. Round 2: Pointlessness check (choose text or scream mode).
              </p>
              <p>3. Round 3: Chaos drawing check (draw your childhood home).</p>
              <p>4. Final verdict: AI + fallback judges score your humanity.</p>
            </div>
            <p className='text-[11px] text-gray-500'>
              Satire project. Please avoid real personal, harmful, or illegal
              details.
            </p>
          </div>

          <div className='text-center space-y-3'>
            <h1 className='text-2xl md:text-3xl font-bold tracking-tight'>
              CAPTCHA VERIFICATION REQUIRED
            </h1>
            <p className='text-gray-400 text-sm'>
              We suspect you may be a robot.
            </p>
          </div>

          <button
            onClick={() =>
              startRound(START_DIRECTLY_AT_ROUND3 ? "round3" : "round1")
            }
            className='w-full bg-white text-black font-mono font-bold py-4 px-6 rounded hover:bg-gray-200 transition-colors uppercase tracking-wider'>
            {START_DIRECTLY_AT_ROUND3
              ? "BEGIN FROM ROUND 3 (TEST MODE)"
              : "BEGIN VERIFICATION"}
          </button>

          <p className='text-xs text-gray-600 text-center leading-relaxed'>
            By continuing, you agree to question your own humanity. We are not
            responsible for any existential crises.
          </p>
          <p className='text-[11px] text-amber-300/80 text-center leading-relaxed'>
            Safety note: keep submissions fictional and avoid real self-harm,
            violence, or illegal confession details.
          </p>
        </div>
      </div>
    );
  }

  // Round 1: The Regret
  if (currentScreen === "round1") {
    const minTime = 20;
    const timeRemaining = Math.max(0, minTime - timeElapsed);

    return (
      <div
        className={`min-h-screen bg-black text-white font-mono flex flex-col items-center justify-center p-4 transition-colors duration-300 ${passed ? "bg-green-900/20" : ""} ${showResult && !passed ? "bg-red-900/20" : ""}`}>
        <div className='max-w-2xl w-full space-y-8'>
          <div className='text-center space-y-2'>
            <p className='text-gray-500 text-sm uppercase tracking-wider'>
              ROUND 1 OF 3 — EMOTIONAL VERIFICATION
            </p>
            <h2 className='text-xl md:text-2xl font-bold'>
              {round1Prompt.title}
            </h2>
            <p className='text-gray-400 text-sm'>{round1Prompt.subtitle}</p>
          </div>

          {isLoading ? (
            <div className='text-center space-y-4 py-12'>
              <p className='text-gray-400'>
                Analyzing your humanity
                <LoadingDots />
              </p>
              <p className='text-xs text-gray-600'>
                Consulting the machines...
              </p>
            </div>
          ) : showResult ? (
            <div className='space-y-6'>
              <div className='bg-gray-900 border border-gray-800 rounded p-6 space-y-4'>
                <div className='flex justify-between items-center'>
                  <span className='text-gray-500 text-sm'>Humanity Score</span>
                  <span
                    className={`text-2xl font-bold ${passed ? "text-green-400" : "text-red-400"}`}>
                    {currentScore}%
                  </span>
                </div>
                <div className='border-t border-gray-800 pt-4'>
                  <p className='text-gray-300 italic'>
                    "<TypewriterText text={currentRoast} />"
                  </p>
                </div>
              </div>

              {!passed && (
                <button
                  onClick={() => startRound("round1")}
                  className='w-full bg-red-900/50 border border-red-700 text-white font-mono font-bold py-4 px-6 rounded hover:bg-red-900/70 transition-colors uppercase tracking-wider'>
                  TRY AGAIN
                </button>
              )}

              {passed && (
                <p className='text-center text-gray-500 text-sm'>
                  Proceeding to next phase of suffering...
                </p>
              )}
            </div>
          ) : (
            <div className='space-y-4'>
              <textarea
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                className='w-full h-48 bg-gray-900 border border-gray-700 rounded p-4 text-white font-mono focus:outline-none focus:border-gray-500 transition-colors resize-none'
                placeholder={round1Prompt.placeholder}
              />

              <div className='flex justify-between items-center text-sm'>
                <span className='text-gray-500'>
                  {userInput.length}/40 characters minimum
                </span>
                {!submitUnlocked && (
                  <span className='text-yellow-500'>
                    Thinking too fast is suspicious. Wait {timeRemaining}s
                  </span>
                )}
              </div>

              {error && (
                <div className='bg-red-900/30 border border-red-700 rounded p-4 text-red-300 text-sm'>
                  {error}
                </div>
              )}

              <button
                onClick={submitRound1}
                disabled={userInput.length < 40 || !submitUnlocked || isLoading}
                className={`w-full font-mono font-bold py-4 px-6 rounded uppercase tracking-wider transition-colors ${
                  userInput.length >= 40 && submitUnlocked
                    ? "bg-white text-black hover:bg-gray-200"
                    : "bg-gray-800 text-gray-500 cursor-not-allowed"
                }`}>
                {!submitUnlocked
                  ? `WAIT ${timeRemaining}S`
                  : "SUBMIT YOUR REGRET"}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Round 2: The Pointless
  if (currentScreen === "round2") {
    const minTime = 15;
    const timeRemaining = Math.max(0, minTime - timeElapsed);
    const textReady = userInput.length >= 20;
    const micReady = micPassed;
    const selectedModeReady = round2Mode === "text" ? textReady : micReady;
    const canSubmitRound2 = submitUnlocked && selectedModeReady && !isLoading;

    return (
      <div
        className={`min-h-screen bg-black text-white font-mono flex flex-col items-center justify-center p-4 transition-colors duration-300 ${passed ? "bg-green-900/20" : ""} ${showResult && !passed ? "bg-red-900/20" : ""}`}>
        <div className='max-w-2xl w-full space-y-8'>
          <div className='text-center space-y-2'>
            <p className='text-gray-500 text-sm uppercase tracking-wider'>
              ROUND 2 OF 3 — PURPOSELESSNESS VERIFICATION
            </p>
            <h2 className='text-xl md:text-2xl font-bold'>
              {round2Prompt.title}
            </h2>
            <p className='text-gray-400 text-sm'>{round2Prompt.subtitle}</p>
            <p className='text-yellow-500/70 text-xs'>
              ⚠ We will detect if you are trying to be clever.
            </p>
            <p className='text-cyan-200/90 text-xs'>
              Pick one path, then clear it.
            </p>
          </div>

          {isLoading ? (
            <div className='text-center space-y-4 py-12'>
              <p className='text-gray-400'>
                Analyzing your humanity
                <LoadingDots />
              </p>
              <p className='text-xs text-gray-600'>
                Consulting the machines...
              </p>
            </div>
          ) : showResult ? (
            <div className='space-y-6'>
              <div className='bg-gray-900 border border-gray-800 rounded p-6 space-y-4'>
                <div className='flex justify-between items-center'>
                  <span className='text-gray-500 text-sm'>Humanity Score</span>
                  <span
                    className={`text-2xl font-bold ${passed ? "text-green-400" : "text-red-400"}`}>
                    {currentScore}%
                  </span>
                </div>
                <div className='border-t border-gray-800 pt-4'>
                  <p className='text-gray-300 italic'>
                    "<TypewriterText text={currentRoast} />"
                  </p>
                </div>
              </div>

              {!passed && (
                <button
                  onClick={() => startRound("round2")}
                  className='w-full bg-red-900/50 border border-red-700 text-white font-mono font-bold py-4 px-6 rounded hover:bg-red-900/70 transition-colors uppercase tracking-wider'>
                  TRY AGAIN
                </button>
              )}

              {passed && (
                <p className='text-center text-gray-500 text-sm'>
                  Proceeding to next phase of suffering...
                </p>
              )}
            </div>
          ) : (
            <div className='space-y-4'>
              <div className='grid grid-cols-2 gap-2'>
                <button
                  onClick={() => {
                    setRound2Mode("text");
                    stopMicCapture();
                  }}
                  className={`py-3 text-xs font-bold uppercase tracking-wider rounded border transition-colors ${
                    round2Mode === "text"
                      ? "bg-white text-black border-white"
                      : "bg-gray-900/60 text-gray-200 border-gray-700 hover:border-gray-500"
                  }`}>
                  Option A: Text
                </button>
                <button
                  onClick={() => {
                    setRound2Mode("scream");
                    startMicCapture();
                  }}
                  className={`py-3 text-xs font-bold uppercase tracking-wider rounded border transition-colors ${
                    round2Mode === "scream"
                      ? "bg-cyan-300 text-black border-cyan-200"
                      : "bg-gray-900/60 text-gray-200 border-gray-700 hover:border-gray-500"
                  }`}>
                  Option B: Scream
                </button>
              </div>

              {round2Mode === "text" ? (
                <div className='space-y-3'>
                  <div className='bg-black/35 border border-gray-700 rounded p-4 space-y-2'>
                    <p className='text-xs uppercase tracking-[0.18em] text-gray-300'>
                      Text Mode
                    </p>
                    <p className='text-xs text-gray-400'>
                      Write at least 20 characters.
                    </p>
                  </div>
                  <textarea
                    value={userInput}
                    onChange={(e) => setUserInput(e.target.value)}
                    className='w-full h-48 bg-gray-900 border border-gray-700 rounded p-4 text-white font-mono focus:outline-none focus:border-gray-500 transition-colors resize-none'
                    placeholder={round2Prompt.placeholder}
                  />
                  <div className='flex justify-between items-center text-sm'>
                    <span className='text-gray-500'>
                      {userInput.length}/20 characters minimum
                    </span>
                    <span
                      className={`px-2 py-1 rounded border text-xs ${
                        textReady
                          ? "text-green-300 border-green-500/60 bg-green-900/20"
                          : "text-gray-300 border-gray-600 bg-gray-800/40"
                      }`}>
                      {textReady ? "Text Ready" : "Text Not Ready"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className='bg-black/35 border border-cyan-400/30 rounded p-4 space-y-3'>
                  <p className='text-xs uppercase tracking-[0.18em] text-cyan-100'>
                    Scream Mode
                  </p>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='text-xs text-cyan-200/90'>
                      Loud voice for ~1 second
                    </p>
                    <button
                      onClick={startMicCapture}
                      disabled={
                        micStatus === "requesting" ||
                        micStatus === "listening" ||
                        micPassed
                      }
                      className={`text-xs font-bold px-3 py-2 rounded uppercase tracking-wider transition-colors ${
                        micPassed
                          ? "bg-green-500/20 text-green-200 border border-green-400/50"
                          : "bg-cyan-500/20 text-cyan-100 border border-cyan-300/40 hover:bg-cyan-500/30"
                      }`}>
                      {micPassed
                        ? "Scream Verified"
                        : micStatus === "requesting"
                          ? "Requesting Mic..."
                          : micStatus === "listening"
                            ? "Listening..."
                            : "Enable Mic"}
                    </button>
                  </div>
                  <div className='h-3 rounded bg-slate-900/80 border border-cyan-400/20 overflow-hidden'>
                    <div
                      className='h-full bg-gradient-to-r from-cyan-400 via-lime-300 to-rose-400 transition-all duration-100'
                      style={{
                        width: `${Math.min(100, Math.round(micPeak * 100))}%`,
                      }}
                    />
                  </div>
                  <div className='h-2 rounded bg-slate-900/70 overflow-hidden'>
                    <div
                      className='h-full bg-green-400/90 transition-all duration-100'
                      style={{ width: `${micBurstProgress}%` }}
                    />
                  </div>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='text-[11px] text-cyan-100/90'>
                      Hold a loud voice for ~1 second to unlock submit.
                    </p>
                    <span
                      className={`px-2 py-1 rounded border text-xs ${
                        micReady
                          ? "text-green-300 border-green-500/60 bg-green-900/20"
                          : "text-gray-300 border-gray-600 bg-gray-800/40"
                      }`}>
                      {micReady ? "Scream Ready" : "Scream Not Ready"}
                    </span>
                  </div>
                  {micError && (
                    <div className='space-y-2'>
                      <p className='text-[11px] text-amber-200'>{micError}</p>
                      <button
                        onClick={() => {
                          setMicPassed(true);
                          setMicStatus("failsafe");
                        }}
                        className='text-[11px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-100 border border-amber-300/50 px-3 py-2 rounded hover:bg-amber-500/30'>
                        Use Demo Failsafe
                      </button>
                    </div>
                  )}
                </div>
              )}

              {!submitUnlocked && (
                <div className='text-sm text-yellow-500'>
                  Responding in {timeRemaining}s is suspicious
                </div>
              )}

              {error && (
                <div className='bg-red-900/30 border border-red-700 rounded p-4 text-red-300 text-sm'>
                  {error}
                </div>
              )}

              <button
                onClick={submitRound2}
                disabled={!submitUnlocked || !canSubmitRound2}
                className={`w-full font-mono font-bold py-4 px-6 rounded uppercase tracking-wider transition-colors ${
                  canSubmitRound2
                    ? "bg-white text-black hover:bg-gray-200"
                    : "bg-gray-800 text-gray-500 cursor-not-allowed"
                }`}>
                {!submitUnlocked
                  ? `WAIT ${timeRemaining}S`
                  : canSubmitRound2
                    ? "SUBMIT THE POINTLESS"
                    : round2Mode === "text"
                      ? "COMPLETE TEXT MODE"
                      : "COMPLETE SCREAM MODE"}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Round 3: The Drawing
  if (currentScreen === "round3") {
    return (
      <div
        className={`min-h-screen bg-black text-white font-mono flex flex-col items-center justify-center p-4 transition-colors duration-300 ${passed ? "bg-green-900/20" : ""} ${showResult && !passed ? "bg-red-900/20" : ""}`}>
        <div className='max-w-2xl w-full space-y-6'>
          <div className='text-center space-y-2'>
            <p className='text-gray-500 text-sm uppercase tracking-wider'>
              ROUND 3 OF 3 — MEMORY & SOUL VERIFICATION
            </p>
            <h2 className='text-xl md:text-2xl font-bold'>
              Draw your childhood home from memory.
            </h2>
            <p className='text-gray-400 text-sm'>
              You have 90 seconds. No erasing. No rulers. No second chances.
            </p>
          </div>

          {isLoading ? (
            <div className='text-center space-y-4 py-12'>
              <p className='text-gray-400'>
                Analyzing your humanity
                <LoadingDots />
              </p>
              <p className='text-xs text-gray-600'>
                Consulting the machines...
              </p>
            </div>
          ) : showResult ? (
            <div className='space-y-6'>
              <div className='bg-gray-900 border border-gray-800 rounded p-6 space-y-4'>
                <div className='flex justify-between items-center'>
                  <span className='text-gray-500 text-sm'>Humanity Score</span>
                  <span
                    className={`text-2xl font-bold ${passed ? "text-green-400" : "text-red-400"}`}>
                    {currentScore}%
                  </span>
                </div>
                <div className='border-t border-gray-800 pt-4'>
                  <p className='text-gray-300 italic'>
                    "<TypewriterText text={currentRoast} />"
                  </p>
                </div>
              </div>

              {!passed && (
                <div className='text-center space-y-4'>
                  <p className='text-red-400 text-sm'>
                    Failure in the final round returns you to the beginning.
                    Such is life.
                  </p>
                  <button
                    onClick={() => startRound("round1")}
                    className='bg-red-900/50 border border-red-700 text-white font-mono font-bold py-4 px-6 rounded hover:bg-red-900/70 transition-colors uppercase tracking-wider'>
                    START OVER FROM ROUND 1
                  </button>
                </div>
              )}

              {passed && (
                <p className='text-center text-gray-500 text-sm'>
                  Proceeding to final judgment...
                </p>
              )}
            </div>
          ) : (
            <div className='space-y-4'>
              {chaosLabel && (
                <div className='bg-yellow-900/30 border border-yellow-600 rounded p-3 text-yellow-200 text-sm text-center font-bold tracking-wide'>
                  {chaosLabel}
                </div>
              )}
              <div className='relative'>
                <canvas
                  ref={canvasRef}
                  width={500}
                  height={400}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className={`w-full border border-gray-700 rounded cursor-crosshair touch-none transition-transform ${canvasShake ? "scale-[1.01] -rotate-[0.35deg]" : ""}`}
                  style={{ maxWidth: "500px", aspectRatio: "5/4" }}
                />
                <div
                  className={`absolute top-2 right-2 px-3 py-1 rounded text-sm font-bold ${
                    round3Timer <= 20
                      ? "bg-red-600 text-white"
                      : "bg-gray-800 text-gray-300"
                  }`}>
                  {round3Timer}s
                </div>
              </div>

              <div className='flex justify-between items-center text-sm text-gray-500'>
                <span>
                  {hasDrawn ? "Stroke detected" : "Draw something... anything"}
                </span>
                <span>
                  {!canSubmitDrawing && !hasDrawn && "Draw something first"}
                  {canSubmitDrawing && "Ready to submit"}
                </span>
              </div>

              {error && (
                <div className='bg-red-900/30 border border-red-700 rounded p-4 text-red-300 text-sm'>
                  {error}
                </div>
              )}

              <button
                onClick={submitRound3}
                disabled={!canSubmitDrawing || isLoading}
                className={`w-full font-mono font-bold py-4 px-6 rounded uppercase tracking-wider transition-colors ${
                  canSubmitDrawing
                    ? "bg-white text-black hover:bg-gray-200"
                    : "bg-gray-800 text-gray-500 cursor-not-allowed"
                }`}>
                {!canSubmitDrawing ? "NOT YET..." : "SUBMIT YOUR SOUL"}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Final Verdict Screen
  if (currentScreen === "verdict") {
    return (
      <div className='min-h-screen bg-black text-white font-mono flex flex-col items-center justify-center p-4'>
        <div className='max-w-2xl w-full space-y-8'>
          <div className='text-center space-y-4'>
            <h1 className='text-2xl md:text-3xl font-bold tracking-tight'>
              HUMANITY ANALYSIS COMPLETE
            </h1>
          </div>

          <div className='space-y-4'>
            <div className='bg-gray-900 border border-gray-800 rounded p-6 space-y-4'>
              <div className='flex justify-between items-center py-2 border-b border-gray-800'>
                <span className='text-gray-400'>Round 1 — Regret</span>
                <span className='text-white font-bold'>
                  {scores.round1}% human
                </span>
              </div>
              <div className='flex justify-between items-center py-2 border-b border-gray-800'>
                <span className='text-gray-400'>Round 2 — Pointlessness</span>
                <span className='text-white font-bold'>
                  {scores.round2}% human
                </span>
              </div>
              <div className='flex justify-between items-center py-2'>
                <span className='text-gray-400'>Round 3 — Drawing</span>
                <span className='text-white font-bold'>
                  {scores.round3}% human
                </span>
              </div>
            </div>

            <div className='bg-gray-900 border border-gray-800 rounded p-6 text-center space-y-4 verdict-score-pop'>
              <p className='text-gray-500 text-sm uppercase tracking-wider'>
                FINAL SCORE
              </p>
              <p className='text-5xl font-bold'>{animatedFinalScore}%</p>
              <p className='text-xl'>Human</p>
            </div>

            <div
              className={`bg-gray-900 border border-gray-800 rounded p-6 transition-all duration-500 ${
                showVerdictDetails
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-3 pointer-events-none"
              }`}>
              <p className='text-gray-300 text-center italic'>
                {getVerdict(finalScore)}
              </p>
            </div>

            <div
              className={`space-y-3 transition-all duration-500 ${
                showVerdictDetails
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-3 pointer-events-none"
              }`}>
              <p className='text-gray-500 text-sm uppercase tracking-wider text-center'>
                Summary of Judgments
              </p>
              <div className='space-y-2'>
                {roasts.round1 && (
                  <div className='bg-gray-900/50 border border-gray-800 rounded p-3'>
                    <p className='text-xs text-gray-500 mb-1'>Round 1:</p>
                    <p className='text-gray-300 text-sm italic'>
                      "{roasts.round1}"
                    </p>
                  </div>
                )}
                {roasts.round2 && (
                  <div className='bg-gray-900/50 border border-gray-800 rounded p-3'>
                    <p className='text-xs text-gray-500 mb-1'>Round 2:</p>
                    <p className='text-gray-300 text-sm italic'>
                      "{roasts.round2}"
                    </p>
                  </div>
                )}
                {roasts.round3 && (
                  <div className='bg-gray-900/50 border border-gray-800 rounded p-3'>
                    <p className='text-xs text-gray-500 mb-1'>Round 3:</p>
                    <p className='text-gray-300 text-sm italic'>
                      "{roasts.round3}"
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div
              className={`transition-all duration-500 ${
                showVerdictDetails
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-3 pointer-events-none"
              }`}>
              <button
                onClick={() => setCurrentScreen("final")}
                className='w-full bg-white text-black font-mono font-bold py-4 px-6 rounded hover:bg-gray-200 transition-colors uppercase tracking-wider'>
                ACCESS THE WEBSITE
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Final Screen (after clicking ACCESS THE WEBSITE)
  if (currentScreen === "final") {
    return (
      <div className='min-h-screen bg-black text-white font-mono flex flex-col items-center justify-center p-4'>
        <div className='max-w-md w-full text-center space-y-8'>
          <div className='space-y-4'>
            <p className='text-2xl md:text-3xl font-bold'>
              This website has nothing on it.
            </p>
            <p className='text-gray-400'>
              You have proven your humanity for no reason.
            </p>
            <p className='text-gray-500 text-sm'>Have a nice day.</p>
          </div>

          <div className='pt-8'>
            <p className='text-xs text-gray-700'>
              (Or don't. We're not your parents.)
            </p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export default App;
