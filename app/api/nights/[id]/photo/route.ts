import { logFailure } from "@/lib/api";
import { dbConnect } from "@/lib/db";
import { objectId } from "@/lib/validators";
import { Night } from "@/models/Night";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A Night's photo. Its address changes whenever the photo does, so it can be cached for good. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    if (!objectId.safeParse(params.id).success) return new Response(null, { status: 404 });
    await dbConnect();
    const photo = (await Night.findById(params.id).select("photo"))?.photo;
    if (!photo) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(photo), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
    });
  } catch (e) {
    logFailure("night photo", e);
    return new Response(null, { status: 500 });
  }
}
