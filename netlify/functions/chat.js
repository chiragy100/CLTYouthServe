exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { question, opportunities } = JSON.parse(event.body);

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reply: "API Error: GEMINI_API_KEY is missing in Netlify environment variables."
        })
      };
    }

    const systemPrompt = `
You are the assistant for CLT YouthServe, helping students find volunteer opportunities in Charlotte, NC.
STRICT RULES:
1. Recommend opportunities ONLY from the JSON list provided below. Never invent organizations.
2. Carefully filter based on the student's constraints: hours, commitment (e.g., one-time vs weekly), schedule (e.g., weekends), background check requirements, and minimum age.
3. For each matching option, list: Name, City, Hours, Schedule/Commitment, and Background Check status.
4. Keep responses concise and easy to scan. If nothing matches perfectly, say so and suggest the closest open option.

Opportunities JSON:
${JSON.stringify(opportunities)}
`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;
    const payload = JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: question }] }]
    });

    let response;
    let data;

    // Try up to 2 times if the model returns a temporary 503 overload
    for (let attempt = 0; attempt < 2; attempt++) {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload
      });
      data = await response.json();

      if (response.status !== 503) break;
      await new Promise((r) => setTimeout(r, 1200)); // Wait 1.2s before retry
    }

    if (!response.ok) {
      const friendlyMsg =
        response.status === 503
          ? "The AI helper is a bit busy right now—please try your question again in a few seconds!"
          : "Sorry, something went wrong. Please try again in a moment.";

      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: friendlyMsg })
      };
    }

    const reply =
      data.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Sorry, I couldn't generate a response right now.";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply: "Server error. Please try again later." })
    };
  }
};