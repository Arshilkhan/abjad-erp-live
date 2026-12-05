import { amountInWords, billNo, formatDate } from "@/lib/format";
import aewLogo from "@/assets/aew-logo.jpg";

export function PrintableInvoice({
  invoice,
  items,
  company,
  customerBankAccount,
  typeLabel,
}: {
  invoice: any;
  items: any[];
  company: any;
  customerBankAccount: any;
  typeLabel: string;
}) {
  const c = company ?? {};
  const bank = {
    bankName: customerBankAccount?.bank_name ?? "",
    accountHolder: customerBankAccount?.account_holder_name ?? "",
    accountNumber: customerBankAccount?.account_number ?? "",
    ifsc: customerBankAccount?.ifsc_code ?? "",
    branch: customerBankAccount?.branch_name ?? "",
    branchCode: customerBankAccount?.branch_code ?? "",
    upiId: customerBankAccount?.upi_id ?? "",
  };
  const cellBorder = "border border-black";
  const label = "font-bold text-[11px]";
  const val = "text-[11px]";

  const lineTotals: Record<string, number> = {};
  let netValue = 0;
  let itemDiscounts = 0;
  let taxTotal = 0;
  for (const it of items) {
    const accepted = Number(it.quantity) - Number(it.rejected_quantity ?? 0);
    const gross = accepted * Number(it.unit_rate);
    const discount = (gross * Number(it.discount_pct ?? 0)) / 100;
    const net = gross - discount;
    const tax = (net * Number(it.tax_pct ?? 0)) / 100;
    lineTotals[it.id] = net + tax;
    netValue += net;
    itemDiscounts += discount;
    taxTotal += tax;
  }
  const charges =
    Number(invoice.freight ?? 0) +
    Number(invoice.packing_charges ?? 0) +
    Number(invoice.other_charges ?? 0);
  const subtotal = netValue + charges;
  const preRound = subtotal + taxTotal;
  const grandTotal = Math.round(preRound);
  const totals = {
    netValue,
    discount: itemDiscounts,
    subtotal,
    sgst: invoice.is_igst ? 0 : taxTotal / 2,
    cgst: invoice.is_igst ? 0 : taxTotal / 2,
    igst: invoice.is_igst ? taxTotal : 0,
    roundOff: grandTotal - preRound,
    grandTotal,
  };

  return (
    <div
      className="font-serif text-black"
      style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: "9.5pt", lineHeight: 1.2 }}
    >
      {/* HEADER */}
      <div className="flex items-start justify-between gap-4 pb-2">
        <div className="flex-1">
          <h1 className="m-0 font-bold" style={{ fontSize: 15, lineHeight: 1.15 }}>
            {c.name ?? "ABJAD ENGINEERING WORKS"}
          </h1>
          <div className="mt-1" style={{ fontSize: 9 }}>
            <span className="underline font-semibold">OFFICE &amp; WORKS:</span>{" "}
            {[c.address, c.city, c.state ? `(${c.state})` : "", c.pincode]
              .filter(Boolean)
              .join(", ") ||
              "UNIT NO. 008, G-WING, UDYOG BHAVAN -2, PLOT NO. K-3, MIDC ANAND NAGER AMBERNATH (E) PIN 421 506"}
            {(c.mobile || c.alt_mobile) && (
              <>
                , {c.mobile}
                {c.alt_mobile ? ` / ${c.alt_mobile}` : ""}
              </>
            )}
            {c.email && <div className="italic text-blue-700">Email: {c.email}</div>}
            {c.website && <div className="italic text-blue-700">Website: {c.website}</div>}
          </div>
        </div>
        <img src={aewLogo} alt="AEW logo" className="h-20 w-auto object-contain" />
      </div>

      {/* TITLE BANNER */}
      <div
        className="my-1 flex items-center justify-center text-center"
        style={{ height: 22, backgroundColor: "#5b9bd5" }}
      >
        <h2 className="m-0 font-bold text-white" style={{ fontSize: 15 }}>
          {typeLabel}
        </h2>
      </div>

      {/* CUSTOMER + BILL META */}
      <table className="w-full border-collapse text-[11px]">
        <tbody>
          <tr>
            <td
              className={`${cellBorder} px-1 py-[3px] ${label} align-top`}
              style={{ width: "15%" }}
            >
              CUSTOMER NAME
            </td>
            <td className={`${cellBorder} px-1 py-[3px] ${val} align-top`} style={{ width: "38%" }}>
              {invoice.customer_name_snapshot ?? "—"}
            </td>
            <td className={`${cellBorder} px-1 py-[3px] ${label}`} style={{ width: "14%" }}>
              Bill No.
            </td>
            <td className={`${cellBorder} px-1 py-[3px] ${val}`} style={{ width: "13%" }}>
              {billNo(invoice.invoice_number)}
            </td>
            <td className={`${cellBorder} px-1 py-[3px] ${label}`} style={{ width: "7%" }}>
              Date
            </td>
            <td className={`${cellBorder} px-1 py-[3px] ${val}`} style={{ width: "13%" }}>
              {formatDate(invoice.invoice_date)}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} px-1 py-[3px] ${label} align-top`} rowSpan={4}>
              Address
            </td>
            <td
              className={`${cellBorder} px-1 py-[3px] ${val} align-top`}
              rowSpan={4}
              style={{ whiteSpace: "pre-wrap" }}
            >
              {invoice.customer_address_snapshot ?? "—"}
            </td>
            <td className={`${cellBorder} px-1 py-[3px] ${label}`}>PO No.</td>
            <td className={`${cellBorder} px-1 py-[3px] ${val}`} colSpan={3}>
              {invoice.po_number ?? ""}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} px-1 py-[3px] ${label}`}>PO DATE</td>
            <td className={`${cellBorder} px-1 py-[3px] ${val}`} colSpan={3}>
              {invoice.po_date ? formatDate(invoice.po_date) : ""}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} px-1 py-[3px] ${label}`}>Challan No.</td>
            <td className={`${cellBorder} px-1 py-[3px] ${val}`} colSpan={3}>
              {invoice.reference_challan_number ?? ""}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} px-1 py-[3px] ${label}`}>Challan Date</td>
            <td className={`${cellBorder} px-1 py-[3px] ${val}`} colSpan={3}>
              {Array.isArray(invoice.reference_challan_dates) &&
              invoice.reference_challan_dates.length
                ? invoice.reference_challan_dates.map((date: string) => formatDate(date)).join(", ")
                : invoice.reference_challan_date
                  ? formatDate(invoice.reference_challan_date)
                  : ""}
            </td>
          </tr>
        </tbody>
      </table>

      {/* BUYER + COMPANY DETAILS */}
      <table className="w-full border-collapse text-[11px]">
        <tbody>
          <tr className="bg-gray-100">
            <td className={`${cellBorder} p-1 ${label} text-center`} colSpan={2}>
              BUYER DETAILS
            </td>
            <td className={`${cellBorder} p-1 ${label} text-center`} colSpan={2}>
              COMPANY DETAILS
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1 ${label} w-[15%]`}>GSTIN NO.</td>
            <td className={`${cellBorder} p-1 ${val} w-[35%]`}>
              {invoice.customer_gst_snapshot ?? ""}
            </td>
            <td className={`${cellBorder} p-1 ${label} w-[15%]`}>GSTIN NO.</td>
            <td className={`${cellBorder} p-1 ${val} w-[35%]`}>{c.gst_number ?? ""}</td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1 ${label}`}>W/O No.</td>
            <td className={`${cellBorder} p-1 ${val}`}>{invoice.work_order_number ?? ""}</td>
            <td className={`${cellBorder} p-1 ${label}`}>PAN NO.</td>
            <td className={`${cellBorder} p-1 ${val}`}>{c.pan_number ?? ""}</td>
          </tr>
        </tbody>
      </table>

      {/* LINE ITEMS */}
      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-gray-100">
            <th className={`${cellBorder} p-1 w-[6%]`}>Sr. No.</th>
            <th className={`${cellBorder} p-1 w-[10%]`}>HSN /SAC</th>
            <th className={`${cellBorder} p-1 text-left`}>Item Description</th>
            <th className={`${cellBorder} p-1 w-[9%]`}>Qty. (Nos)</th>
            <th className={`${cellBorder} p-1 w-[8%]`}>UOM</th>
            <th className={`${cellBorder} p-1 w-[12%]`}>Unit Rate(Rs)</th>
            <th className={`${cellBorder} p-1 w-[13%]`}>Total Amt.(Rs)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => {
            const rejected = Number(it.rejected_quantity ?? 0);
            const billedQty = rejected > 0 ? Number(it.quantity) - rejected : Number(it.quantity);
            return (
              <tr key={it.id}>
                <td className={`${cellBorder} p-1 text-center`}>{it.sr_no}</td>
                <td className={`${cellBorder} p-1 text-center`}>{it.hsn_code ?? ""}</td>
                <td className={`${cellBorder} p-1`}>
                  {it.description}
                  {rejected > 0 && (
                    <span className="text-[10px] italic">
                      {" "}
                      (Delivered {Number(it.quantity)}, rejected {rejected})
                    </span>
                  )}
                </td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>
                  {billedQty.toFixed(0).padStart(2, "0")}
                </td>
                <td className={`${cellBorder} p-1 text-center`}>{it.uom ?? "NOS"}</td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>
                  {Number(it.unit_rate).toFixed(2)}
                </td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>
                  {(lineTotals[it.id] ?? Number(it.total_amount)).toFixed(2)}
                </td>
              </tr>
            );
          })}
          {/* filler rows */}
          {Array.from({ length: Math.max(0, 8 - items.length) }).map((_, i) => (
            <tr key={`f${i}`}>
              <td className={`${cellBorder} p-1`}>&nbsp;</td>
              <td className={cellBorder}></td>
              <td className={cellBorder}></td>
              <td className={cellBorder}></td>
              <td className={cellBorder}></td>
              <td className={cellBorder}></td>
              <td className={cellBorder}></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* BANK + TOTALS */}
      <table className="w-full border-collapse text-[11px]">
        <tbody>
          <tr>
            <td className={`${cellBorder} p-2 align-top`} rowSpan={11} style={{ width: "55%" }}>
              <div className="grid grid-cols-[110px_1fr] gap-y-1 text-[11px]">
                <div className="font-bold">BANK NAME</div>
                <div>{bank.bankName}</div>

                <div className="font-bold">A/C NO.</div>
                <div>{bank.accountNumber}</div>

                <div className="font-bold">IFSC CODE</div>
                <div>{bank.ifsc}</div>

                <div className="font-bold">BRANCH NAME</div>
                <div>{bank.branch}</div>

                {bank.branchCode && (
                  <>
                    <div className="font-bold">BRANCH CODE</div>
                    <div>{bank.branchCode}</div>
                  </>
                )}

                {bank.upiId && (
                  <>
                    <div className="font-bold">UPI ID</div>
                    <div>{bank.upiId}</div>
                  </>
                )}
              </div>
            </td>
            <td className={`${cellBorder} p-1 ${label}`} colSpan={2}>
              Net Value (Rs.)
            </td>
            <td className={`${cellBorder} p-1 text-right tabular-nums`}>
              {totals.netValue.toFixed(2)}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1`} colSpan={2}>
              Discount
            </td>
            <td className={`${cellBorder} p-1 text-right tabular-nums`}>
              {totals.discount.toFixed(2)}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1`} colSpan={2}>
              Freight
            </td>
            <td className={`${cellBorder} p-1 text-right tabular-nums`}>
              {Number(invoice.freight).toFixed(2)}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1`} colSpan={2}>
              P &amp; F Charges
            </td>
            <td className={`${cellBorder} p-1 text-right tabular-nums`}>
              {Number(invoice.packing_charges).toFixed(2)}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1`} colSpan={2}>
              Sub Total
            </td>
            <td className={`${cellBorder} p-1 text-right tabular-nums`}>
              {totals.subtotal.toFixed(2)}
            </td>
          </tr>
          {!invoice.is_igst ? (
            <>
              <tr>
                <td className={`${cellBorder} p-1 w-[35%]`}>SGST</td>
                <td className={`${cellBorder} p-1 text-center w-[10%]`}>
                  {items[0]?.tax_pct ? `${Number(items[0].tax_pct) / 2}%` : ""}
                </td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>
                  {totals.sgst.toFixed(2)}
                </td>
              </tr>
              <tr>
                <td className={`${cellBorder} p-1`}>CGST</td>
                <td className={`${cellBorder} p-1 text-center`}>
                  {items[0]?.tax_pct ? `${Number(items[0].tax_pct) / 2}%` : ""}
                </td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>
                  {totals.cgst.toFixed(2)}
                </td>
              </tr>
              <tr>
                <td className={`${cellBorder} p-1`}>IGST</td>
                <td className={`${cellBorder} p-1 text-center`}>----</td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>0.00</td>
              </tr>
            </>
          ) : (
            <>
              <tr>
                <td className={`${cellBorder} p-1`}>SGST</td>
                <td className={`${cellBorder} p-1 text-center`}>----</td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>0.00</td>
              </tr>
              <tr>
                <td className={`${cellBorder} p-1`}>CGST</td>
                <td className={`${cellBorder} p-1 text-center`}>----</td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>0.00</td>
              </tr>
              <tr>
                <td className={`${cellBorder} p-1`}>IGST</td>
                <td className={`${cellBorder} p-1 text-center`}>
                  {items[0]?.tax_pct ? `${items[0].tax_pct}%` : ""}
                </td>
                <td className={`${cellBorder} p-1 text-right tabular-nums`}>
                  {totals.igst.toFixed(2)}
                </td>
              </tr>
            </>
          )}
          <tr>
            <td className={`${cellBorder} p-1`} colSpan={2}>
              Sub Total
            </td>
            <td className={`${cellBorder} p-1 text-right tabular-nums`}>
              {(totals.subtotal + totals.sgst + totals.cgst + totals.igst).toFixed(2)}
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1`} colSpan={2}>
              Round Off
            </td>
            <td className={`${cellBorder} p-1 text-right tabular-nums`}>
              {totals.roundOff.toFixed(2)}
            </td>
          </tr>
          <tr className="bg-gray-100">
            <td className={`${cellBorder} p-1 font-bold`} colSpan={2}>
              Grand Total (Rs)
            </td>
            <td className={`${cellBorder} p-1 text-right font-bold tabular-nums`}>
              {totals.grandTotal.toFixed(2)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* IN WORDS */}
      <div className={`${cellBorder} border-t-0 p-1 text-[11px] italic`}>
        In Words. {amountInWords(totals.grandTotal)}
      </div>

      {/* FOOTER META + SIGNATURE */}
      <table className="w-full border-collapse text-[11px]">
        <tbody>
          <tr>
            <td className={`${cellBorder} p-1 w-[60%]`}>
              <span className="font-bold">Delivery :</span> By Road
            </td>
            <td className={`${cellBorder} p-1 text-right align-top`} rowSpan={3}>
              <div className="font-bold">
                For{" "}
                <span className="text-red-600 underline">
                  {c.name ?? "ABJAD ENGINEERING WORKS"}
                </span>
              </div>
              <div className="my-8">&nbsp;</div>
              <div className="font-semibold">Authorised Signatory</div>
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1`}>
              <span className="font-bold">Payment :</span> 100% against Performa Invoice
            </td>
          </tr>
          <tr>
            <td className={`${cellBorder} p-1`}>
              <span className="font-bold">Contact Person</span> &nbsp; {c.contact_person ?? "—"}{" "}
              &nbsp; &nbsp; &nbsp; {c.mobile ?? ""}
              {c.alt_mobile ? ` / ${c.alt_mobile}` : ""}
            </td>
          </tr>
        </tbody>
      </table>

      {/* DECLARATION */}
      <div className="mt-2 text-[10px]">
        <div className="font-bold">DECLARATION.</div>
        <div>
          {c.declaration ??
            "WE DECLARE THAT THIS INVOICE SHOWS THE ACTUAL PRICE OF THE GOODS DESCRIBED THAT ALL PARTICULARS ARE TRUE AND CORRECT"}
        </div>
      </div>

      <div className="mt-4 text-[10px] italic text-gray-600">1 | P a g e</div>
    </div>
  );
}
