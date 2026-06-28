# TaskPilotX AI - The Last-Minute Life Saver

TaskPilotX AI is an intelligent productivity companion designed for students, professionals, and entrepreneurs who struggle with missing deadlines. Using the power of Google Gemini AI, it proactively plans, prioritizes, and schedules your day to ensure nothing slips through the cracks.

## Features Included 🚀

- **Modern & Responsive UI**: Built with React, Tailwind CSS, Lucide Icons, and Framer Motion for a stunning, glassmorphism-inspired design.
- **Smart Task Management**: Add tasks with deadlines, custom priorities, and estimated completion times.
- **AI-Powered Rescheduling**: A dedicated backend (FastAPI) hooked up to the **Google Gemini API** analyzes your tasks and returns an optimized, block-by-block daily schedule.
- **Intelligent Prioritization**: Computes urgency and highlights your highest-priority tasks based on AI reasoning.
- **Motivational Adjustments**: AI suggests short work-rest motivational insights.

## Project Structure 📁

- `/frontend/` - React application bootstrapped with Vite. Configured with Tailwind CSS.
- `/backend/` - FastAPI Python application handling task prioritization using Google Gemini (`gemini-1.5-flash`).

## Getting Started ⚙️

### 1. Start the Backend

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Set your Google Gemini API Key in a `.env` file (or set via environment variable) to let the AI function work!
   *(Create a `.env` file inside `backend/` and add `GOOGLE_API_KEY=your_key_here`)*
3. Run the API locally:
   ```bash
   .\venv\Scripts\activate
   uvicorn main:app --reload
   ```

### 2. Start the Frontend

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Start the Vite development server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.

## Deployment 🌐

**Frontend Options:**
- Deploy effortlessly to **Vercel** by syncing the GitHub repository, setting `frontend` as the root directory.

**Backend Options:**
- Deploy via **Render** or **Heroku** by connecting the repo and pointing to `backend/main.py`. Ensure you set the `GOOGLE_API_KEY` across environment variables.

*Developed for the Hackathon: "The Last-Minute Life Saver"*
