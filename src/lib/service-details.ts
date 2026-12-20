import type { StaticImageData } from "next/image";
import type { Service } from "./content";
import air from "../../assets/air-cargo.jpg";
import sea from "../../assets/container-yard.jpg";
type Pair = [string, string];
type Detail = {
  image: StaticImageData;
  alt: string;
  intro: string;
  options: Pair[];
  prepare: Pair[];
  faq: Pair[];
  related: Service["slug"][];
};
export const details: Record<Service["slug"], Detail> = {
  "air-freight": {
    image: air,
    alt: "Pallets waiting beside an aircraft cargo lift",
    intro:
      "Fly goods from Hayes in the UK or our Guangzhou air warehouse in Foshan to Kenya. Tell us when your shipment is ready and when you need it.",
    options: [
      [
        "Standard air",
        "For planned replenishment. Share the cargo-ready date and delivery window so we can compare scheduled flights.",
      ],
      [
        "Express air",
        "For a tight delivery window. We look at the time from collection to handover, including clearance at destination.",
      ],
      [
        "Next flight out",
        "For critical parts ready to move now. Include the earliest pickup time, time zone and the latest acceptable arrival.",
      ],
      [
        "Air charter",
        "For exceptional dimensions or dedicated capacity. We need the largest piece, loading method and airport constraints.",
      ],
    ],
    prepare: [
      [
        "Measure each piece",
        "Give packed dimensions, gross weight and piece count. Flag anything that cannot be stacked or tilted.",
      ],
      [
        "Set the deadline",
        "Include the local date and time for pickup and delivery. A flight arrival and a delivery appointment are different milestones.",
      ],
      [
        "Flag restricted cargo",
        "Identify batteries, liquids and other potentially regulated items so the dangerous goods team can assess acceptance before booking.",
      ],
    ],
    faq: [
      [
        "What affects the price?",
        "Space, weight, route and urgency all matter. We compare actual and volumetric weight when assessing the space required.",
      ],
      [
        "Can you collect from my supplier?",
        "Yes. Share the supplier’s collection address, operating hours and the point where responsibility transfers under your Incoterm.",
      ],
      [
        "What if an aircraft is grounded?",
        "Our specialist team coordinates Aircraft on Ground (AOG) shipments around the clock. Have the part number, collection point and maintenance deadline ready.",
      ],
    ],
    related: ["sea-freight"],
  },
  "sea-freight": {
    image: sea,
    alt: "Overhead view of container stacks and a quayside loading crane",
    intro:
      "Send goods from Hayes, Guangzhou or Yiwu to Kenya. We price UK sea freight by weight and China sea freight by volume.",
    options: [
      [
        "Full container load",
        "Reserve a container for your goods. Include total volume, gross weight and how you plan to load it.",
      ],
      [
        "Shared container",
        "Weekly less than container load (LCL) groupage lets smaller shipments share space. Tell us the pallet count and whether the pallets can stack.",
      ],
      [
        "Roll-on/roll-off",
        "For vehicles and wheeled equipment. Include running condition, ground clearance and dimensions with attachments fitted.",
      ],
      [
        "Project cargo",
        "For oversized machinery. Send the transport dimensions, centre of gravity and lifting points if known.",
      ],
    ],
    prepare: [
      [
        "Plan the load",
        "Compare packed dimensions with the door opening as well as the internal space. Allow for securing materials.",
      ],
      [
        "Agree the handoff",
        "Tell us who loads at origin, who receives at destination and whether you need delivery beyond the port.",
      ],
      [
        "Prepare the paperwork",
        "Share a consistent goods description, packing list and commercial invoice for the clearance review.",
      ],
    ],
    faq: [
      [
        "Can I ship just one pallet?",
        "Yes. We can assess it for shared container space and compare groupage with other modes.",
      ],
      [
        "Does a weekly service guarantee my sailing?",
        "Space, documentation and receiving cutoffs affect the sailing. We confirm the proposed departure during planning.",
      ],
      [
        "Can you deliver inland?",
        "Yes. Include the delivery location and unloading arrangements so we can plan the road leg from the port.",
      ],
    ],
    related: ["air-freight"],
  },
};
