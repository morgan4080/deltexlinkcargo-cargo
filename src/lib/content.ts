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
  {
    slug: "road-freight",
    name: "Road freight",
    description:
      "Choose a full truck, groupage or GPS-tracked express transport.",
    mode: "Road",
  },
  {
    slug: "warehousing-and-distribution",
    name: "Warehousing and distribution",
    description: "Store, pick, pack and distribute goods near transport hubs.",
    mode: null,
  },
  {
    slug: "customs-clearance",
    name: "Customs clearance",
    description:
      "Get help with declarations, classification and cargo release.",
    mode: null,
  },
  {
    slug: "specialist-logistics",
    name: "Specialist logistics",
    description:
      "Arrange dangerous goods, pharmaceutical cold chain or urgent aircraft parts.",
    mode: "Specialist",
  },
] as const;
export const regions = [
  ["East and Southern Africa", ["Kenya", "Tanzania", "Uganda"]],
  ["West Africa", ["Nigeria", "Ghana", "Senegal", "Ivory Coast", "Cameroon"]],
  ["Middle East", ["United Arab Emirates", "Saudi Arabia"]],
  ["Global connections", ["Europe", "Asia", "The Americas"]],
] as const;
export const cities = [
  "Nairobi, Kenya",
  "Mombasa, Kenya",
  "Dar es Salaam, Tanzania",
  "Kampala, Uganda",
  "Lagos, Nigeria",
  "Accra, Ghana",
  "Dakar, Senegal",
  "Abidjan, Ivory Coast",
  "Douala, Cameroon",
  "Dubai, UAE",
  "Abu Dhabi, UAE",
  "Riyadh, Saudi Arabia",
  "Jeddah, Saudi Arabia",
  "London, UK",
  "Rotterdam, Netherlands",
  "Shanghai, China",
  "New York, USA",
] as const;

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
export const emptyRoute: Route = { mode: "", origin: "", destination: "" };
export type ServiceRequest = {
  service: Service;
  option: string;
  inputs?: string[];
};
