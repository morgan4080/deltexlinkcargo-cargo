import { Suspense } from "react";
import { PortalCommerce } from "@/components/portal-commerce";
export const metadata = {
  title: "Manage marketplace | Deltex Link Cargo",
  robots: { index: false },
};
export default function Page(props: PageProps<"/manage">) {
  return (
    <Suspense fallback={<p>Loading workspace…</p>}>
      <PortalCommerce section="manage" searchParams={props.searchParams} />
    </Suspense>
  );
}
