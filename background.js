function getStoredGroqApiKey() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["groqApiKey"], (result) => {
      resolve((result?.groqApiKey || "").trim());
    });
  });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "ANALYZE_WITH_GROQ") {
    analyzeWithGroq(msg.html, msg.css)
      .then(() => sendResponse({ ok: true }))
      .catch((err) =>
        sendResponse({ ok: false, error: err?.message || String(err) }),
      );
    return true;
  }
});
function extractWebsiteMeaning(html) {
  if (!html) return "";

  const title = html.match(/<title[^>]*>(.*?)<\/title>/i)?.[1] || "";

  const description =
    html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    )?.[1] || "";

  const headings = [...html.matchAll(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi)]
    .map((m) => m[1].replace(/<[^>]+>/g, "").trim())
    .slice(0, 5)
    .join("\n");

  // Extract ONLY first readable paragraph-like content
  const bodyText = html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1500); // VERY SMALL ON PURPOSE

  return `
${title}

${description}

${headings}

${bodyText}
`;
}
console.log(extractWebsiteMeaning)
async function analyzeWithGroq(html) {
  try {
    const groqApiKey = await getStoredGroqApiKey();
    if (!groqApiKey) {
      throw new Error(
        "Missing Groq API key. Open the extension popup and enter your key.",
      );
    }

    const contentText = extractWebsiteMeaning(html);

    if (!contentText) {
      throw new Error("No readable content found on page");
    }

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: JSON.stringify({
        model: "qwen/qwen3-32b",  //openai/gpt-oss-120b
        messages: [
          {
            role: "system",
            content:
              "You explain websites to normal users. You are NOT allowed to talk about code, HTML, CSS, scripts, metadata, analytics, frameworks, or structure.",
          },
          {
            role: "user",
            content: `
Explain what this website is about in plain English.

Imagine you are explaining this website to someone who:
- Is NOT a developer
- Does NOT understand coding, HTML, CSS, or technical terms
- Is visiting the website for the first time
- Just wants to know what the website does and whether it is useful to them

Rules you MUST follow:
- Do NOT mention HTML, CSS, scripts, tags, code, frameworks, analytics, or development
- Do NOT explain how the website is built
- Do NOT describe page structure or technical details
- Do NOT say this is an AI-generated response
- Do NOT say “based on the HTML” or “from the code”
- If information is unclear, use your general knowledge and common sense to infer the purpose

Explain the website as if you are the website itself explaining its purpose to a new user.

Answer ONLY in this exact format:

Website Purpose:
<clear explanation of what this website does and why it exists>

Target Audience:
<who this website is meant for>

Main Features:
- feature
- feature
- feature

One-line Summary:
<a single, simple sentence explaining the website>

Website Information:
${contentText}

`,
          },
        ],
        temperature: 0.7,
        max_tokens: 750,
      }),
    });

    const data = await res.json();

    const result =
      data?.choices?.[0]?.message?.content || "Could not generate summary.";

    chrome.runtime.sendMessage({
      type: "ANALYSIS_RESULT",
      result,
    });
  } catch (err) {
    chrome.runtime.sendMessage({
      type: "ANALYSIS_RESULT",
      result: err.message || "Groq API error",
    });
  }
}
