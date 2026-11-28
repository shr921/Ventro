import type { Handler, HandlerEvent } from "@netlify/functions";
import { GoogleGenerativeAI } from "@google/generative-ai";

// ── Types ──────────────────────────────────────────────────────────────────
type TranscriptEntry = {
  speaker: 'user' | 'model';
  text: string;
};

type CapturedFrame = {
  base64: string;
  mimeType: string;
  timing: string;
  questionNumber: number;
  questionText: string;
  answerSoFar: string;
  cameraActive: boolean;
  timestamp: number;
};

// ── Helpers ────────────────────────────────────────────────────────────────
const formatTranscript = (transcript: TranscriptEntry[]): string =>
  transcript
    .map(e => `${e.speaker === 'model' ? 'Interviewer' : 'Candidate'}: ${e.text}`)
    .join('\n');

// Group frames by question number for cross-referencing
const groupFramesByQuestion = (frames: CapturedFrame[]): Record<number, CapturedFrame[]> => {
  const groups: Record<number, CapturedFrame[]> = {};
  for (const frame of frames) {
    if (!groups[frame.questionNumber]) groups[frame.questionNumber] = [];
    groups[frame.questionNumber].push(frame);
  }
  return groups;
};

// ── Handler ────────────────────────────────────────────────────────────────
const handler: Handler = async (event: HandlerEvent) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST')
    return { statusCode: 405, headers, body: JSON.stringify({ message: 'Method Not Allowed' }) };

  try {
    const { topic, transcript, videoEnabled, language, frames } =
      JSON.parse(event.body || '{}');

    if (!topic || !transcript || typeof videoEnabled === 'undefined' || !language) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ message: 'Missing required fields.' }),
      };
    }

    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ message: "API key not configured." }),
      };
    }

    const ai = new GoogleGenerativeAI(apiKey);
    const formattedTranscript = formatTranscript(transcript);
    const capturedFrames: CapturedFrame[] = frames || [];
    const hasFrames = videoEnabled && capturedFrames.length > 0;

    const model = ai.getGenerativeModel({
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1, // very low — we want consistent strict analysis
      },
    });

    // ── Build frame context string for text part of prompt ────────────────
    const frameContextText = hasFrames
      ? capturedFrames.map((f, i) =>
          `Frame ${i + 1}: Question #${f.questionNumber} | ` +
          `Timing: ${f.timing} | ` +
          `Question: "${f.questionText.substring(0, 120)}..." | ` +
          `Answer so far: "${f.answerSoFar.substring(0, 120)}..." | ` +
          `Camera active: ${f.cameraActive}`
        ).join('\n')
      : 'No frames captured.';

    // ── Group frames by question for cross-referencing ────────────────────
    const framesByQuestion = groupFramesByQuestion(capturedFrames);
    const questionFrameSummary = Object.entries(framesByQuestion)
      .map(([qNum, qFrames]) =>
        `Q${qNum}: ${qFrames.length} frames captured at timings: ${qFrames.map(f => f.timing).join(', ')}`
      ).join('\n');

    // ── Build content array (text + images) ───────────────────────────────
    const contentParts: any[] = [];

    // Main analysis prompt
    contentParts.push({
      text: `
You are a panel of THREE hyper-critical senior examiners evaluating a ${topic} interview candidate.
The interview was conducted in ${language}.
All output must be in English.

═══════════════════════════════════════════════════════
SECTION 1 — YOUR MARKING PHILOSOPHY (READ CAREFULLY)
═══════════════════════════════════════════════════════

You are RUTHLESS. Your standard is the highest office in the land.

DEDUCT MARKS HEAVILY FOR:
- Any mumbling, filler words (um, uh, like, basically, you know)
- Vague, shallow, or bookish answers
- Poor logical flow
- No real-world examples or data
- Casual or careless attitude
- Self-correction more than once
- Repeating the question back (stalling tactic)

IF VIDEO FRAMES ARE PROVIDED — SCRUTINIZE DEEPLY:
- Look at facial expressions in EVERY frame
- Check for nervous indicators: forced smile, blank stare, furrowed brow, looking away
- Posture: slouching, leaning, hunching, stiff
- Eye contact: are they looking at camera? Looking down? Looking sideways?
- Does their expression MATCH their answer?
  → If they claim confidence but look nervous — call it out explicitly
  → If they gave a strong answer but looked blank — note the disconnect
  → If their expression deteriorated during hard questions — note exactly when
- For hypothetical question frames: did they look thoughtful, panicked, or blank?
- Cross-reference EACH frame with the exact question and answer given at that moment
- If camera was not active in a frame — note it as "camera not rendering" but do not penalize for it

═══════════════════════════════════════════════════════
SECTION 2 — INTERVIEW TRANSCRIPT
═══════════════════════════════════════════════════════
${formattedTranscript}

═══════════════════════════════════════════════════════
SECTION 3 — CAPTURED FRAMES METADATA
═══════════════════════════════════════════════════════
Total frames: ${capturedFrames.length}
${frameContextText}

Frames per question summary:
${questionFrameSummary}

The actual frame images follow this text. Each image is labeled in order above.
Analyze each frame image carefully against its metadata context above.

═══════════════════════════════════════════════════════
SECTION 4 — SCORING SYSTEM (OUT OF 275)
═══════════════════════════════════════════════════════

1. Communication & Expression        (max 46) — clarity, precision, no fillers, structure
2. Confidence & Composure            (max 46) — tone, eye contact, body language, calmness
3. Leadership & Initiative           (max 46) — ownership of ideas, solutions mindset
4. Social Awareness & Empathy        (max 46) — understanding real people, not just policy
5. Integrity & Honesty               (max 46) — consistency, admitting unknowns, no contradictions
6. Current Issues Awareness          (max 45) — governance, national/global affairs knowledge

Performance tiers:
- 207–275 → Historic High
- 165–206 → Strong Performance
- 0–164   → Average Performance

═══════════════════════════════════════════════════════
SECTION 5 — REQUIRED JSON OUTPUT
═══════════════════════════════════════════════════════

Return ONLY a valid JSON object with EXACTLY these fields:

{
  "totalScore": <integer 0–275, must equal sum of 6 attribute scores>,
  "attributeScores": {
    "communicationExpression": <0–46>,
    "confidenceComposure": <0–46>,
    "leadershipInitiative": <0–46>,
    "socialAwarenessEmpathy": <0–46>,
    "integrityHonesty": <0–46>,
    "currentIssuesAwareness": <0–45>
  },
  "overallFeedback": "<3-4 sentence brutally honest overall performance summary. Be specific — cite actual moments from the transcript>",
  "strengths": [
    "<strength with specific transcript evidence>",
    "<strength with specific transcript evidence>"
  ],
  "areasForImprovement": [
    "<specific actionable improvement with example from transcript>",
    "<specific actionable improvement>",
    "<specific actionable improvement>"
  ],
  ${hasFrames ? `"physiologicalAnalysis": [
    // One entry per question where frames were captured
    {
      "questionNumber": <number>,
      "questionText": "<the question asked>",
      "answerGiven": "<summary of candidate's answer>",
      "facialExpressionObserved": "<exactly what expression you saw across the frames for this question — be specific: 'forced smile at post_question frame, blank stare mid_answer, slight anxiety visible at answer_end'>",
      "postureObserved": "<posture details from frames — e.g. 'slouching forward slightly, shoulders tense, leaned back during answer end'>",
      "eyeContactRating": "<'strong' | 'weak' | 'inconsistent' | 'camera_not_active'>",
      "nervousIndicators": ["<specific indicator observed>", "<another indicator>"],
      "confidenceAlignment": "<did their facial expression match what they were saying? Cross-reference the answer content with expression — be brutal>",
      "crossCheckVerdict": "<the final harsh verdict: e.g. 'Candidate claimed confidence in policy knowledge but facial expression showed visible discomfort during this question. Blank expression during hypothetical thinking phase indicates lack of preparation. This severely undermines credibility.'>"
    }
  ],
  "physiologicalSummary": "<overall 3-4 sentence verdict of their body language and physiological behavior across the entire interview. Note which questions exposed them the most physically. Be brutal and specific>",` : ''}
  "nonVerbalCommunication": [
    "<specific tip based on what was actually observed in frames OR general if no frames>",
    "<specific tip>",
    "<specific tip>"
  ],
  "focusTips": [
    "<Specific area with exact practice method — e.g. 'Practice answering hypothetical questions in front of mirror for 10 minutes daily focusing on maintaining steady eye contact even when thinking'>",
    "<Specific area>",
    "<Specific area>",
    "<Specific area>"
  ]
}

Return ONLY valid JSON. No markdown, no explanation, no preamble.
`,
    });

    // ── Attach frame images to content ────────────────────────────────────
    if (hasFrames) {
      // Limit to max 15 frames to stay within token limits
      // Prioritize: post_question, hypothetical_thinking, answer_end frames
      const priorityOrder = [
        'post_question', 'hypothetical_thinking', 'hypothetical_mid',
        'answer_end', 'mid_answer', 'interruption', 'interview_end', 'periodic'
      ];

      const sortedFrames = [...capturedFrames].sort((a, b) =>
        priorityOrder.indexOf(a.timing) - priorityOrder.indexOf(b.timing)
      );

      const selectedFrames = sortedFrames.slice(0, 15);

      for (const frame of selectedFrames) {
        contentParts.push({
          inlineData: {
            mimeType: frame.mimeType,
            data: frame.base64,
          },
        });
      }
    }

    const result   = await model.generateContent(contentParts);
    const response = await result.response;
    const jsonText = response.text()?.trim();

    if (!jsonText) throw new Error("AI returned empty response.");

    // Strip any accidental markdown fences
    const cleanJson = jsonText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    const parsedResult = JSON.parse(cleanJson);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(parsedResult),
    };

  } catch (error: any) {
    console.error("Error in serverless function:", error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ message: error.message || "Unexpected server error." }),
    };
  }
};

export { handler };

/*This is a Netlify serverless function that acts as an AI-powered interview evaluator. Here's what it does:
Core Purpose: Takes a recorded interview session and uses Google's Gemini AI to analyze and score the candidate.
Main Inputs:

Interview topic, transcript, and language
Whether video was enabled
Captured video frames (base64 images) with metadata

Key Functions:

formatTranscript — Converts the raw transcript array into a readable "Interviewer / Candidate" dialogue string.
groupFramesByQuestion — Groups video frames by which question was being asked, for cross-referencing expression vs. answer.
Main Handler — The core function that:

Validates the incoming request
Builds a detailed prompt for Gemini AI (with transcript + frame images)
Sends up to 15 prioritized video frames alongside the prompt
Gets back a structured JSON evaluation */