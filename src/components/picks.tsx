"use client";
import Image from "next/image";
import Link from "next/link";
import { useShipment } from "./shipment";
import { listingPath } from "@/lib/commerce";
import { Icon } from "./icon";
type PickItem = {
  id: string;
  name: string;
  kind: string;
  price: number;
  photo?: string;
  origin?: string;
};
export function Picks({ items }: { items: PickItem[] }) {
  const { format } = useShipment();
  return (
    <div className="picks">
      {items.map((item) => (
        <Link key={item.id} href={listingPath(item.id)}>
          <div>
            {item.photo ? (
              <Image src={item.photo} alt="" unoptimized fill />
            ) : (
              <Icon name="Specialist" />
            )}
            <small>
              {item.origin === "China" ? "China" : "UK"} ·{" "}
              {item.kind === "Pallet" ? "Bulk lot" : "Single item"}
            </small>
          </div>
          <strong>{item.name}</strong>
          <span>
            {format(item.price, item.origin === "China" ? "CNY" : "GBP")}
          </span>
        </Link>
      ))}
    </div>
  );
}
