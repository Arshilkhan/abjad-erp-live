import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { amountInWords } from "@/lib/format";
import { toast } from "sonner";
import { logInvoiceEvent } from "@/features/documents/api/invoice-history";
import { downloadInvoicePdf } from "@/lib/invoice-pdf-download.functions";
import {
  salesDocumentConfig,
  type SalesDocumentKind,
} from "@/features/documents/api/sales-documents";
import { typeLabels } from "@/lib/document-labels";

export function useInvoiceDetail(id: string, kind: SalesDocumentKind) {
  const cfg = salesDocumentConfig(kind);
  const docTable = cfg.table as "invoices";
  const itemsTable = cfg.itemsTable as "invoice_items";
  const isTax = kind === "tax_invoice";
  const nav = useNavigate();
  const qc = useQueryClient();
  const getPdf = useServerFn(downloadInvoicePdf);
  const [downloading, setDownloading] = useState(false);

  const downloadPdf = async () => {
    setDownloading(true);
    try {
      const res: any = await getPdf({ data: { invoiceId: id, kind } });
      const bin = atob(res.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not generate the invoice PDF");
    } finally {
      setDownloading(false);
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ["invoice", kind, id],
    queryFn: async () => {
      const [inv, items, company] = await Promise.all([
        supabase.from(docTable).select("*").eq("id", id).single(),
        supabase.from(itemsTable).select("*").eq("invoice_id", id).order("sr_no"),
        supabase.from("company_profile").select("*").limit(1).maybeSingle(),
      ]);

      if (inv.error) throw inv.error;
      if (items.error) throw items.error;
      if (company.error) throw company.error;

      const rows = (items.data ?? []) as any[];
      const invoice = inv.data as any;

      // Always resolve the bank account from the customer's current assignment.
      // Invoice-level bank snapshots are intentionally ignored.
      let customerBankAccount: any = null;

      // Delivery challans do not display bank information.
      if (kind !== "delivery_challan" && invoice.customer_id) {
        const { data: customer, error: customerError } = await (supabase as any)
          .from("customers")
          .select("bank_account_id")
          .eq("id", invoice.customer_id)
          .maybeSingle();

        if (customerError) throw customerError;

        if (customer?.bank_account_id) {
          const { data: bankAccount, error: bankError } = await (supabase as any)
            .from("company_bank_accounts")
            .select(
              "id, bank_name, account_holder_name, account_number, ifsc_code, branch_name, branch_code, upi_id",
            )
            .eq("id", customer.bank_account_id)
            .eq("is_active", true)
            .maybeSingle();

          if (bankError) throw bankError;

          customerBankAccount = bankAccount;
        }
      }

      if (isTax && invoice && rows.some((it) => Number(it.rejected_quantity ?? 0) > 0)) {
        let netValue = 0,
          itemDiscounts = 0,
          taxTotal = 0;
        for (const it of rows) {
          const accepted = Number(it.quantity) - Number(it.rejected_quantity ?? 0);
          const gross = accepted * Number(it.unit_rate);
          const discount = (gross * Number(it.discount_pct ?? 0)) / 100;
          const net = gross - discount;
          const tax = (net * Number(it.tax_pct ?? 0)) / 100;
          netValue += net;
          itemDiscounts += discount;
          taxTotal += tax;
          const lineTotal = net + tax;
          if (Math.abs(Number(it.total_amount ?? 0) - lineTotal) > 0.01) {
            await supabase
              .from(itemsTable)
              .update({
                accepted_quantity: accepted,
                discount_amount: discount,
                tax_amount: tax,
                total_amount: lineTotal,
              })
              .eq("id", it.id);
            it.accepted_quantity = accepted;
            it.discount_amount = discount;
            it.tax_amount = tax;
            it.total_amount = lineTotal;
          }
        }
        const charges =
          Number(invoice.freight ?? 0) +
          Number(invoice.packing_charges ?? 0) +
          Number(invoice.other_charges ?? 0);
        const subtotal = netValue + charges;
        const preRound = subtotal + taxTotal;
        const grand = Math.round(preRound);
        const next = {
          net_value: netValue,
          discount_amount: itemDiscounts,
          subtotal,
          sgst_amount: invoice.is_igst ? 0 : taxTotal / 2,
          cgst_amount: invoice.is_igst ? 0 : taxTotal / 2,
          igst_amount: invoice.is_igst ? taxTotal : 0,
          round_off: grand - preRound,
          grand_total: grand,
          amount_in_words: amountInWords(grand),
        };
        if (
          Math.abs(Number(invoice.subtotal ?? 0) - subtotal) > 0.01 ||
          Math.abs(Number(invoice.grand_total ?? 0) - grand) > 0.01
        ) {
          await supabase.from(docTable).update(next).eq("id", id);
          Object.assign(invoice, next);
        }
      }

      return {
        invoice,
        items: rows,
        company: company.data,
        customerBankAccount,
      };
    },
  });
  const invoice = data?.invoice;
  const items = data?.items ?? [];
  const typeLabel = invoice ? (typeLabels[invoice.invoice_type] ?? "TAX INVOICE") : "TAX INVOICE";
  const isCancelled = invoice?.status === "cancelled";

  const duplicate = async () => {
    if (!invoice) return;
    const invoiceBackedKinds: SalesDocumentKind[] = ["tax_invoice", "credit_note", "debit_note"];

    if (invoiceBackedKinds.includes(kind)) {
      const { data: newId, error } = await supabase.rpc("duplicate_invoice_document", {
        _invoice_id: invoice.id,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      if (!newId) {
        toast.error("Could not duplicate the document");
        return;
      }

      if (kind === "tax_invoice") {
        await logInvoiceEvent(newId, "duplicated", `Duplicated from ${invoice.invoice_number}`);
      }

      toast.success(`${cfg.label} duplicated as draft`);

      nav({
        to: "/invoices/$id",
        params: { id: newId },
        search: { kind },
      });

      return;
    }

    // Preserve the existing duplication flow for other document types.
    const duplicatePayload: any = {
      invoice_number: `${invoice.invoice_number}-COPY-${Date.now().toString().slice(-4)}`,
      invoice_type: invoice.invoice_type,
      invoice_date: new Date().toISOString().slice(0, 10),
      customer_id: invoice.customer_id,
      customer_name_snapshot: invoice.customer_name_snapshot,
      customer_gst_snapshot: invoice.customer_gst_snapshot,
      customer_address_snapshot: invoice.customer_address_snapshot,
      work_order_number: invoice.work_order_number,
      delivery_mode: invoice.delivery_mode,
      contact_person: invoice.contact_person,
      contact_mobile: invoice.contact_mobile,
      notes: invoice.notes,
      status: "draft",
    };

    if (kind === "delivery_challan") {
      Object.assign(duplicatePayload, {
        challan_number: invoice.challan_number,
        challan_date: invoice.challan_date,
        challan_dates: invoice.challan_dates,
        movement_reason: invoice.movement_reason,
        transporter_name: invoice.transporter_name,
        place_of_dispatch: invoice.place_of_dispatch,
        place_of_delivery: invoice.place_of_delivery,
      });
    } else {
      Object.assign(duplicatePayload, {
        is_igst: invoice.is_igst,
        net_value: invoice.net_value,
        discount_amount: invoice.discount_amount,
        freight: invoice.freight,
        packing_charges: invoice.packing_charges,
        other_charges: invoice.other_charges,
        transportation_charges: invoice.transportation_charges,
        delivery_charges: invoice.delivery_charges,
        subtotal: invoice.subtotal,
        sgst_amount: invoice.sgst_amount,
        cgst_amount: invoice.cgst_amount,
        igst_amount: invoice.igst_amount,
        round_off: invoice.round_off,
        grand_total: invoice.grand_total,
        amount_in_words: invoice.amount_in_words,
        payment_terms: invoice.payment_terms,
        reference_challan_number: invoice.reference_challan_number,
        reference_challan_date: invoice.reference_challan_date,
      });
    }

    const { data: newInv, error } = await supabase
      .from(docTable)
      .insert(duplicatePayload)
      .select("id")
      .single();

    if (error) {
      toast.error(error.message);
      return;
    }

    if (items.length && newInv) {
      const { error: itemsError } = await supabase.from(itemsTable).insert(
        items.map((it: any) => {
          const base = {
            invoice_id: newInv.id,
            sr_no: it.sr_no,
            product_id: it.product_id,
            hsn_code: it.hsn_code,
            description: it.description,
            quantity: it.quantity,
            uom: it.uom,
            serial_batch_number: it.serial_batch_number,
          };

          return kind === "delivery_challan"
            ? base
            : {
                ...base,
                unit_rate: it.unit_rate,
                discount_pct: it.discount_pct,
                discount_amount: it.discount_amount,
                tax_pct: it.tax_pct,
                tax_amount: it.tax_amount,
                total_amount: it.total_amount,
              };
        }),
      );

      if (itemsError) {
        toast.error(itemsError.message);
        return;
      }
    }

    toast.success(`${cfg.label} duplicated as draft`);

    nav({
      to: "/invoices/$id",
      params: { id: newInv.id },
      search: { kind },
    });
  };

  const markSent = async () => {
    const { error } = await supabase.from(docTable).update({ status: "sent" }).eq("id", id);
    if (error) return toast.error(error.message);
    if (isTax) await logInvoiceEvent(id, "sent", "Marked as sent");
    toast.success("Marked as sent");
    qc.invalidateQueries({ queryKey: ["invoice", kind, id] });
  };

  const cancelOther = async () => {
    if (!invoice) return;
    if (!window.confirm(`Cancel this ${cfg.label.toLowerCase()}?`)) {
      return;
    }

    if (kind === "credit_note" || kind === "debit_note") {
      const { error } = await supabase.rpc("cancel_invoice_document", {
        _invoice_id: invoice.id,
        _reason: "Cancelled by user",
      });

      if (error) {
        toast.error(error.message);
        return;
      }
    } else {
      const { error } = await supabase.from(docTable).update({ status: "cancelled" }).eq("id", id);

      if (error) {
        toast.error(error.message);
        return;
      }
    }

    toast.success(`${cfg.label} cancelled`);

    await qc.invalidateQueries({
      queryKey: ["invoice", kind, id],
    });
  };

  const invalidateInvoice = () => qc.invalidateQueries({ queryKey: ["invoice", kind, id] });

  return {
    data,
    isLoading,
    invoice,
    items,
    typeLabel,
    isCancelled,
    downloading,
    downloadPdf,
    duplicate,
    markSent,
    cancelOther,
    invalidateInvoice,
  };
}
