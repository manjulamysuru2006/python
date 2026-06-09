import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error("GEMINI_API_KEY is not set");
}

export const ai = new GoogleGenAI({ apiKey: apiKey || "" });

export const MODELS = {
  FLASH: "gemini-3-flash-preview",
  PRO: "gemini-3.1-pro-preview",
};

export const RESUME_ANALYSIS_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    role: { type: Type.STRING, description: "Detected target role" },
    skills: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Extracted skills" },
    experienceLevel: { type: Type.STRING, enum: ["Beginner", "Intermediate", "Advanced"] },
    projects: { 
      type: Type.ARRAY, 
      items: { 
        type: Type.OBJECT, 
        properties: {
          name: { type: Type.STRING },
          tech: { type: Type.ARRAY, items: { type: Type.STRING } },
          description: { type: Type.STRING }
        }
      } 
    }
  },
  required: ["role", "skills", "experienceLevel"]
};

export const SKILL_GAP_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    missingSkills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          skill: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
          reason: { type: Type.STRING },
          resources: { type: Type.ARRAY, items: { type: Type.STRING } }
        }
      }
    },
    roadmap: { type: Type.STRING, description: "Markdown formatted roadmap" }
  }
};

export const MOCK_INTERVIEW_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    feedback: { type: Type.STRING },
    scores: {
      type: Type.OBJECT,
      properties: {
        technical: { type: Type.NUMBER },
        communication: { type: Type.NUMBER },
        confidence: { type: Type.NUMBER }
      }
    },
    overallFeedback: { type: Type.STRING },
    plagiarismDetection: { 
      type: Type.OBJECT, 
      properties: {
        isCopyingDetected: { type: Type.BOOLEAN },
        reason: { type: Type.STRING },
        confidence: { type: Type.NUMBER }
      }
    },
    nextSteps: { type: Type.STRING }
  }
};

export const CODE_CHECK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    isCorrect: { type: Type.BOOLEAN },
    feedback: { type: Type.STRING },
    optimizations: { type: Type.STRING },
    conceptsToReview: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
  required: ["isCorrect", "feedback"]
};

export const QUESTION_DETAIL_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    description: { type: Type.STRING, description: "Detailed problem statement in markdown" },
    examples: { 
      type: Type.ARRAY, 
      items: { 
        type: Type.OBJECT,
        properties: {
          input: { type: Type.STRING },
          output: { type: Type.STRING },
          explanation: { type: Type.STRING }
        }
      } 
    },
    constraints: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
  required: ["description", "examples", "constraints"]
};
