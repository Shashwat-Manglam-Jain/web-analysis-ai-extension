function setTitle(title) {
  const el = document.querySelector(".title");
  if (el && title) el.textContent = title;
}

function setAnalysis(text) {
  const el = document.querySelector(".analysis");
  if (el) el.textContent = text || "";
}

function getStoredGroqApiKey() {
  return new Promise((resolve) => {
    chrome.storage.local.get(["groqApiKey"], (result) => {
      resolve((result?.groqApiKey || "").trim());
    });
  });
}

function setStoredGroqApiKey(value) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ groqApiKey: value.trim() }, resolve);
  });
}

async function ensureGroqApiKey() {
  const existingKey = await getStoredGroqApiKey();
  if (existingKey) return existingKey;

  const userKey = window.prompt(
    "Enter your Groq API key. It will be stored only in your browser extension storage.",
    "",
  );

  if (!userKey || !userKey.trim()) {
    setAnalysis("Groq API key is required to run analysis.");
    return "";
  }

  const trimmedKey = userKey.trim();
  await setStoredGroqApiKey(trimmedKey);
  return trimmedKey;
}

document.addEventListener("DOMContentLoaded", async () => {
  setAnalysis("Loading page data...");
  const apiKey = await ensureGroqApiKey();
  if (!apiKey) return;

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs?.[0];
    setTitle(tab?.title);
    if (!tab?.id) return;

    chrome.tabs.sendMessage(tab.id, { type: "GET_PAGE_DATA" }, (resp) => {
      if (chrome.runtime.lastError) {
        setAnalysis("Open a normal webpage.");
        return;
      }

      chrome.runtime.sendMessage({
        type: "ANALYZE_WITH_GROQ",
        html: resp.html,
        css: resp.pageCss
      });
    });
  });
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "ANALYSIS_RESULT") {
    setAnalysis(msg.result);
  }
});
