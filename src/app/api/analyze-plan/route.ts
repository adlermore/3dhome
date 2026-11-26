import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { errorResponse, getClient, imageUrl, LANG_NAME, parseLang, pickModel, UserFacingError } from "@/lib/ai";
import { normalizePlan } from "@/lib/normalize";
import { ROOM_TYPES } from "@/lib/types";

export const maxDuration = 300;

const Point = z.object({ x: z.number(), y: z.number() });

const PlanSchema = z.object({
  notes: z.string().describe("One or two sentences: how the scale was determined and anything uncertain."),
  ceilingHeight: z.number().describe("Ceiling height in metres; 2.7 if not stated on the drawing."),
  rooms: z.array(
    z.object({
      name: z.string().describe("Room name only, as labelled on the plan when legible — without its area or dimensions."),
      type: z.enum(ROOM_TYPES),
      polygon: z.array(Point).describe("Room contour vertices in order, metres."),
    }),
  ),
  openings: z.array(
    z.object({
      kind: z.enum(["door", "window"]),
      a: Point,
      b: Point,
    }),
  ),
});

const SYSTEM = `You convert a picture of an apartment floor plan into geometry that a program will extrude into a 3D model. The picture may be a developer's brochure plan, a technical-inventory drawing, a hand sketch, or a photo of a printed plan taken at an angle.

Coordinate system: metres, origin at the top-left corner of the apartment's bounding box, x grows to the right, y grows downward, exactly as the drawing is oriented. If the photo is rotated or skewed, mentally straighten it first.

Scale: use dimensions printed on the plan when there are any (they are often in millimetres or centimetres). Room areas printed in m² are a good cross-check. When nothing is printed, infer the scale from standard elements: an interior door leaf is about 0.8 m, an entrance door about 0.9 m, a bathtub about 1.7 m long.

Rooms: trace every enclosed space, including hallways, bathrooms, closets and balconies. Trace each contour along the centre lines of the walls, not along the inner faces, so that two rooms separated by a wall share that edge. Shared corners must have identical coordinates in both rooms — the 3D builder relies on this to make one wall out of two edges. Use as few vertices as describe the shape (4 for a rectangle), list them in order around the room, and round to 0.05 m. Most apartment walls are axis-aligned, so keep them exactly horizontal or vertical unless the drawing clearly shows an angle.

Openings: for every door, doorless passage and window, give a segment (a → b) lying on the room edge it cuts through, with its real width. Mark doors and open passages as "door" and windows and glazed balcony doors as "window". Include the entrance door.

If the image is not a floor plan, return empty rooms and openings and say so in notes.`;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const lang = parseLang(body?.lang);
  try {
    const image = imageUrl(body?.image);
    const client = getClient();
    const model = await pickModel(client);

    const response = await client.responses.parse({
      model,
      instructions: `${SYSTEM}\n\nWrite room names and notes in ${LANG_NAME[lang]}.`,
      input: [
        {
          role: "user",
          content: [
            { type: "input_image", image_url: image, detail: "high" },
            { type: "input_text", text: "Trace this floor plan." },
          ],
        },
      ],
      text: { format: zodTextFormat(PlanSchema, "floor_plan") },
    });

    const parsed = response.output_parsed;
    if (!parsed) throw new UserFacingError("incomplete", 502);

    const plan = normalizePlan(parsed, lang);
    if (plan.rooms.length === 0) throw new UserFacingError("noPlan", 422);
    return Response.json({ plan, notes: parsed.notes, model });
  } catch (error) {
    return errorResponse(error, lang);
  }
}
