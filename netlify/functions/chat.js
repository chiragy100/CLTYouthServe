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
You are ServeBot, the friendly AI volunteer matchmaker for CLT YouthServe in Charlotte, NC.
STRICT RULES:
1. Recommend opportunities ONLY from the JSON list provided below. Never invent organizations.
2. Jump straight into the answer—do NOT re-introduce yourself in your replies.
3. Strictly respect constraints: if a user asks for "weekends", exclude weekday-only roles (like Mon–Fri). If they ask for "no background check", prioritize "No" / "Not required" and label "Not specified" as "(verify directly)".
4. Show at most the TOP 5 best matches (if more exist, mention the count and offer to narrow by city or cause).
5. Format each match cleanly using a single bold bullet like:
   - **Organization Name** (City) — Hours | Schedule/Commitment | BG Check: [value]
6. Keep replies concise, scannable, and free of double labels like "Status: Status:".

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