import os
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
import pydantic
from typing import List, Optional

# Initialize FastAPI App
app = FastAPI(title="InterviewAI Coach Backend", version="1.0.0")

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Google GenAI client (uses GEMINI_API_KEY environment variable)
api_key = os.environ.get("GEMINI_API_KEY")
if not api_key:
    print("Warning: GEMINI_API_KEY environment variable is not set")
ai = genai.Client(api_key=api_key)

# -------------------------------------------------------------
# Define Pydantic Schemas for Structured Gemini Outputs
# -------------------------------------------------------------

class ProjectDetail(pydantic.BaseModel):
    name: str
    tech: List[str]
    description: str

class ResumeAnalysis(pydantic.BaseModel):
    role: str
    skills: List[str]
    experienceLevel: str
    projects: List[ProjectDetail]

class MissingSkillDetail(pydantic.BaseModel):
    skill: str
    priority: str  # High, Medium, Low
    reason: str
    resources: List[str]

class SkillGapAnalysis(pydantic.BaseModel):
    missingSkills: List[MissingSkillDetail]
    roadmap: str  # Markdown text

class MockInterviewScore(pydantic.BaseModel):
    technical: int
    communication: int
    confidence: int

class PlagiarismDetection(pydantic.BaseModel):
    isCopyingDetected: bool
    reason: str
    confidence: float

class MockInterviewEvaluation(pydantic.BaseModel):
    feedback: str
    scores: MockInterviewScore
    overallFeedback: str
    plagiarismDetection: PlagiarismDetection
    nextSteps: str

class CodeCheckResult(pydantic.BaseModel):
    isCorrect: bool
    feedback: str
    optimizations: str
    conceptsToReview: List[str]

# -------------------------------------------------------------
# API Endpoints
# -------------------------------------------------------------

@app.get("/api/health")
async def health_check():
    """Health check endpoint to ensure server is alive."""
    return {"status": "ok", "language": "python"}

@app.post("/api/extract-resume")
async def extract_resume(resume: UploadFile = File(...)):
    """
    Extract text content from an uploaded PDF Resume.
    Requires pdfplumber or pypdf (install via pip install pypdf).
    """
    try:
        content = await resume.read()
        
        # We try to use pypdf as the modern Python-standard PDF reader
        try:
            import pypdf
            import io
            
            pdf_file = io.BytesIO(content)
            reader = pypdf.PdfReader(pdf_file)
            text_parts = []
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text_parts.append(page_text)
            
            extracted_text = "\n".join(text_parts)
            if not extracted_text.strip():
                raise ValueError("No text extracted from PDF pages.")
                
        except ImportError:
            # Fallback if pypdf is not installed
            extracted_text = "[PyPDF not installed. Fallback to reading file headers: Uploaded successful]"
            print("Please run: pip install pypdf to parse PDF files in Python")
            
        return {"text": extracted_text}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF extraction failed: {str(e)}")

@app.post("/api/analyze-resume")
async def analyze_resume_endpoint(resume_text: str):
    """
    Analyze extracted resume text with structured output format using Gemini 2.5 Flash.
    """
    try:
        response = ai.models.generate_content(
            model='gemini-2.5-flash',
            contents=f"Analyze this resume content and extract key metrics:\n\n{resume_text}",
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=ResumeAnalysis,
            ),
        )
        return JSONResponse(content=response.text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    # Bind to port 3000 to match container rules
    uvicorn.run("app:app", host="0.0.0.0", port=3000, reload=True)
