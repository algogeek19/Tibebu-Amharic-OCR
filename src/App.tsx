import { useState, useRef, useCallback } from "react";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || "";

function getClient() {
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

type Status = "idle" | "loading" | "done" | "error";

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [amharicText, setAmharicText] = useState("");
  const [englishText, setEnglishText] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadImage = useCallback((f: File) => {
    setFile(f);
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.readAsDataURL(f);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith("image/")) loadImage(f);
  }, [loadImage]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) loadImage(f);
  }, [loadImage]);

  const extract = useCallback(async () => {
    if (!file) return;
    setStatus("loading");
    setAmharicText("");
    setEnglishText("");

    const client = getClient();
    if (!client) {
      setAmharicText("GEMINI_API_KEY not configured. Add it to .env and restart.");
      setStatus("error");
      return;
    }

    try {
      const b64 = await file.arrayBuffer().then(buf => {
        const bytes = new Uint8Array(buf);
        let binary = "";
        for (let i = 0; i < bytes.length; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
      });

      const result = await client.models.generateContent({
        model: "gemini-2.0-flash",
        contents: [
          {
            role: "user",
            parts: [
              { text: "Extract all Amharic (Ethiopic/Ge'ez) text from this image. Return ONLY the extracted Amharic text. If no Amharic text is found, say 'No Amharic text detected.'" },
              { inlineData: { mimeType: file.type, data: b64 } },
            ],
          },
        ],
      });

      const extracted = result.text || "No Amharic text detected.";
      setAmharicText(extracted);

      const translation = await client.models.generateContent({
        model: "gemini-2.0-flash",
        contents: [
          {
            role: "user",
            parts: [
              { text: `Translate the following Amharic text to English. Return only the translation, no explanations:\n\n${extracted}` },
            ],
          },
        ],
      });

      setEnglishText(translation.text || "(translation unavailable)");
      setStatus("done");
    } catch (err) {
      setAmharicText(`Error: ${err instanceof Error ? err.message : "Unknown error"}`);
      setStatus("error");
    }
  }, [file]);

  const reset = () => {
    setImage(null);
    setFile(null);
    setAmharicText("");
    setEnglishText("");
    setStatus("idle");
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0a0f",
      color: "#e0e0e0",
      fontFamily: "system-ui, -apple-system, sans-serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "2rem 1rem",
    }}>
      <header style={{ textAlign: "center", marginBottom: "2rem" }}>
        <h1 style={{
          fontSize: "2.5rem",
          fontWeight: 800,
          background: "linear-gradient(135deg, #FFD700, #A866EE)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          margin: 0,
        }}>
          TIBEBU
        </h1>
        <p style={{ color: "#888", marginTop: "0.5rem", fontSize: "0.9rem" }}>
          Extract Amharic text from images and translate to English
        </p>
      </header>

      {!image ? (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onClick={() => inputRef.current?.click()}
          style={{
            width: "100%",
            maxWidth: "480px",
            height: "280px",
            border: `2px dashed ${dragOver ? "#FFD700" : "#333"}`,
            borderRadius: "16px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "1rem",
            cursor: "pointer",
            transition: "all 0.2s",
            background: dragOver ? "rgba(255,215,0,0.05)" : "transparent",
          }}
        >
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="1.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <div style={{ textAlign: "center" }}>
            <p style={{ color: "#aaa", margin: 0, fontSize: "1rem" }}>Drop an image here</p>
            <p style={{ color: "#555", margin: "0.5rem 0 0", fontSize: "0.8rem" }}>or click to browse</p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleChange}
            style={{ display: "none" }}
          />
        </div>
      ) : (
        <div style={{ width: "100%", maxWidth: "640px" }}>
          <div style={{
            borderRadius: "12px",
            overflow: "hidden",
            border: "1px solid #222",
            marginBottom: "1rem",
          }}>
            <img src={image} alt="Uploaded" style={{ width: "100%", display: "block" }} />
          </div>

          <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1.5rem" }}>
            <button
              onClick={extract}
              disabled={status === "loading"}
              style={{
                flex: 1,
                padding: "0.75rem 1.5rem",
                border: "none",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #FFD700, #A866EE)",
                color: "#000",
                fontWeight: 700,
                fontSize: "0.95rem",
                cursor: status === "loading" ? "not-allowed" : "pointer",
                opacity: status === "loading" ? 0.6 : 1,
              }}
            >
              {status === "loading" ? "Processing..." : "Extract & Translate"}
            </button>
            <button
              onClick={reset}
              style={{
                padding: "0.75rem 1.25rem",
                border: "1px solid #333",
                borderRadius: "10px",
                background: "transparent",
                color: "#888",
                cursor: "pointer",
                fontSize: "0.9rem",
              }}
            >
              Reset
            </button>
          </div>

          {(status === "loading" || status === "done" || status === "error") && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {status === "loading" && (
                <div style={{
                  padding: "1.5rem",
                  borderRadius: "10px",
                  border: "1px solid #222",
                  textAlign: "center",
                  color: "#666",
                }}>
                  <div style={{
                    width: "24px",
                    height: "24px",
                    border: "2px solid #333",
                    borderTopColor: "#FFD700",
                    borderRadius: "50%",
                    animation: "spin 0.8s linear infinite",
                    margin: "0 auto 0.75rem",
                  }} />
                  Analyzing image with Gemini...
                  <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
                </div>
              )}

              {amharicText && status === "done" && (
                <ResultCard label="Amharic Text" lang="am" text={amharicText} />
              )}

              {englishText && status === "done" && (
                <ResultCard label="English Translation" lang="en" text={englishText} />
              )}

              {status === "error" && (
                <div style={{
                  padding: "1rem",
                  borderRadius: "10px",
                  border: "1px solid #ff4444",
                  color: "#ff6666",
                  fontSize: "0.9rem",
                }}>
                  {amharicText}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ResultCard({ label, lang, text }: { label: string; lang: string; text: string }) {
  return (
    <div style={{
      padding: "1.25rem",
      borderRadius: "10px",
      border: "1px solid #222",
      background: "#0e0e15",
    }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: "0.75rem",
      }}>
        <span style={{
          fontSize: "0.75rem",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: lang === "am" ? "#FFD700" : "#16C72E",
        }}>
          {label}
        </span>
        <span style={{
          fontSize: "0.7rem",
          color: "#555",
          fontFamily: "monospace",
        }}>
          {lang === "am" ? "አማርኛ" : "EN"}
        </span>
      </div>
      <p style={{
        margin: 0,
        fontSize: "1.05rem",
        lineHeight: 1.6,
        color: "#ccc",
        fontFamily: lang === "am" ? '"Noto Sans Ethiopic", "Segoe UI", sans-serif' : "inherit",
      }}>
        {text}
      </p>
    </div>
  );
}
