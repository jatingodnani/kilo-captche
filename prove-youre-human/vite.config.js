import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function createGeminiMiddleware(geminiApiKey) {
  return async (req, res, next) => {
    if (req.url !== "/api/gemini/models" && req.url !== "/api/gemini/generate") {
      next();
      return;
    }

    if (!geminiApiKey) {
      sendJson(res, 500, {
        error: { message: "Missing GEMINI_API_KEY in server environment." },
      });
      return;
    }

    const candidates = [
      "gemini-2.5-flash",
      "gemini-2.0-flash",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash-lite",
    ];

    try {
      if (req.url === "/api/gemini/models" && req.method === "GET") {
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models",
          {
            headers: {
              "x-goog-api-key": geminiApiKey,
            },
          },
        );

        if (!response.ok) {
          sendJson(res, 200, { model: candidates[0] });
          return;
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
        const model = candidateMatch || available.find((name) => name.startsWith("gemini-")) || candidates[0];

        sendJson(res, 200, { model });
        return;
      }

      if (req.url === "/api/gemini/generate" && req.method === "POST") {
        const body = await readJsonBody(req);
        const {
          model = candidates[0],
          systemPrompt = "",
          userMessage = "",
          isVision = false,
          imageData = null,
        } = body || {};

        const parts = [{ text: String(userMessage || "") }];

        if (isVision && typeof imageData === "string" && imageData.includes(",")) {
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
                parts: [{ text: String(systemPrompt || "") }],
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

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          sendJson(res, response.status, data);
          return;
        }

        sendJson(res, 200, data);
        return;
      }

      sendJson(res, 405, { error: { message: "Method not allowed." } });
    } catch (error) {
      sendJson(res, 500, {
        error: {
          message:
            error instanceof Error ? error.message : "Gemini proxy request failed.",
        },
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const geminiApiKey =
    env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || env.VITE_VITE_VITE_VITE_GEMINI_API_KEY || "";
  const geminiMiddleware = createGeminiMiddleware(geminiApiKey);

  return {
    plugins: [
      react(),
      {
        name: "gemini-server-proxy",
        configureServer(server) {
          server.middlewares.use(geminiMiddleware);
        },
        configurePreviewServer(server) {
          server.middlewares.use(geminiMiddleware);
        },
      },
    ],
  };
});
