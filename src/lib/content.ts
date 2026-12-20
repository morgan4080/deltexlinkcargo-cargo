export const services = [
  {
    slug: "air-freight",
    name: "Air freight",
    description:
      "Compare standard, express, next-flight-out and charter options.",
    mode: "Air",
  },
  {
    slug: "sea-freight",
    name: "Sea freight",
    description:
      "Move a full container, a shared load, vehicles or oversized cargo.",
    mode: "Sea",
  },
] as const;
export const origins = ["United Kingdom", "China"] as const;
export const markets = [...origins, "Kenya"] as const;
export const regions = [
  ["UK to Kenya", ["United Kingdom"]],
  ["China to Kenya", ["China"]],
] as const;
export const cities = markets;
export type Service = (typeof services)[number];
export type Mode = NonNullable<Service["mode"]>;
export type Route = { mode: Mode | ""; origin: string; destination: string };
export type ContactInfo = {
  phone?: string;
  email?: string;
  aog?: string;
  address?: string;
  quote: boolean;
  contact: boolean;
};
export const emptyRoute: Route = { mode: "", origin: "", destination: "Kenya" };
export type ServiceRequest = {
  service: Service;
  option: string;
  inputs?: string[];
};
