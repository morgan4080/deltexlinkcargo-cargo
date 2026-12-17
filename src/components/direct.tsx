import type { ContactInfo } from "@/lib/content";
export function Direct({ config: c }: { config: ContactInfo }) {
  return (
    <div className="direct">
      {c.phone && <a href={"tel:" + c.phone}>{c.phone}</a>}
      {c.email && <a href={"mailto:" + c.email}>{c.email}</a>}
      {c.aog && <a href={"tel:" + c.aog}>24/7 AOG support · {c.aog}</a>}
      {c.address}
    </div>
  );
}
