import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { errorResponse, getClient, imageUrl, LANG_NAME, parseLang, pickModel, UserFacingError } from "@/lib/ai";
import { FLOORS, HEX_RE } from "@/lib/materials";
import { FLOOR_IDS } from "@/lib/types";

export const maxDuration = 300;

const StyleSchema = z.object({
  styleName: z.string().describe("Short style name, 2-4 words."),
  summary: z.string().describe("Two sentences describing the palette and materials chosen."),
  rooms: z.array(
    z.object({
      id: z.string(),
      floor: z.enum(FLOOR_IDS),
      floorColor: z.string().describe("Base colour of the floor material, #rrggbb."),
      wallColor: z.string().describe("Wall paint colour, #rrggbb."),
    }),
  ),
});

const SYSTEM = `You are an interior designer choosing finishes for an apartment from the client's reference pictures. A 3D viewer will apply your choices, so you pick from the materials it can render.

Floor materials (id — what it looks like):
${Object.values(FLOORS)
  .map((f) => `- ${f.id} — ${f.en}, default colour ${f.color}`)
  .join("\n")}

Each floor takes a base colour that tints the whole material, so choose the id for the pattern and the colour for the tone you see in the references. Walls are painted a single flat colour per room.

Read the references for their overall palette, the floor material and tone, and the wall colours, then give every room in the list a finish that makes the apartment feel like one coherent project in that style. Stay practical: wet rooms get tile, marble or concrete rather than wood or carpet. Vary rooms where the references suggest it (an accent wall colour in the bedroom, for example) instead of repeating one finish everywhere.

Return exactly one entry per room, using the ids given. Colours are six-digit hex.`;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const lang = parseLang(body?.lang);
  try {
    const images: unknown[] = Array.isArray(body?.images) ? body.images.slice(0, 4) : [];
    const rooms: { id: string; name: string; type: string; area: number }[] = Array.isArray(body?.rooms)
      ? body.rooms
      : [];
    if (images.length === 0) throw new UserFacingError("needRef");
    if (rooms.length === 0) throw new UserFacingError("needPlan");

    const client = getClient();
    const model = await pickModel(client);
    const response = await client.responses.parse({
      model,
      instructions: `${SYSTEM}\n\nWrite styleName and summary in ${LANG_NAME[lang]}.`,
      input: [
        {
          role: "user",
          content: [
            ...images.map((img) => ({ type: "input_image" as const, image_url: imageUrl(img), detail: "auto" as const })),
            {
              type: "input_text",
              text: `Rooms to finish:\n${JSON.stringify(
                rooms.map(({ id, name, type, area }) => ({ id, name, type, area })),
              )}`,
            },
          ],
        },
      ],
      text: { format: zodTextFormat(StyleSchema, "finishes") },
    });

    const parsed = response.output_parsed;
    if (!parsed) throw new UserFacingError("incomplete", 502);

    const known = new Set(rooms.map((r) => r.id));
    const finishes = parsed.rooms
      .filter((r) => known.has(r.id))
      .map((r) => ({
        id: r.id,
        floor: r.floor,
        floorColor: HEX_RE.test(r.floorColor) ? r.floorColor.toLowerCase() : FLOORS[r.floor].color,
        ...(HEX_RE.test(r.wallColor) ? { wallColor: r.wallColor.toLowerCase() } : {}),
      }));

    return Response.json({ styleName: parsed.styleName, summary: parsed.summary, rooms: finishes });
  } catch (error) {
    return errorResponse(error, lang);
  }
}
