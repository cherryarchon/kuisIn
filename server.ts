import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { 
  initializeDatabase, 
  getDatabaseStatus, 
  fetchQuizzes, 
  saveQuizToDb, 
  deleteQuizFromDb 
} from "./src/db.js";

// Load environment variables (.env file is loaded automatically in development)
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Configure JSON body parser with increased payload limit for Base64 PDF uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Initialize the database connection (fails gracefully to memory if PG offline)
  await initializeDatabase();

  // API Route - Get Database Status
  app.get("/api/db-status", (req, res) => {
    try {
      const status = getDatabaseStatus();
      res.json(status);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API Route - Get Quiz Attempts History
  app.get("/api/quizzes", async (req, res) => {
    try {
      const quizzes = await fetchQuizzes();
      res.json(quizzes);
    } catch (err: any) {
      res.status(500).json({ error: `Failed to load quizzes history: ${err.message}` });
    }
  });

  // API Route - Save a completed Quiz Attempt to History
  app.post("/api/quizzes", async (req, res) => {
    try {
      const { title, score, totalQuestions, questions, userAnswers } = req.body;

      if (!title || score === undefined || !totalQuestions || !questions) {
        return res.status(400).json({ error: "Missing required fields for saving quiz attempt." });
      }

      const saved = await saveQuizToDb({
        title,
        score,
        totalQuestions,
        questions,
        userAnswers,
        createdAt: new Date().toISOString()
      });

      res.status(201).json(saved);
    } catch (err: any) {
      res.status(500).json({ error: `Failed to save quiz attempt: ${err.message}` });
    }
  });

  // API Route - Delete a Quiz Attempt from History
  app.delete("/api/quizzes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid quiz ID" });
      }
      const success = await deleteQuizFromDb(id);
      if (success) {
        res.json({ message: "Quiz deleted successfully." });
      } else {
        res.status(404).json({ error: "Quiz not found." });
      }
    } catch (err: any) {
      res.status(500).json({ error: `Failed to delete quiz: ${err.message}` });
    }
  });

  // API Route - Generate Quiz using Gemini
  app.post("/api/generate-quiz", async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ 
        error: "Missing GEMINI_API_KEY environment variable. Please configure your API Key inside Settings > Secrets in the AI Studio UI to enable quiz generation." 
      });
    }

    const { text, fileBase64, mimeType, fileName, amount } = req.body;
    const requestedAmount = parseInt(amount, 10) || 5;

    // Validate request
    if (!text && !fileBase64) {
      return res.status(400).json({ error: "Please provide study notes or upload a valid document." });
    }

    if (text && text.trim().length < 20) {
      return res.status(400).json({ error: "The provided study notes are too short. Please write or paste at least 20 characters of study material." });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      // Prepare Gemini parts
      let contentsInput: any[] = [];
      let sourceName = fileName || "Study Material";

      if (fileBase64 && mimeType) {
        // Send base64 inlineData directly with correct document type (e.g., application/pdf)
        contentsInput.push({
          inlineData: {
            data: fileBase64,
            mimeType: mimeType
          }
        });
        contentsInput.push(
          `Review this study document carefully and generate an educational, comprehensive multiple-choice quiz having exactly ${requestedAmount} questions. Test key concepts, facts, names, and vocabulary contained in the document. For each question, provide 4 options, designate the exact correct answer, and output a detailed explanation explaining why the answer is correct.`
        );
      } else {
        sourceName = text.substring(0, 30) + (text.length > 30 ? "..." : "");
        contentsInput.push(
          `Here is the study material:\n\n${text}\n\nReview this study material carefully and generate an educational, comprehensive multiple-choice quiz having exactly ${requestedAmount} questions. Test key concepts, facts, names, and vocabulary contained in the document. For each question, provide 4 options, designate the exact correct answer, and output a detailed explanation explaining why the answer is correct.`
        );
      }

      console.log(`🤖 Requesting Gemini-3.5-Flash to generate a quiz with ${requestedAmount} questions from: ${sourceName}`);

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: contentsInput,
        config: {
          systemInstruction: "You are an intelligent, pedagogically skilled teacher assistant. Your job is to create multiple-choice quizzes that assess user understanding of the provided study material. Ensure questions represent different levels of cognitive challenge, maintain high factual accuracy based strictly on the uploaded text, and provide highly encouraging, informative explanations of the correct answer directly contextualized in the study material. Always output exactly the requested number of questions.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: "A concise, academic, and engaging title for the quiz based on the core content topic (e.g., 'Introduction to Quantum Mechanics' or 'Civil War Strategy')."
              },
              questions: {
                type: Type.ARRAY,
                description: `List of exactly ${requestedAmount} multiple choice questions.`,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: {
                      type: Type.STRING,
                      description: "A unique sequential ID, like 'q-1', 'q-2', etc."
                    },
                    question: {
                      type: Type.STRING,
                      description: "The prompt or question to ask. Avoid overly simplistic phrasing."
                    },
                    options: {
                      type: Type.ARRAY,
                      description: "List of exactly 4 distinct multiple choice possibilities. Keep options plain without alphabetic or numeric prefixes (do not add 'A)', '1.', etc.).",
                      items: { type: Type.STRING }
                    },
                    correctAnswer: {
                      type: Type.STRING,
                      description: "The exact matching text of the correct option from the options list."
                    },
                    explanation: {
                      type: Type.STRING,
                      description: "A friendly, expert-level explanation of why this answer is correct and how it relates directly to the provided text."
                    }
                  },
                  required: ["id", "question", "options", "correctAnswer", "explanation"]
                }
              }
            },
            required: ["title", "questions"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Sensing a blank response from Gemini API.");
      }

      const quizData = JSON.parse(responseText.trim());

      // Ensure exact question structures are correct
      if (!quizData.questions || !Array.isArray(quizData.questions)) {
        throw new Error("Invalid output format: output does not contain any questions.");
      }

      // Add a default or cleaner title if Gemini failed to generate one
      if (!quizData.title) {
        quizData.title = `Quiz on ${sourceName}`;
      }

      res.json(quizData);
    } catch (err: any) {
      console.error("❌ Gemini API Quiz Generation Error:", err);
      let errorMessage = err.message || err;
      if (errorMessage.includes("API_KEY_INVALID")) {
        errorMessage = "Your GEMINI_API_KEY is invalid. Please update it to a valid key in Settings > Secrets.";
      }
      res.status(500).json({ error: `AI Generation Failed: ${errorMessage}` });
    }
  });

  // Vite development sever integration or static bundle server in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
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
    console.log(`🚀 KuisIn server running on http://localhost:${PORT}`);
  });
}

startServer();
