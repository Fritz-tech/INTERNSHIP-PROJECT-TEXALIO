/**
 * Turns a short request into a detailed image prompt and picks the image model
 * that suits it. Uses the free Gemini text model; if that is unavailable the
 * request is used as written.
 */
const PLANNER_MODEL = "gemini-3.5-flash-lite";
const PLANNER_TIMEOUT_MS = 12_000;
const MODEL_IDS = ["nano-banana-3", "seedream-5-5", "muse-image-2-0"];
const ASPECT_RATIOS = ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9"];

const INSTRUCTIONS = `You prepare requests for an image generator. Reply with one JSON object only:
{"model": string, "aspect_ratio": string, "prompt": string}

model, pick the best fit:
- "nano-banana-3": edits to an attached photo, exact instructions, several objects or people in set positions, diagrams, infographics, long or precise text.
- "seedream-5-5": realistic photos, portraits, people, fashion, food, products, places, nature, cinematic scenes.
- "muse-image-2-0": illustrations, cartoons, anime, logos, icons, stickers, posters, wallpapers, abstract and fantasy art.

aspect_ratio, one of ${ASPECT_RATIOS.join(", ")}: use the shape the user asks for, else the one that suits the subject (portrait of a person 3:4, landscape 3:2, phone wallpaper 9:16, logo 1:1).

prompt: rewrite the request in English as 60 to 140 words of concrete visual description: subject, action, setting, composition, camera or art style, lighting, colours, textures. Keep every detail the user gave and never contradict or replace it. Never change who or what they asked for. Put words that must appear in the image in quotes, spelled exactly as given, and add no other text. The generator cannot see earlier images or this chat: when the request changes an earlier image, describe the complete new scene from scratch, without words such as edit, change or previous. For an attached photo, say precisely what to change and that everything else, including faces, stays the same.`;

function guessModel(request, hasPhoto) {
  if (hasPhoto || /\b(diagram|infographic|chart|label|text|words?)\b/i.test(request)) {
    return "nano-banana-3";
  }
  if (/\b(logo|icon|cartoon|anime|illustration|sticker|poster|wallpaper|drawing|art)\b/i.test(request)) {
    return "muse-image-2-0";
  }
  return "seedream-5-5";
}

function parsePlan(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function planImage({ aiClient, request, history = [], hasPhoto }) {
  const fallback = {
    model: guessModel(request, hasPhoto),
    aspectRatio: undefined,
    prompt: request,
  };
  if (!aiClient) return fallback;

  const recent = history
    .slice(-4)
    .map((turn) => `${turn.role}: ${turn.text.slice(0, 500)}`)
    .join("\n");
  let timer;
  try {
    const answer = await Promise.race([
      aiClient.interactions.create({
        model: PLANNER_MODEL,
        system_instruction: INSTRUCTIONS,
        input: [
          recent ? `Earlier in this chat:\n${recent}\n` : "",
          hasPhoto
            ? "The user attached a photo to edit."
            : "No photo is attached, so nothing can be edited. Write the prompt as a brand new image, starting with its subject.",
          `Request: ${request}`,
        ]
          .filter(Boolean)
          .join("\n"),
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timed out")), PLANNER_TIMEOUT_MS);
      }),
    ]);
    const plan = parsePlan(answer?.output_text ?? "");
    const prompt = typeof plan?.prompt === "string" ? plan.prompt.trim() : "";
    return {
      model: MODEL_IDS.includes(plan?.model) ? plan.model : fallback.model,
      aspectRatio: ASPECT_RATIOS.includes(plan?.aspect_ratio) ? plan.aspect_ratio : undefined,
      // Seedream accepts at most 5000 characters.
      prompt: prompt.length >= 10 ? prompt.slice(0, 5000) : request,
    };
  } catch (err) {
    console.warn("Image planning skipped:", err?.message || err);
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}
