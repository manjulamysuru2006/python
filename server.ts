import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import multer from "multer";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  const upload = multer({ storage: multer.memoryStorage() });

  app.use(express.json());

  // API Route for PDF text extraction
  app.post("/api/extract-resume", upload.single("resume"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      let text = "";
      if (typeof pdf === "function") {
        const data = await pdf(req.file.buffer);
        text = data.text;
      } else if (pdf && typeof pdf.default === "function") {
        const data = await pdf.default(req.file.buffer);
        text = data.text;
      } else if (pdf && typeof pdf.PDFParse === "function") {
        const parser = new pdf.PDFParse({ data: req.file.buffer });
        const result = await parser.getText();
        text = result.text;
      } else {
        // Fallback to checking named exports directly in require
        let PDFParseClass = pdf?.PDFParse;
        if (!PDFParseClass && typeof require === "function") {
          try {
            const parsedModule = require("pdf-parse");
            PDFParseClass = parsedModule?.PDFParse || parsedModule?.default?.PDFParse;
          } catch (e) {
            console.error("Require pdf-parse fallback error:", e);
          }
        }
        if (PDFParseClass) {
          const parser = new PDFParseClass({ data: req.file.buffer });
          const result = await parser.getText();
          text = result.text;
        } else {
          throw new Error("PDF parser not initialized correctly (no valid function or PDFParse class found)");
        }
      }

      res.json({ text });
    } catch (error: any) {
      console.error("Extraction error:", error);
      res.status(500).json({ error: error.message || "Failed to extract text from PDF" });
    }
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
