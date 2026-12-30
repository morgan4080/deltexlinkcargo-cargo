import { createHash } from "node:crypto";
import kendamil from "../../scripts/kendamil.json";
import products from "../../scripts/aptamil.json";
import { db } from "./operations";
import type { Item } from "./commerce";

// Apply catalogue revisions once. Later edits and unpublishing survive restarts.
export async function migrateAptamil() {
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SET LOCAL deltex.actor='Infant milk catalogue migration'",
    );
    for (const product of [...products, ...kendamil]) {
      const code = product.catalogue.variants[0].code;
      const hex = createHash("sha256")
        .update("uk-price-list/" + code)
        .digest("hex");
      const id =
        hex.slice(0, 12) + "5" + hex.slice(13, 16) + "8" + hex.slice(17, 32);
      const record = (
        await client.query<Item>(
          "SELECT data FROM freight.products WHERE id=$1 FOR UPDATE",
          [id],
        )
      ).rows[0];
      if (!record) {
        await client.query(
          "INSERT INTO freight.products(id,data,active,stock) VALUES($1,$2,true,0) ON CONFLICT DO NOTHING",
          [id, product],
        );
        continue;
      }
      const previous = record.data.catalogue;
      // Apply this supplier sheet once, including the previously edited Advanced listing.
      // Preserve publication state, stock, sales settings and later staff price changes.
      const revision =
        "advancedRevision" in product.catalogue
          ? product.catalogue.advancedRevision
          : undefined;
      if (
        revision &&
        previous &&
        !previous.staffOnly &&
        previous.advancedRevision !== revision
      ) {
        const changes = product.catalogue.variants;
        const variants = previous.variants.map((variant) => {
          const updated = changes.find((v) => v.code === variant.code);
          return updated ? { ...variant, ...updated } : variant;
        });
        for (const updated of changes) {
          if (!variants.some((v) => v.code === updated.code))
            variants.push(updated);
        }
        await client.query(
          "UPDATE freight.products SET data=$2,version=version+1 WHERE id=$1",
          [
            id,
            {
              ...record.data,
              price: product.price,
              image: product.image,
              catalogue: { ...previous, variants, advancedRevision: revision },
            },
          ],
        );
        continue;
      }
      if (!previous?.staffOnly || previous.variants[0]?.code !== code) continue;
      const listing = structuredClone(product);
      if (previous.edited && !revision && !("boxOnly" in listing.catalogue)) {
        for (const variant of listing.catalogue.variants) {
          const saved = previous.variants.find((v) => v.code === variant.code);
          if (saved?.air && saved.casePrice) {
            variant.air = saved.air;
            variant.casePrice = saved.casePrice;
          }
        }
        listing.price = Math.min(
          ...listing.catalogue.variants.map((v) => v.air),
        );
        Object.assign(listing.catalogue, { edited: true });
      }
      await client.query(
        "UPDATE freight.products SET active=true,data=$2,version=version+1 WHERE id=$1",
        [id, listing],
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
