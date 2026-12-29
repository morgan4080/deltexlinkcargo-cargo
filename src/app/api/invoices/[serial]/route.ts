import { workspace } from "@/lib/access";
import { downloadInvoice } from "@/lib/invoice-store";
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/invoices/[serial]">,
) {
  const { serial } = await params;
  const account = await workspace();
  if (account?.role !== "staff" || !/^\d{1,18}$/.test(serial))
    return new Response(null, { status: 403 });
  const pdf = await downloadInvoice(account, serial);
  if (!pdf) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition":
        'attachment; filename="Invoice-DLC55-' + serial + '.pdf"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
