// Only accept hostnames served by our two production virtual hosts.
const sites = ["deltexlinkcargo.com", "deltexlinkcargo.co.uk"] as const;
export type Site = (typeof sites)[number];
export function siteFromHost(host?: string | null): Site | undefined {
  const name = host
    ?.toLowerCase()
    .replace(/:443$/, "")
    .replace(/^www\./, "");
  return sites.find((site) => site === name);
}
export function siteOrigin(site?: string | null, signupSite?: string | null) {
  const domain = siteFromHost(site) ?? siteFromHost(signupSite);
  return domain
    ? "https://" + domain
    : process.env.PORTAL_ORIGIN || "https://deltexlinkcargo.com";
}
