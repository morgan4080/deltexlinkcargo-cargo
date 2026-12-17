import type { StaticImageData } from "next/image";
import type { Service } from "./content";
import air from "../../assets/air-cargo.jpg";
import sea from "../../assets/container-yard.jpg";
import road from "../../assets/truck.jpg";
import storage from "../../assets/aisle.jpg";
import customs from "../../assets/documents.jpg";
import specialist from "../../assets/maintenance.jpg";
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
      "A production line needs a part tomorrow. A stock order can wait. We compare flights, collection times and customs handoffs against your delivery deadline.",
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
    related: ["specialist-logistics", "customs-clearance"],
  },
  "sea-freight": {
    image: sea,
    alt: "Overhead view of container stacks and a quayside loading crane",
    intro:
      "From a few pallets to a full container, we match your shipment to the available space and coordinate collection, port clearance and onward delivery.",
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
    related: ["road-freight", "customs-clearance"],
  },
  "road-freight": {
    image: road,
    alt: "Articulated truck crossing a mountain valley",
    intro:
      "Move a single pallet or dedicate a truck to your load. We plan collection windows, border crossings and delivery access with local transport partners.",
    options: [
      [
        "Full truck load",
        "For a dedicated vehicle or a load that fills the available space. Send the total weight and loading footprint.",
      ],
      [
        "Groupage",
        "For smaller shipments with flexible arrival dates. We compare shared routes against your receiving window.",
      ],
      [
        "Express cross-border",
        "For time-critical deliveries. GPS-tracked express transport supports coordination between collection, border and receiving teams.",
      ],
    ],
    prepare: [
      [
        "Check vehicle access",
        "Tell us about restricted entrances, height limits and booking slots at both ends.",
      ],
      [
        "Describe the loading plan",
        "Specify pallet sizes, stackability and whether the shipper and receiver have loading equipment.",
      ],
      [
        "Plan border clearance",
        "For cross-border loads, identify the importer, goods and clearance contact. We coordinate brokerage when required.",
      ],
    ],
    faq: [
      [
        "Can I combine road and sea freight?",
        "Yes. We can plan supplier collection, a port transfer or the final inland journey as part of the same request.",
      ],
      [
        "Do all loads have GPS tracking?",
        "GPS tracking is part of our express cross-border option. Ask about available updates for groupage and other truck services.",
      ],
      [
        "When should I book a full truck?",
        "Consider dedicated capacity if the load is large, must travel separately or needs a specific pickup and delivery window.",
      ],
    ],
    related: ["warehousing-and-distribution", "sea-freight"],
  },
  "warehousing-and-distribution": {
    image: storage,
    alt: "Stock stored in labelled pallet racks along a warehouse aisle",
    intro:
      "Hold stock near a transport hub, prepare individual orders or arrange regional deliveries. We plan space and handling around your inventory and dispatch schedule.",
    options: [
      [
        "Cargo storage",
        "For stock waiting on a sale, clearance or onward transport. Estimate the number of pallet positions and length of stay.",
      ],
      [
        "Pick and pack",
        "For orders drawn from multiple products. Include the number of stock lines, orders per week and packaging needs.",
      ],
      [
        "Temperature-controlled storage",
        "For temperature-sensitive products. Specify the required range, duration and monitoring requirements.",
      ],
      [
        "Regional distribution",
        "For scheduled releases to customers or branches. Include the delivery areas and typical quantity per stop.",
      ],
    ],
    prepare: [
      [
        "Size the inventory",
        "Estimate usual and peak stock levels, unit dimensions and whether goods arrive loose or palletised.",
      ],
      [
        "Describe storage conditions",
        "Identify temperature limits, segregation needs and any handling restrictions before stock is received.",
      ],
      [
        "Define dispatch rules",
        "Tell us how orders are released, who can authorise them and which labels or documents travel with each order.",
      ],
    ],
    faq: [
      [
        "Can I request storage without transport?",
        "Yes. Enter the preferred storage area and expected inventory. No freight route is required.",
      ],
      [
        "Can you distribute stock in batches?",
        "Yes. We can coordinate staged releases and deliveries. Share your expected order frequency and receiving locations.",
      ],
      [
        "Do you handle pharmaceutical stock?",
        "We assess pharmaceutical needs with our specialist team. Include the temperature range and required handling records so we can check suitability.",
      ],
    ],
    related: ["road-freight", "specialist-logistics"],
  },
  "customs-clearance": {
    image: customs,
    alt: "Shipment paperwork on a clipboard resting on a packed carton",
    intro:
      "When a shipment is waiting for release, missing information matters. We review goods descriptions, coordinate declarations and help you prepare for import or export clearance.",
    options: [
      [
        "Import clearance",
        "For cargo entering a market. Tell us the arrival point, importer and expected arrival date.",
      ],
      [
        "Export clearance",
        "For goods leaving the country. Include the origin, exporter and planned departure point.",
      ],
      [
        "Classification review",
        "For questions about Harmonized System (HS) codes and duties. Describe what the product is made of, how it works and its intended use.",
      ],
    ],
    prepare: [
      [
        "Identify the goods",
        "Use a precise product description. Include model, material, origin and any existing classification reference.",
      ],
      [
        "Reconcile the shipment",
        "Check that quantities, values, currency and parties match across the commercial invoice, packing list and transport document.",
      ],
      [
        "Identify any approvals",
        "Tell us about permits or product restrictions already known to you. Requirements depend on the goods and jurisdiction.",
      ],
    ],
    faq: [
      [
        "Can you clear freight booked elsewhere?",
        "You can request brokerage separately. Give us the entry or exit point, current shipment status and carrier details.",
      ],
      [
        "What if I don’t know my HS code?",
        "Choose classification review. A detailed product description is a useful starting point for our team.",
      ],
      [
        "Can you guarantee a release time?",
        "Customs authorities control release and may request checks. We help resolve documentation questions and coordinate collection once release is granted.",
      ],
    ],
    related: ["sea-freight", "air-freight"],
  },
  "specialist-logistics": {
    image: specialist,
    alt: "Technician working beneath an aircraft in a maintenance hangar",
    intro:
      "When temperature, regulation or an aircraft repair determines the route, we plan each handoff around the cargo’s handling requirements.",
    options: [
      [
        "Dangerous goods",
        "IATA-certified dangerous goods shipping for regulated cargo. Provide the product name, classification and available safety documentation for assessment.",
      ],
      [
        "Pharmaceutical cold chain",
        "GDP-aligned handling for pharmaceuticals from 2–8°C to frozen. State the required range and any monitoring or packaging needs.",
      ],
      [
        "Aircraft on Ground",
        "24/7 coordination for aircraft parts. Include the part location, receiving airport, maintenance contact and latest acceptable handover.",
      ],
    ],
    prepare: [
      [
        "Specify the constraint",
        "Name the temperature band, regulated classification or critical deadline that governs the shipment.",
      ],
      [
        "Confirm the handoffs",
        "Identify the authorised contacts at origin and destination. Include receiving hours and time zones.",
      ],
      [
        "Prepare records",
        "Tell us which safety, temperature or chain-of-custody records must accompany the cargo. Our team reviews them against the proposed route.",
      ],
    ],
    faq: [
      [
        "Can I quote a frozen shipment?",
        "Yes. Give the exact temperature requirement and duration, including time at collection and delivery.",
      ],
      [
        "Will every carrier accept dangerous goods?",
        "Acceptance depends on the goods, route and carrier. Our team reviews the classification and documents before confirming options.",
      ],
      [
        "Is the standard form an emergency dispatch channel?",
        "No. Aircraft on Ground support runs 24/7. Use the dedicated AOG contact for immediate coordination. Standard quote requests follow the two-business-hour response window.",
      ],
    ],
    related: ["air-freight", "warehousing-and-distribution"],
  },
};
