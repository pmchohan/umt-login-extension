const ext = globalThis.browser ?? globalThis.chrome;

async function requiresLegacyDataConsent() {
  if (typeof ext.runtime.getBrowserInfo !== "function") return false;
  const permissions = await ext.permissions.getAll();
  return !Object.hasOwn(permissions, "data_collection");
}

async function extractOcrText(imageDataUrl) {
  if (
    typeof imageDataUrl !== "string" ||
    !imageDataUrl.startsWith("data:image/png;base64,")
  ) {
    throw new Error("OCR requires a PNG image.");
  }

  const { apiKey = "", dataConsent = false } = await ext.storage.local.get({
    apiKey: "",
    dataConsent: false,
  });
  if (await requiresLegacyDataConsent() && !dataConsent) {
    throw new Error("Review and accept data use in the popup before OCR.");
  }
  if (typeof apiKey !== "string" || !apiKey.trim()) {
    throw new Error("Set your Groq API key in the extension popup.");
  }

  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "qwen/qwen3.8-27b",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "Extract all visible text." },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "submit_ocr_result",
              description: "Return only the OCR text extracted from the image.",
              parameters: {
                type: "object",
                properties: {
                  text: { type: "string", description: "Exact extracted text." },
                },
                required: ["text"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: {
          type: "function",
          function: { name: "submit_ocr_result" },
        },
        temperature: 0,
        max_completion_tokens: 1000,
        top_p: 1,
        reasoning_effort: "none",
        stream: false,
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Groq HTTP ${response.status}: ${await response.text()}`);
  }

  const data = await response.json();
  const argumentsJson = data.choices?.[0]?.message?.tool_calls?.[0]?.function
    ?.arguments;
  if (typeof argumentsJson !== "string") {
    throw new Error("Model did not return an OCR result.");
  }

  const result = JSON.parse(argumentsJson);
  if (typeof result.text !== "string") {
    throw new Error("Model returned an invalid OCR result.");
  }
  return result.text;
}

ext.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PORTAL_AUTOFILL_GET_DATA_CONSENT_STATUS") {
    (async () => {
      try {
        sendResponse({ required: await requiresLegacyDataConsent() });
      } catch (error) {
        sendResponse({
          error: error instanceof Error ? error.message : String(error),
        });
      }
    })();
    return true;
  }

  if (message?.type !== "PORTAL_AUTOFILL_EXTRACT_OCR") return;

  (async () => {
    try {
      sendResponse({ text: await extractOcrText(message.imageDataUrl) });
    } catch (error) {
      sendResponse({
        error: error instanceof Error ? error.message : String(error),
      });
    }
  })();
  return true;
});
