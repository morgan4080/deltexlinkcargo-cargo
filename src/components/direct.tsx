import { Icon } from "./icon";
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

const offices = [
  {
    name: "UK Office",
    address: (
      <>
        Deltex Cargo (Air/Sea) – [Your name]
        <br />
        JS Windows, Betam Road
        <br />
        Hayes UB3 1SR
      </>
    ),
    phone: "+44 7756 142485",
  },
  {
    name: "China – Guangzhou",
    address: "Shiweitang Jiaokou Street No. 42, Huatai Warehouse 27",
  },
  {
    name: "China – Yiwu",
    address: "Unit 2, Block 78, District 2, Futian, Yiwu",
    phone: "+86 130 6062 9829",
  },
  {
    name: "Kenya – Nairobi",
    address:
      "Jobplus Plaza, 1st floor, Room 5, Landies Road, opposite City Stadium, Nairobi",
    phone: "+254 714 076 995",
  },
];

export function Offices() {
  return (
    <div className="offices" role="group" aria-label="Office locations">
      {offices.map(({ name, address, phone }) => (
        <address key={name}>
          <strong>
            <Icon name="destination" />
            {name}
          </strong>
          <span>{address}</span>
          {phone && <a href={"tel:" + phone.replaceAll(" ", "")}>{phone}</a>}
        </address>
      ))}
    </div>
  );
}
