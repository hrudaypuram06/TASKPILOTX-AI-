import warnings
warnings.simplefilter(action='ignore', category=FutureWarning)

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import os
import uvicorn
from dotenv import load_dotenv
import json
import asyncio
import httpx
import traceback

warnings.filterwarnings("ignore", category=FutureWarning)

load_dotenv()

app = FastAPI(title="TaskPilotX AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# The model will be fetched dynamically per key to avoid 404 errors

class TaskItem(BaseModel):
    id: str
    title: str
    description: str = ""
    deadline: str
    priority: str
    estimated_time: str
    category: str = "General"
    completed: bool = False

class TaskList(BaseModel):
    tasks: List[TaskItem]
    user_availability: str = "17:00 - 23:00"
    api_key: Optional[str] = None
    reason: Optional[str] = ""
    target_task: Optional[str] = ""

class ChatMessage(BaseModel):
    message: str
    api_key: Optional[str] = None

def get_api_key(provided_key: str = None) -> str:
    """Get the API key from the request or .env file."""
    key = provided_key if provided_key else os.getenv("GOOGLE_API_KEY", "")
    
    # Forcefully strip whitespace and literal quotes that users wildly paste
    key = str(key).strip().strip('"').strip("'")
    
    if not key or key == "YOUR_API_KEY_HERE":
        return None
        
    return key

async def get_valid_model(api_key: str) -> str:
    """Dynamically fetch the best available model for this specific key."""
    url = "https://generativelanguage.googleapis.com/v1beta/models"
    headers = {"x-goog-api-key": api_key}
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, headers=headers)
            if resp.status_code == 200:
                models = resp.json().get("models", [])
                # First try to find a 1.5 flash model
                for m in models:
                    if "gemini-1.5-flash" in m["name"] and "generateContent" in m.get("supportedGenerationMethods", []):
                        return m["name"]
                # Fallback to any gemini model
                for m in models:
                    if "gemini" in m["name"] and "generateContent" in m.get("supportedGenerationMethods", []):
                        return m["name"]
    except Exception as e:
        print(f"[TaskPilotX] Failed to list models: {e}")
    # Ultra-safe fallback
    return "models/gemini-1.5-flash-latest"

async def call_gemini(prompt: str, api_key: str) -> str:
    """Make a direct REST API call to Google Gemini."""
    model_name = await get_valid_model(api_key)
    print(f"[TaskPilotX] Using dynamically selected model: {model_name}")
    url = f"https://generativelanguage.googleapis.com/v1beta/{model_name}:generateContent?key={api_key}"
    headers = {
        "Content-Type": "application/json"
    }
    
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 2048
        }
    }
    
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(url, headers=headers, json=payload)
        
        if response.status_code != 200:
            error_detail = response.text
            print(f"[TaskPilotX] Gemini API error {response.status_code}: {error_detail}")
            raise Exception(f"Gemini API returned {response.status_code}: {error_detail}")
        
        data = response.json()
        
        # Extract text from Gemini response
        try:
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return text
        except (KeyError, IndexError) as e:
            print(f"[TaskPilotX] Unexpected Gemini response format: {json.dumps(data, indent=2)}")
            raise Exception(f"Unexpected response format: {e}")

def get_mock_schedule():
    return {
      "productivity_score": 92,
      "recommendation": "You have a solid plan. Tackle completing the AI assignment first.",
      "deadline_warning": "Warning: Assignment deadline is very close!",
      "proactive_reminder": "Your assignment is due in 18 hours. It usually takes you about 2 hours to finish similar work. You have a free slot from 6:00-8:00 PM today. Shall I schedule it and mute distractions then?",
      "schedule": [
         {"time": "18:00 - 20:00", "task_id": "1", "activity": "Deep focus: Complete AI Assignment", "type": "work"},
         {"time": "20:00 - 20:15", "task_id": None, "activity": "Rest & hydrate", "type": "break"},
         {"time": "20:15 - 21:45", "task_id": "2", "activity": "Prep for Interview", "type": "work"}
      ],
      "context_reminders": ["You have 3 free hours, prioritize coding!"]
    }

@app.post("/api/prioritize")
async def prioritize_tasks(data: TaskList):
    api_key = get_api_key(data.api_key)
    if not api_key:
        await asyncio.sleep(1.5)
        return get_mock_schedule()
        
    prompt = f"""
You are a highly advanced productivity AI coach. The user says:
Tasks: {json.dumps([t.dict() for t in data.tasks])}
User Free Time: {data.user_availability}

Provide a deep analysis. Act as a proactive assistant!
Return EXACTLY valid JSON format (NO markdown, NO code fences):
{{
  "productivity_score": 85,
  "recommendation": "Brief motivational message.",
  "deadline_warning": "Warning if any task is at risk of missing its deadline, else null.",
  "proactive_reminder": "Example: 'Your assignment is due in 18 hours. It usually takes you about 2 hours to finish. You have a free slot from 6:00-8:00 PM today. Shall I schedule it and mute distractions during that time?'",
  "schedule": [ {{"time": "18:00 - 19:00", "task_id": "1", "activity": "Deep Research phase", "type": "work"}} ],
  "context_reminders": ["You have 2 free hours now. Perfect for starting."]
}}
"""
    try:
        text = await call_gemini(prompt, api_key)
        if text.startswith("```json"): text = text[7:-3]
        elif text.startswith("```"): text = text[3:-3]
        return json.loads(text.strip())
    except Exception as e:
        print(f"[TaskPilotX] ERROR in /api/prioritize: {e}")
        traceback.print_exc()
        return get_mock_schedule()

@app.post("/api/reschedule")
async def reschedule_ignored(data: TaskList):
    api_key = get_api_key(data.api_key)
    if not api_key:
        await asyncio.sleep(1)
        return get_mock_schedule()
        
    target_info = f"Specifically regarding the task '{data.target_task}': " if data.target_task and data.target_task != "General Tasks" else ""
    reason_text = f"User changed their mind. {target_info}{data.reason}" if data.reason else "Some tasks were ignored by the user."
        
    prompt = f"""
{reason_text} Reschedule them gracefully. Break large tasks into smaller steps.
Tasks: {json.dumps([t.dict() for t in data.tasks])}
Return EXACTLY valid JSON format (NO markdown, NO code fences) with the same structure as:
{{
  "productivity_score": 85,
  "recommendation": "Brief motivational message.",
  "deadline_warning": "Warning or null.",
  "proactive_reminder": "A helpful proactive reminder.",
  "schedule": [ {{"time": "18:00 - 19:00", "task_id": "1", "activity": "Step 1 of task", "type": "work"}} ],
  "context_reminders": ["A helpful context reminder."]
}}
"""
    try:
        text = await call_gemini(prompt, api_key)
        if text.startswith("```json"): text = text[7:-3]
        elif text.startswith("```"): text = text[3:-3]
        return json.loads(text.strip())
    except Exception as e:
        print(f"[TaskPilotX] ERROR in /api/reschedule: {e}")
        traceback.print_exc()
        return get_mock_schedule()

@app.post("/api/voice")
async def voice_assistant(data: ChatMessage):
    api_key = get_api_key(data.api_key)
    if not api_key:
        await asyncio.sleep(1)
        return {"response": f"I heard '{data.message}'. I will add it to your schedule! Submit your Google API Key in Settings to unlock real Gemini generation."}
    
    prompt = f"The user is talking via voice. They said: '{data.message}'. Extract any deadlines or tasks and respond like a smart Siri/Jarvis productivity secretary acknowledging the plan. Keep it conversational."
    try:
        text = await call_gemini(prompt, api_key)
        return {"response": text.strip()}
    except Exception as e:
        print(f"[TaskPilotX] ERROR in /api/voice: {e}")
        traceback.print_exc()
        return {"response": f"API Error (Your Key might be invalid): {e}"}

@app.post("/api/chat")
async def chat_with_ai(data: ChatMessage):
    api_key = get_api_key(data.api_key)
    if not api_key:
        await asyncio.sleep(1)
        return {"response": f"I am your AI Coach (Mock Mode). You said: '{data.message}'. Please inject your API Key in Settings to enable true AI!"}
    
    prompt = f"Act as a highly productive AI coach for a professional. The user says: {data.message}. Keep response under 3 sentences."
    try:
        text = await call_gemini(prompt, api_key)
        return {"response": text.strip()}
    except Exception as e:
        print(f"[TaskPilotX] ERROR in /api/chat: {e}")
        traceback.print_exc()
        return {"response": f"I couldn't process that right now. Error: {str(e)}"}

@app.post("/api/test-key")
async def test_api_key(data: ChatMessage):
    """Test if the provided API key is valid by making a simple Gemini call."""
    api_key = get_api_key(data.api_key)
    if not api_key:
        return {"valid": False, "error": "No API key provided. Enter a key starting with 'AIza...'"}
    try:
        text = await call_gemini("Say 'API key is working!' in exactly those words.", api_key)
        return {"valid": True, "message": text.strip()}
    except Exception as e:
        print(f"[TaskPilotX] API KEY TEST FAILED: {e}")
        traceback.print_exc()
        return {"valid": False, "error": str(e)}

# Serve React App in Production
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIST = os.path.join(BASE_DIR, "..", "frontend", "dist")

if os.path.exists(FRONTEND_DIST):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")), name="assets")
    
    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(request: Request, full_path: str):
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))

if __name__ == "__main__":
    print("[TaskPilotX] Starting server...")
    print(f"[TaskPilotX] GOOGLE_API_KEY from .env: {'SET (' + os.getenv('GOOGLE_API_KEY', '')[:10] + '...)' if os.getenv('GOOGLE_API_KEY') else 'NOT SET'}")
    print("[TaskPilotX] Using direct REST API calls to Gemini (no SDK needed)")
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
