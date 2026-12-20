import { ShipmentProvider } from "@/components/shipment";
import { publicConfig } from "@/lib/mail";
import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
const dm = localFont({
  src: "../../assets/dm.woff2",
  variable: "--font-dm",
  weight: "100 1000",
});
const news = localFont({
  src: "../../assets/news.woff2",
  variable: "--font-news",
  weight: "400",
  style: "italic",
  adjustFontFallback: "Times New Roman",
});
export const metadata: Metadata = {
  title: "Deltex Link Cargo | International freight forwarding",
  description:
    "Air and sea freight from the UK and China to Kenya. Shop UK products or request sourcing with Deltex Link Cargo.",
};
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={dm.variable + " " + news.variable}
    >
      <body id="top">
        <ShipmentProvider config={publicConfig()}>{children}</ShipmentProvider>
      </body>
    </html>
  );
}
