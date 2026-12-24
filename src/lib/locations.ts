export type LocationRecord = { market: string; name: string; address: string };
export type PublicLocation = LocationRecord;
const separator = "\n---\n";
export function warehouseAddress(address: string, instructions: string) {
  return instructions || address.includes(" · ")
    ? address + separator + instructions
    : address;
}

export function locationFields(row: LocationRecord) {
  const normalized = row.address.replaceAll("\r", "");
  const split = normalized.indexOf(separator);
  if (split >= 0)
    return {
      address: normalized.slice(0, split),
      instructions: normalized.slice(split + separator.length),
    };
  // Existing imports use a middle dot before warehouse-only instructions.
  const [street, ...notes] = normalized.split(" · ");
  let address = street.trim();
  if (
    row.market === "Kenya" &&
    row.name === "Kenya delivery" &&
    address === "Delivery address to be confirmed with the customer"
  ) {
    return {
      address:
        "Jobplus Plaza, 1st floor, Room 5, Landies Road, opposite City Stadium, Nairobi\n+254 714 076 995",
      instructions: row.address,
    };
  }
  if (
    row.market === "China" &&
    row.name === "Yiwu LCL" &&
    notes[0]?.startsWith("Daily") &&
    !address.includes("+86")
  )
    address += "\n+86 130 6062 9829";
  return { address, instructions: notes.join(" · ") };
}
export function publicLocations(rows: LocationRecord[]): PublicLocation[] {
  return rows.flatMap((row) => {
    const { address } = locationFields(row);
    if (!address || address === "Development only") return [];
    return [{ market: row.market, name: row.name, address }];
  });
}
