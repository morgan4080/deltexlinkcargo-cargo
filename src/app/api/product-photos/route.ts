import sharp from "sharp";
import { workspace } from "@/lib/access";
import { operation } from "@/lib/operations";

export async function POST(request: Request) {
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("x-gallery-upload") !== "1"
  )
    return new Response(null, { status: 403 });
  const user = await workspace();
  if (!user || user.role !== "staff")
    return new Response(null, { status: 403 });
  const max = 8 * 1024 * 1024;
  const length = Number(request.headers.get("content-length"));
  if (!length || length > max) return new Response(null, { status: 413 });
  return operation(user, async (sql, role) => {
    if (role !== "administrator") return new Response(null, { status: 403 });
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > max) return new Response(null, { status: 413 });
    const photo = sharp(bytes, { limitInputPixels: 40000000 });
    const format = (await photo.metadata().catch(() => null))?.format;
    if (!format || !["jpeg", "png", "webp"].includes(format))
      return new Response(null, { status: 415 });
    const content = await photo
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer()
      .catch(() => null);
    if (!content) return new Response(null, { status: 422 });
    const { rows } = await sql.query(
      "INSERT INTO freight.product_photos(content) VALUES ($1) RETURNING id",
      [content],
    );
    return Response.json({ path: "/api/product-photos/" + rows[0].id });
  });
}
