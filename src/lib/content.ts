export const origins = ["United Kingdom", "China"] as const;
export const markets = [...origins, "Kenya"] as const;
export const regions = [
  ["UK to Kenya", ["United Kingdom"]],
  ["China to Kenya", ["China"]],
] as const;
export const cities = markets;
export type ContactInfo = {
  phone?: string;
  email?: string;
  aog?: string;
  address?: string;
  contact: boolean;
};
