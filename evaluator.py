import os
import json
from google import genai
from google.genai import types

def get_genai_client():
    """Initializes and returns the official Google GenAI Client."""
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("Missing GEMINI_API_KEY environment variable.")
    return genai.Client(api_key=api_key)

def evaluate_coding_question(question_title: str, user_code: str, problem_description: str) -> dict:
    """
    Evaluates a Python coding answer against problem parameters.
    Matches the schema expected by the frontend.
    """
    client = get_genai_client()
    
    prompt = f"""
    Strictly evaluate the Python coding solution for: "{question_title}".
    
    Problem Description:
    {problem_description}
    
    Candidate Code:
    {user_code}
    
    Validate correctness, time/space complexity, syntax correctness, and edge-cases.
    """
    
    # Matching the structured schema from TypeScript CODE_CHECK_SCHEMA
    schema = {
        "type": "OBJECT",
        "properties": {
            "isCorrect": {"type": "BOOLEAN"},
            "feedback": {"type": "STRING"},
            "optimizations": {"type": "STRING"},
            "conceptsToReview": {
                "type": "ARRAY", 
                "items": {"type": "STRING"}
            }
        },
        "required": ["isCorrect", "feedback"]
    }
    
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=schema,
        )
    )
    
    return json.loads(response.text)

def generate_mock_interview_feedback(transcript: list, company: str, role: str) -> dict:
    """
    Evaluates a mock interview transcript and returns a structured proctored integrity scorecard.
    """
    client = get_genai_client()
    
    prompt = f"""
    Evaluate this mock interview transcript for a {role} position at {company}.
    
    Transcript:
    {json.dumps(transcript)}
    """
    
    # Matches TypeScript MOCK_INTERVIEW_SCHEMA
    schema = {
        "type": "OBJECT",
        "properties": {
            "feedback": {"type": "STRING"},
            "scores": {
                "type": "OBJECT",
                "properties": {
                    "technical": {"type": "NUMBER"},
                    "communication": {"type": "NUMBER"},
                    "confidence": {"type": "NUMBER"}
                }
            },
            "overallFeedback": {"type": "STRING"},
            "plagiarismDetection": {
                "type": "OBJECT",
                "properties": {
                    "isCopyingDetected": {"type": "BOOLEAN"},
                    "reason": {"type": "STRING"},
                    "confidence": {"type": "NUMBER"}
                }
            },
            "nextSteps": {"type": "STRING"}
        }
    }
    
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=schema,
        )
    )
    
    return json.loads(response.text)

if __name__ == "__main__":
    print("InterviewAI Python Evaluator Module Loaded.")
