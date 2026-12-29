import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PortalCommerce } from "@/components/portal-commerce";
export const metadata = {
  title: "Manage marketplace | Deltex Link Cargo",
  robots: { index: false },
};
export default function Page(props: PageProps<"/manage/[section]">) {
  return (
    <Suspense fallback={<p>Loading workspace…</p>}>
      <Section {...props} />
    </Suspense>
  );
}
async function Section(props: PageProps<"/manage/[section]">) {
  const { section } = await props.params;
  if (
    !["products", "payments", "fx", "invoices", "monitoring"].includes(section)
  )
    notFound();
  return <PortalCommerce section={section} searchParams={props.searchParams} />;
}
