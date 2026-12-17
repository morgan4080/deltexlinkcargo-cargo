import Link from "next/link";
const icons = {
  arrow: "M3 12h18m-7-7 7 7-7 7",
  left: "M21 12H3m7-7-7 7 7 7",
  diagonal: "M5 19 19 5M5 5h14v14",
  down: "m6 9 6 6 6-6",
  menu: "M2 7h20M2 16h20",
  x: "M5 5l14 14M5 19 19 5",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  storage: "M2 21V8l10-6 10 6v13zM6 21V10h12v11M6 14h12M6 17h12",
  customs: "M6 3h12v18H6zM9 8h6M9 12h3m0 4 2 2 6-6",
  Air: "M21 3q2 2-1 5l-4 4 2 8-2 2-5-7-5 4v3l-4-4h3l4-5-7-5 2-2 8 2 4-4q3-3 5-1z",
  Sea: "M3 17l-2-6 11-4 11 4-2 6M5 9V4h14v5M10 4V2h4v2M12 7v9M2 20q3 2 5 0t5 0 5 0 5 0",
  Road: "M2 17V5h12v12H9m-4 0H2m12-9h5l3 5v4h-2m-6 0h2M9 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  Specialist: "M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
  origin:
    "M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  destination:
    "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  swap: "M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4",
};

export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  );
}
export function Brand() {
  return (
    <Link href="/" className="brand">
      <svg viewBox="0 0 42 34" aria-hidden="true">
        <path d="M0 31 16 3h9L9 31zm13 0L29 3l5 8-7 12h14l-5 8z" />
      </svg>
      Deltex Link Cargo
    </Link>
  );
}
