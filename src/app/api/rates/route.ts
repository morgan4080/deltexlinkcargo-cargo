import { lanes, fxRows } from "@/lib/pricing-store";
import { connection } from "next/server";
export async function GET() {
  await connection();
  if (!process.env.FREIGHT_DATABASE_URL)
    return Response.json({ lanes: [], fx: [] });
  const [routes, fx] = await Promise.all([lanes(), fxRows()]);
  return Response.json(
    { lanes: routes, fx },
    { headers: { "Cache-Control": "no-store" } },
  );
}
