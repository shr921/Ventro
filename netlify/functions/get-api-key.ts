import type { Handler } from "@netlify/functions";

// Fix: The handler function was missing the 'event' parameter, which is required to access request data like httpMethod.
const handler: Handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*', // Replace '*' with your site's domain for better security
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  // Respond to preflight CORS requests
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers,
      body: ''
    };
  }

  const apiKey = process.env.API_KEY;

  if (!apiKey) {
    console.error("API_KEY environment variable is not set in Netlify.");
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ message: "Application API key is not configured on the server." }),
    };
  }

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ apiKey }),
  };
};

export { handler };
