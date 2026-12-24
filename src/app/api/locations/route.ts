import { connection } from "next/server";
import { db } from "@/lib/operations";
import { publicLocations, type LocationRecord } from "@/lib/locations";
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  if (!process.env.FREIGHT_DATABASE_URL) return Response.json([], { headers });
  try {
    const { rows } = await db()
      .query<LocationRecord>(`SELECT market,name,address FROM freight.warehouses
 WHERE active AND market IN ('United Kingdom','China','Kenya') AND name NOT LIKE '%(Demo)'
 ORDER BY CASE market WHEN 'United Kingdom' THEN 1 WHEN 'China' THEN 2 ELSE 3 END,name,id`);
    return Response.json(publicLocations(rows), { headers });
  } catch {
    return Response.json([], { status: 503, headers });
  }
}
