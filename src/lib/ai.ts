import OpenAI from "openai";
import { SERVER_ERRORS, type Lang, type ServerErrorKey } from "./i18n";

export class UserFacingError extends Error {
  constructor(
    public key: ServerErrorKey,
    public status = 400,
    public detail = "",
  ) {
    super(key);
  }
}

export const parseLang = (v: unknown): Lang => (v === "ru" ? "ru" : "hy");
export const LANG_NAME: Record<Lang, string> = { hy: "Armenian (Eastern)", ru: "Russian" };

export function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) throw new UserFacingError("noKey", 503);
  return new OpenAI();
}

/** Vision + structured-output models, best first. OPENAI_MODEL in .env.local overrides the choice. */
const PREFERRED = ["gpt-5.5", "gpt-5.2", "gpt-5.1", "gpt-5", "gpt-4.1", "gpt-4o"];
let picked: string | null = null;

export async function pickModel(client: OpenAI): Promise<string> {
  if (process.env.OPENAI_MODEL) return process.env.OPENAI_MODEL;
  if (picked) return picked;
  try {
    const available = new Set<string>();
    for await (const m of client.models.list()) available.add(m.id);
    picked = PREFERRED.find((id) => available.has(id)) ?? PREFERRED[0];
  } catch (error) {
    // A bad key should surface as such; a key that merely can't list models still gets a default.
    if (error instanceof OpenAI.AuthenticationError) throw error;
    picked = PREFERRED[0];
  }
  return picked;
}

export function imageUrl(dataUrl: unknown): string {
  if (typeof dataUrl !== "string" || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
    throw new UserFacingError("badImage");
  }
  return dataUrl;
}

export function errorResponse(error: unknown, lang: Lang): Response {
  const dict = SERVER_ERRORS[lang];
  let status = 500;
  let message: string = dict.unknown;
  if (error instanceof UserFacingError) {
    status = error.status;
    message = dict[error.key] + error.detail;
  } else if (error instanceof OpenAI.AuthenticationError) {
    status = 401;
    message = dict.auth;
  } else if (error instanceof OpenAI.PermissionDeniedError || error instanceof OpenAI.NotFoundError) {
    status = 403;
    message = dict.permission;
  } else if (error instanceof OpenAI.RateLimitError) {
    status = 429;
    message = dict.rate;
  } else if (error instanceof OpenAI.BadRequestError) {
    status = 400;
    message = dict.badRequest + error.message;
  } else if (error instanceof OpenAI.APIConnectionError) {
    status = 502;
    message = dict.connection;
  } else if (error instanceof OpenAI.APIError) {
    status = 502;
    message = dict.api;
  } else {
    console.error(error);
  }
  return Response.json({ error: message }, { status });
}
