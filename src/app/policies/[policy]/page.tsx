import { Shell } from "@/components/shell";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import "../policies.css";
const policies = {
  privacy: {
    title: "Privacy and your data",
    lead: "How we use your information, how to get a copy and how to close your account.",
    sections: [
      [
        "Who handles your data",
        "Deltex Link Cargo Limited manages customer information for deltexlinkcargo.com and deltexlinkcargo.co.uk. Both sites use the same account. Contact us at info@deltexlinkcargo.com or write to Jobplus Plaza, Landies Road, opposite City Stadium, first floor, room 5, Nairobi, Kenya.",
      ],
      [
        "What we collect",
        "We receive your name, contact and company details, sign-in information, preferences, inquiries, product links, order notes, delivery addresses and payment references. We may receive tracking, customs and payment updates from suppliers, carriers, agents or payment providers. We record service activity, device and network information for security. Only share another person’s details if you have authority to do so.",
      ],
      [
        "Why we use it",
        "We use information needed to answer requests, prepare quotes, source goods, take payment and deliver orders under our contract or at your request before a contract. Missing contact, customs or delivery details may prevent fulfilment. We keep records required for accounting and customs obligations. Our legitimate interests include protecting accounts, preventing fraud, handling disputes and maintaining reliable services, balanced against your rights.",
      ],
      [
        "Messages and preferences",
        "Where we rely on consent for optional updates, you can withdraw it in My account without affecting earlier processing. Essential verification, security, billing and requested service communications may still be necessary. We do not use your notification choices as permission to send advertising.",
      ],
      [
        "Service providers and transfers",
        "We share relevant details with suppliers, warehouses, couriers, customs agents and authorities, payment providers and services supporting hosting, network protection and email, including Cloudflare and Brevo. Work may involve the UK, China, Kenya and other provider locations. Where applicable, transfers require an appropriate legal basis, such as an adequacy decision, approved contractual safeguards or a permitted exception. Contact us for the arrangements relevant to your order and copies of available safeguards.",
      ],
      [
        "Cookies and browser storage",
        "A session cookie keeps you signed in for up to eight hours. We store your currency choice in this browser and may hold a shopping draft temporarily in the tab. Network protection services may use essential cookies. Clear site data on each domain to remove local settings. Blocking essential cookies may prevent sign-in.",
      ],
      [
        "Retention and deletion",
        "We keep your profile while your account is active. Confirming deletion removes the login, profile, preferences and account-linked message records when no work is outstanding. Open requests, shipments or orders go to staff for review. We retain transaction, tax, customs and audit records only as needed for legal duties, claims, fraud prevention or unfinished work. Copies may remain in protected backups until rotation. Closing an account does not cancel an order or extinguish a debt.",
      ],
      [
        "Access and portability",
        "Use My account to download a machine-readable JSON copy of account-linked information. Separately issued invoices, correspondence, unclaimed quotes and records in other systems may need manual identification. Email us with the relevant references to request a full search, a correction, a portable copy or a transfer where applicable. We may check your identity and protect other people’s information. Never send a password or verification code.",
      ],
      [
        "Your other rights",
        "Depending on applicable law, including the UK GDPR, EU GDPR or Kenya’s Data Protection Act, you may request erasure or restriction, object to processing, withdraw consent or ask for human review of decisions. Email us if you cannot sign in. We will respond within the applicable deadline, normally within one month for GDPR requests, and explain any lawful extension or refusal. You can complain to the UK Information Commissioner, Kenya’s Office of the Data Protection Commissioner or your local supervisory authority.",
      ],
    ],
  },
  terms: {
    title: "Customer terms",
    lead: "For sourcing, shopping by link and marketplace orders from the UK and China to Kenya.",
    sections: [
      [
        "Who you are dealing with",
        "Deltex Link Cargo Limited operates both sites. Our team is at Jobplus Plaza, Landies Road, opposite City Stadium, first floor, room 5, Nairobi, Kenya. Reach us on +254 714 076 995. The UK receiving point at JS Windows, Betam Road, Hayes UB3 1SR is for authorised deliveries. Contact us before sending goods or returns.",
      ],
      [
        "Requests and offers",
        "A request is an invitation to check availability and prepare a quote. It does not reserve goods or authorise a purchase. Before accepting, check the product, quantity, condition, supplier, delivery basis and total. Ask us to clarify whether we act as your buying agent or sell the goods directly. The written offer and these terms govern the agreed service, subject to mandatory rights. Keep a copy of your offer.",
      ],
      [
        "Pricing and payment",
        "Display currencies and estimated freight help you compare options. Where an order offers Kenyan shillings and pounds sterling, pay the full amount in one currency using the corresponding account. Later exchange-rate changes do not change an issued total. Only pay through the instructions shown in the portal or on a verified invoice. We record cleared payments in full. If you paid a different amount, contact us for reconciliation before sending more money. Never share a PIN or one-time code.",
      ],
      [
        "Product details and bulk purchases",
        "Product photos can be illustrative. Confirm model, size, compatibility, expiry dates and pack sizes. For pallets, review the manifest, disclosed defects, quantities and minimum order before acceptance. We will seek approval before material substitutions or price increases. If supply fails, we will explain the available alternatives or applicable refund.",
      ],
      [
        "Safe and lawful shipments",
        "Provide accurate descriptions, values, ownership, recipient details and required permits. Tell us before ordering batteries, medicines, food, liquids or other regulated goods. We may refuse or pause unsafe, prohibited, misdeclared or unlawful goods. Where permitted, you are responsible for reasonable documented costs caused by inaccurate declarations or missing documents within your control.",
      ],
      [
        "Delivery and collection",
        "Transit estimates can change due to supplier delays, carrier disruption and customs checks. We will communicate material changes and available remedies. Duties, storage, local delivery and insurance are included only where stated, subject to mandatory pricing rules. Confirm any additional cost before agreeing. Collect promptly after notice. We will notify you of applicable storage arrangements and follow required notice procedures for uncollected goods.",
      ],
      [
        "Loss, damage and responsibility",
        "Use suitable protective packaging and discuss cover for valuable or fragile items before dispatch. Keep receipts, packaging and photographs if anything is missing or damaged. We assess claims against the agreement, applicable law and any mandatory transport rules. To the extent lawful, we do not cover unforeseeable losses or business losses under consumer contracts. We do not exclude liability for fraud, death or injury caused by negligence or any responsibility that cannot legally be excluded.",
      ],
      [
        "Account security and complaints",
        "Keep your login private and notify us promptly of suspected misuse. We can restrict access to prevent fraud or unlawful activity. Send complaints with your order reference, what happened and the remedy requested. We will investigate and explain our decision. These terms preserve your right to use a competent court, regulator or available dispute process. Changes apply to future orders unless agreed or required by law.",
      ],
    ],
  },
  returns: {
    title: "Cancellations, returns and refunds",
    lead: "Contact us promptly with your order reference so we can stop a purchase, arrange a return or investigate a problem.",
    sections: [
      [
        "Before purchase",
        "Use Cancel request in My orders where available. Otherwise contact us immediately. We will check whether goods have been ordered or dispatched. Closing an account does not cancel a purchase.",
      ],
      [
        "After a supplier order",
        "We will check the stage of fulfilment, our role in the transaction and your applicable rights. For an authorised buying service, supplier conditions may affect a voluntary return. We will explain any reasonable, previously disclosed and legally recoverable costs before proceeding. Supplier terms cannot override mandatory consumer remedies.",
      ],
      [
        "Changing your mind",
        "Where UK distance-selling cancellation rights apply to goods, you generally have 14 days after receipt to tell us you wish to cancel and a further 14 days to send the goods back. A clear statement by email is sufficient. Include your name, address, order number, goods and date received. No reason is required when exercising this right.",
      ],
      [
        "Exceptions and services",
        "Certain personalised or rapidly perishable goods and sealed hygiene items opened after delivery may be exempt where the law allows. For eligible services the cancellation period generally starts when the contract is made. If you expressly request an early start, a proportionate charge may apply for work performed. Loss of the cancellation right on full performance requires the applicable consent and acknowledgement. These exceptions do not remove rights for faulty goods.",
      ],
      [
        "Wrong, faulty, missing or damaged items",
        "Tell us what happened and when, with photos and proof of purchase where available. Keep the goods and packaging if safe. For a safety concern, stop using the item and contact us. We will investigate and arrange the remedy required, which may include repair, replacement, price reduction or refund. Reporting promptly helps preserve carrier evidence and does not shorten mandatory rights.",
      ],
      [
        "Sending goods back",
        "Ask for the correct address and shipping instructions before dispatch. A warehouse may not accept returns without routing details. Use a traceable service and keep proof. For a change of mind you bear direct return costs only where properly disclosed and lawful. We cover return costs where required for defective or incorrect goods.",
      ],
      [
        "Refunds",
        "We confirm the calculation and refund to the original payment method unless otherwise agreed and permitted. For applicable UK distance cancellations, we refund within 14 days of notice, subject to any right to wait for the goods or proof of return, whichever comes first. Standard outbound delivery is included where required. A lawful deduction may apply for handling beyond what is needed to inspect the goods. Bank processing times may vary.",
      ],
      [
        "Trade orders",
        "Resale and business orders may have different agreed inspection and cancellation terms. Check the written lot description and report discrepancies with the stock codes and quantities affected. If a dispute remains, ask for a written review. Mandatory rights take priority throughout.",
      ],
    ],
  },
};
function getPolicy(key: string) {
  if (!Object.hasOwn(policies, key)) notFound();
  return policies[key as keyof typeof policies];
}
export async function generateMetadata({
  params,
}: PageProps<"/policies/[policy]">) {
  return {
    title: getPolicy((await params).policy).title + " | Deltex Link Cargo",
  };
}
export function generateStaticParams() {
  return Object.keys(policies).map((policy) => ({ policy }));
}
async function Confirmation({ searchParams }: PageProps<"/policies/[policy]">) {
  return (await searchParams).deleted === "1" ? (
    <p role="status">Your customer account has been deleted.</p>
  ) : null;
}
export default async function Page(props: PageProps<"/policies/[policy]">) {
  const key = (await props.params).policy,
    policy = getPolicy(key);
  return (
    <Shell>
      <main id="route" className="policies">
        <div className="hero" data-tone="sea">
          <div className="wrap">
            <div className="tag">Customer care · 29 December 2026</div>
            <h1>{policy.title}</h1>
            <p>{policy.lead}</p>
          </div>
        </div>
        <div className="wrap policy-layout">
          <aside>
            <nav aria-label="Customer policies">
              {Object.entries(policies).map(([slug, p]) => (
                <Link
                  key={slug}
                  aria-current={slug === key ? "page" : undefined}
                  href={"/policies/" + slug}
                >
                  {p.title}
                </Link>
              ))}
              <Link href="/account#privacy">My data and account ↗</Link>
            </nav>
          </aside>
          <article>
            {key === "privacy" && (
              <Suspense>
                <Confirmation {...props} />
              </Suspense>
            )}
            {policy.sections.map(([title, body]) => (
              <section key={title}>
                <h2>{title}</h2>
                <p>{body}</p>
              </section>
            ))}
            <p>
              <a href="mailto:info@deltexlinkcargo.com">
                info@deltexlinkcargo.com
              </a>{" "}
              · <a href="tel:+254714076995">+254 714 076 995</a>
            </p>
            {key === "privacy" && (
              <p>
                <a href="https://ico.org.uk/make-a-complaint/">UK ICO</a> ·{" "}
                <a href="https://www.odpc.go.ke/">Kenya ODPC</a>
              </p>
            )}
          </article>
        </div>
      </main>
    </Shell>
  );
}
