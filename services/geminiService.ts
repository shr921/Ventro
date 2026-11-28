import type { AnalysisResult, TranscriptEntry, CapturedFrame } from '../types';

export const getInterviewAnalysis = async (
  topic: string,
  transcript: TranscriptEntry[],
  videoEnabled: boolean,
  language: string,
  frames: CapturedFrame[] = [],   // ← new 5th parameter, defaults to empty array
): Promise<AnalysisResult> => {
  try {
    const response = await fetch('/.netlify/functions/analyze-interview', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ topic, transcript, videoEnabled, language, frames }), // ← frames now included
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || `An error occurred: ${response.statusText}`);
    }

    return result as AnalysisResult;

  } catch (error) {
    console.error("Error calling analysis function:", error);
    if (
      error instanceof Error &&
      (error.message.toLowerCase().includes('network') ||
       error.message.toLowerCase().includes('failed to fetch'))
    ) {
      throw new Error("A network error occurred. Please check your internet connection and try again.");
    }
    throw error;
  }
};

// this code sends data to server and get analysis back.
/* This code sends interview data to a server and gets back an analysis.
It takes the interview topic, transcript, video status, and language → POSTs them to a Netlify serverless function → returns the AI analysis result. 
If something goes wrong (network issue or server error), it throws a readable error message.*/
