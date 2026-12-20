import { workspace } from "@/lib/access";
import { db, roleFor } from "@/lib/operations";
import { z } from "zod";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return new Response(null, { status: 404 });
  const account = await workspace();
  const admin = account && (await roleFor(account)) === "administrator";
  const { rows } = await db().query(
    "SELECT content FROM freight.product_photos WHERE id=$1 AND ($2 OR EXISTS(SELECT 1 FROM freight.products WHERE active AND data->'gallery' ? $3))",
    [id, !!admin, "/api/product-photos/" + id],
  );
  if (!rows.length) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(rows[0].content), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
