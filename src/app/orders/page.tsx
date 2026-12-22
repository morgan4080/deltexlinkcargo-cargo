import { Suspense } from "react";
import { PortalCommerce } from "@/components/portal-commerce";
export const metadata = {
  title: "Orders | Deltex Link Cargo",
  robots: { index: false },
};
export default function Page(props: PageProps<"/orders">) {
  return (
    <Suspense fallback={<p>Loading workspace…</p>}>
      <PortalCommerce section="orders" searchParams={props.searchParams} />
    </Suspense>
  );
}
