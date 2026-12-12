export async function sendInvoiceEmailOnServer(
  supabase: any,
  userId: string,
  data: { invoiceId: string; kind?: string },
) {
  const { enforceRateLimit } = await import("@/server/rate-limit.server");

  await enforceRateLimit("invoice-email", userId, 60, 3600);
  await enforceRateLimit("invoice-email-doc", data.invoiceId, 5, 3600);

  const { fetchSalesDocument } = await import("@/server/sales-document-fetch.server");

  const doc = await fetchSalesDocument(supabase, data.invoiceId, data.kind);

  if (!doc) {
    return {
      sent: false as const,
      reason: "invoice_not_found",
    };
  }

  const { invoice, items, company, customerBankAccount } = doc;

  let email: string | null = null;
  let companyName: string | null = null;

  if (invoice.customer_id) {
    const { data: cust, error } = await supabase
      .from("customers")
      .select("email, company_name")
      .eq("id", invoice.customer_id)
      .single();

    if (error) throw error;

    email = cust?.email ?? null;
    companyName = cust?.company_name || invoice.customer_name_snapshot || null;
  } else {
    companyName = invoice.customer_name_snapshot || null;
  }

  if (!email) {
    return {
      sent: false as const,
      reason: "no_email",
    };
  }

  const { buildInvoicePdf } = await import("@/server/pdf/invoice-pdf-build.server");

  const pdfBytes = await buildInvoicePdf(
    invoice,
    items ?? [],
    company ?? null,
    customerBankAccount ?? null,
  );

  let binary = "";
  const bytes = new Uint8Array(pdfBytes);

  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }

  const pdfBase64 = btoa(binary);

  const { sendResendEmail } = await import("@/server/email/templates/send-email-resend");

  await sendResendEmail("invoice-sent", email, {
    templateData: {
      invoiceNumber: invoice.invoice_number,
      invoiceDate: invoice.invoice_date,
      companyName,
      senderName: company?.name ?? "",
    },
    attachments: [
      {
        filename: `${invoice.invoice_number || invoice.id}.pdf`,
        content: pdfBase64,
        contentType: "application/pdf",
      },
    ],
  });

  return {
    sent: true as const,
    email,
  };
}
