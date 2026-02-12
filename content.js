chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "GET_PAGE_DATA") {
    sendResponse({
      type: "PAGE_DATA",
      html: document.documentElement.outerHTML,
      title: document.title
    });
  }
});
