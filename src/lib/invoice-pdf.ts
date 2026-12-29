import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { readFile } from "node:fs/promises";
import {
  amount,
  cents,
  invoiceMoney,
  convertedCents,
  total,
  type Invoice,
} from "./invoice";
import type { Method } from "./commerce";

const terms =
  "Check the description, quantity and delivery terms against your offer. Declare restricted items and use appropriate packaging. Report damage or loss promptly and keep packaging and proof of purchase. Collection, storage and return costs apply only as disclosed and permitted by law. Mandatory consumer and transport rights remain unaffected. See deltexlinkcargo.com/policies/terms and deltexlinkcargo.com/policies/returns or contact info@deltexlinkcargo.com.";
export async function invoicePdf(
  d: Invoice,
  serial: string,
  date: string,
  methods: Method[],
  payment?: { date: string; method: string; reference: string },
) {
  const currency = d.currency ?? "KES";
  const money = (value: number) => invoiceMoney(value, currency);
  const doc = await PDFDocument.create();
  doc.setTitle("Invoice DLC55-" + serial);
  const regular = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo = await doc.embedPng(
    await readFile(process.cwd() + "/assets/invoice-logo.png"),
  );
  const red = rgb(0.79, 0.14, 0.15),
    gold = rgb(0.88, 0.65, 0),
    ink = rgb(0.2, 0.2, 0.2),
    white = rgb(1, 1, 1);
  let page: PDFPage;
  function text(
    x: number,
    y: number,
    value: string,
    size = 9,
    strong = false,
    color = ink,
    align: "left" | "right" | "center" = "left",
    max = 530,
  ) {
    const font = strong ? bold : regular;
    if (!value) return;
    size = Math.min(size, max / font.widthOfTextAtSize(value, 1));
    const width = font.widthOfTextAtSize(value, size);
    page.drawText(value, {
      x: x - (align === "right" ? width : align === "center" ? width / 2 : 0),
      y: 842 - y,
      size,
      font,
      color,
    });
  }
  function rule(y: number) {
    page.drawLine({
      start: { x: 49, y: 842 - y },
      end: { x: 576, y: 842 - y },
      thickness: 0.5,
      color: rgb(0.88, 0.88, 0.88),
    });
  }
  function wrap(value: string, max: number, size: number) {
    const lines: string[] = [];
    let rest = value.trim().replace(/\s+/g, " ");
    while (rest) {
      let i = 0;
      while (
        i < rest.length &&
        regular.widthOfTextAtSize(rest.slice(0, i + 1), size) <= max
      )
        i++;
      if (i < rest.length && rest.lastIndexOf(" ", i) > 0)
        i = rest.lastIndexOf(" ", i);
      lines.push(rest.slice(0, i));
      rest = rest.slice(i).trimStart();
    }
    return lines;
  }
  const edges = [49, 74, 139, 233, 269, 325, 451, 576];
  function header(summary = false) {
    page = doc.addPage([595.28, 842]);
    page.drawImage(logo, { x: 54, y: 736, width: 90, height: 36 });
    page.drawImage(logo, {
      x: 174,
      y: 374,
      width: 264,
      height: 104,
      opacity: 0.09,
    });
    text(54, 116, "Jobplus Plaza, Landies road, opposite city stadium,", 8.6);
    text(54, 128, "Nairobi, first floor room no.5", 8.6);
    text(54, 142, "+254 714 076 995", 8.6, true);
    text(571, 90, "Invoice #: DLC55-" + serial, 9.6, true, ink, "right");
    text(571, 104, "Invoice Date: " + date, 9, false, ink, "right");
    text(571, 118, "Currency: " + currency, 9, false, ink, "right");
    page.drawRectangle({
      x: 527,
      y: 707,
      width: 44,
      height: 13,
      color: payment ? rgb(0, 0.39, 0.33) : gold,
    });
    text(
      549,
      131.5,
      payment ? "PAID" : "UNPAID",
      7.8,
      true,
      payment ? white : ink,
      "center",
    );
    rule(150);
    text(574, 184, "I N V O I C E", 18, true, red, "right");
    if (summary) {
      text(49, 212, "Invoice summary", 10, true, gold);
      text(49, 232, d.customer, 10);
      rule(245);
      return 245;
    }
    const compact =
      d.lines.length > 2 &&
      [d.customer, d.address, d.contact].every(
        (s) => regular.widthOfTextAtSize(s, 9.5) < 290,
      );
    const shift = compact ? 80 : 0;
    text(49, 215, "Bill To", 10, true, gold);
    [d.customer, d.contact || "N/A", d.address || "Address N/A"].forEach(
      (v, i) => text(49, 238 + i * 14, v, 9.5, false, ink, "left", 523),
    );
    const x = compact ? 350 : 49;
    text(x, 295 - shift, "Shipment Info", 10, true, gold);
    [
      "Rep: " + (d.rep || "N/A"),
      "Shipped Via: " + (d.via || "N/A"),
      "AWB: " + (d.awb || "N/A"),
    ].forEach((v, i) =>
      text(x, 318 - shift + i * 13.5, v, 9, false, ink, "left", 576 - x),
    );
    page.drawRectangle({
      x: 49,
      y: 457 + shift,
      width: 527,
      height: 22,
      color: red,
    });
    [
      "#",
      "AWB",
      "Destination",
      "PCS",
      "KGS",
      "Unit Price (" + currency + ")",
      "Amount (" + currency + ")",
    ].forEach((title, i) =>
      text(
        (edges[i] + edges[i + 1]) / 2,
        378 - shift,
        title,
        8.6,
        true,
        white,
        "center",
      ),
    );
    return 385 - shift;
  }
  let y = header();
  d.lines.forEach((line, i) => {
    const cells = [
      String(i + 1),
      line.awb,
      line.destination,
      line.pcs,
      Number(line.kg).toFixed(2),
      money(cents(line.price)) +
        (line.basis === "kg" ? "" : line.basis === "piece" ? " / pc" : " flat"),
      money(amount(line)),
    ];
    const rows = cells.map((c, j) =>
      j === 1 || j === 2 ? wrap(c, edges[j + 1] - edges[j] - 8, 9) : [c],
    );
    const description = wrap(line.description, 490, 8.5);
    const depth = Math.max(...rows.map((r) => r.length));
    const h = 23 + (depth - 1 + description.length) * 11;
    if (y + h > 766 || (i > 0 && i === d.lines.length - 1 && y + h > 470))
      y = header();
    rows.forEach((cell, j) =>
      cell.forEach((v, k) =>
        text(
          j >= 5 ? edges[j + 1] - 5 : edges[j] + 5,
          y + 15 + k * 11,
          v,
          9,
          false,
          ink,
          j >= 5 ? "right" : "left",
          edges[j + 1] - edges[j] - 9,
        ),
      ),
    );
    description.forEach((v, k) => text(79, y + 15 + (depth + k) * 11, v, 8.5));
    y += h;
    rule(y);
  });
  const blocks = payment
    ? [
        [
          payment.method + " · " + payment.date,
          "Reference: " + payment.reference,
          "Received: " + money(total(d.lines)),
        ],
      ]
    : methods.map((m) =>
        m.kind === "Bank"
          ? [
              m.provider.startsWith(m.name)
                ? m.provider
                : m.name + " — " + m.provider,
              ...m.instructions.split(/\r?\n/),
              ...(m.account.startsWith("IBAN ")
                ? m.account.split(" · ")
                : ["Acc No: " + m.account]),
            ]
          : [
              m.instructions || m.name,
              "Paybill: " + m.provider,
              "Account No: " + m.account,
            ],
      );
  const paymentLines = blocks.map((block) =>
    block.flatMap((s) => wrap(s, 231, 8.5)),
  );
  const extra =
    Math.max(0, ...paymentLines.map((lines) => lines.length - 3)) * 13;
  if (extra > 215) throw Error("Payment details too long");
  if (y + 320 + extra > 790) y = header(true);
  const sum = money(total(d.lines));
  if (currency !== "KES" && d.exchangeRate) {
    text(
      49,
      y + 27,
      "1 " + currency + " = " + d.exchangeRate + " KES",
      9,
      true,
    );
    text(
      49,
      y + 45,
      "KES equivalent (reference only): " +
        invoiceMoney(convertedCents(total(d.lines), d.exchangeRate)),
      9,
    );
  }
  ["Subtotal:", "Total:", "Balance Due:"].forEach((label, i) => {
    const color = i === 1 ? red : ink;
    text(381, y + 27 + i * 18, label, 10, i === 1, color);
    text(
      576,
      y + 27 + i * 18,
      payment && i === 2 ? money(0) : sum,
      10,
      i === 1,
      color,
      "right",
    );
  });
  text(
    49,
    y + 99,
    payment ? "Paid in full" : "Payment Details",
    10,
    true,
    gold,
  );
  paymentLines.forEach((lines, i) =>
    lines.forEach((s, j) =>
      text(
        i ? 571 : 54,
        y + 121 + j * 13,
        s,
        8.5,
        j === 0,
        ink,
        i ? "right" : "left",
        245,
      ),
    ),
  );
  y += extra;
  text(49, y + 183, "Terms & Conditions", 8, true);
  wrap(terms, 520, 8).forEach((s, i) => text(49, y + 197 + i * 14, s, 8));
  text(49, y + 273, "Special Terms", 8, true);
  text(
    49,
    y + 288,
    payment && (!d.terms || d.terms === "Payment due on receipt")
      ? "Payment received in full."
      : d.terms || "Payment due on receipt",
    8,
    false,
    ink,
    "left",
    520,
  );
  text(
    312,
    y + 315,
    "Thank you for shipping with us — Deltex Link Cargo. All goods are subject to company terms and conditions.",
    7,
    false,
    ink,
    "center",
  );
  const pages = doc.getPages();
  if (pages.length > 1)
    pages.forEach((p, i) => {
      page = p;
      text(575, 802, i + 1 + " / " + pages.length, 8, false, ink, "right");
    });
  return Buffer.from(await doc.save());
}
