import { Icon } from "./icon";
import type { Cargo } from "@/lib/freight";

// Monochrome silhouettes drawn on a shared 44-unit grid.
const symbols = {
  BKD: (
    <>
      <path
        fillRule="evenodd"
        d="M9 7h26q3 0 3 3v20l4 6H2l4-6V10q0-3 3-3Zm0 2q-1 0-1 1v19h28V10q0-1-1-1Z"
      />
      <circle cx="22" cy="19" r="7.3" />
      <path
        fill="white"
        d="m18 16 4 1 3-3 1 1-2 4 2 4-1 1-3-3-2 1v2l-3-3 2-1 1-2-3-1Z"
      />
    </>
  ),
  EXE: (
    <path d="M29 8H13a7 7 0 0 0-7 7v16a7 7 0 0 0 7 7h16a7 7 0 0 0 7-7V16l-4 5v10q0 3-3 3H13q-3 0-3-3V15q0-3 3-3h12Zm-16 14 3-3 5 4L35 6l3 3-17 21Z" />
  ),
  RCS: (
    <path
      fillRule="evenodd"
      d="M2 16 22 7l20 9v4h-2v20h-4V24H8v16H4V20H2Zm7 1v3h6v-3Zm10 0v3h6v-3Zm10 0v3h6v-3ZM11 34h6v6h-6Zm8 0h6v6h-6Zm8 0h6v6h-6ZM15 26h6v6h-6Zm8 0h6v6h-6Z"
    />
  ),
  MAN: (
    <g stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round">
      <path d="M2 17v7l4 9h3l3 8 4-1-1-7 4 1 4 5 4-1-1-4 6 1 2 3 7-2-2-6-24-16Z" />
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          transform={
            "translate(" +
            (6 + i * 10) +
            " " +
            (3 + i * 4) +
            ") scale(1 " +
            (1 - i * 0.1) +
            ")"
          }
        >
          <path fill="white" d="M0 1 9 0l6 4v21l-10 1-5-5Z" />
          <path d="M0 1l5 4v21l-5-5Z" />
          <path d="M5 5 15 4" fill="none" />
        </g>
      ))}
    </g>
  ),
  DEP: (
    <path d="M2 23h4l5 2 6-4-8-7 3-1 13 4 11-6q4-2 6 1 0 2-4 4L12 30Zm1 10h30v2H3Z" />
  ),
  ARR: (
    <path d="m3 6 3 1 5 6 24 7q5 2 5 5-1 1-5 0l-11-3-11 6-3-1 7-7L5 16Zm15 3 3 1 8 7-6-2ZM2 34h39v2H2Z" />
  ),
};
export type SymbolCode = keyof typeof symbols;
export function MilestoneIcon({
  code,
  mode,
}: {
  code: SymbolCode;
  mode: Cargo["mode"];
}) {
  if ((code === "DEP" || code === "ARR") && (mode === "Sea" || mode === "Road"))
    return <Icon name={mode} />;
  return (
    <svg className="awb-symbol" viewBox="0 0 44 44" aria-hidden="true">
      {symbols[code]}
    </svg>
  );
}
