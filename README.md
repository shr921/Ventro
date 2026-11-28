
# Ventro

**AI-powered UPSC and MPSC interview preparation platform.**

Ventro conducts personalised mock interviews using candidates' Detailed Application Forms (DAF) and evaluates their interview performance through AI-powered analysis of:

- Facial expressions
- Body posture
- Voice patterns
- Confidence and communication skills

## Features

- Personalised mock interviews based on DAF documents
- AI-powered interview evaluation
- Analysis of non-verbal communication
- Feedback on confidence and communication skills

## Run Locally

### Prerequisites
- Node.js
- npm

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/shr921/Ventro.git
   ```

2. Navigate to the project directory:

   ```bash
   cd Ventro
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Configure your environment variables in `.env.local`.

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:5173/` in your browser.

## Tech Stack

- Frontend: React, TypeScript, Vite
- Backend: Netlify Functions
- Database: Supabase
- AI: Google Gemini API
