export const CUSTOMER_COLUMNS =
  "id, customer_name, company_name, gst_number, billing_address, state, state_code, contact_person, mobile, email";
export const PRODUCT_COLUMNS =
  "id, product_name, product_code, hsn_code, unit, gst_percentage, selling_price";

export const MAX_FILES = 200;
export const MAX_FILE_SIZE = 15 * 1024 * 1024;
export const CONCURRENCY = 3;
export const ALLOWED_EXTENSIONS = new Set(["pdf", "doc", "docx"]);
export const REFERENCE_STALE_MS = 5 * 60 * 1000;
const WHITESPACE = /\s+/g;

export const CHARGE_FIELDS = [
  ["freight", "Freight"],
  ["packing_charges", "Packing Charges"],
  ["other_charges", "Other Charges"],
  ["transportation_charges", "Transportation Charges"],
  ["delivery_charges", "Delivery Charges"],
] as const;

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Could not read document."));
    reader.onerror = () => reject(new Error("Failed to read document."));
    reader.readAsDataURL(file);
  });
}

export function toNumber(value: unknown, fallback = 0) {
  const result = Number(value);
  return Number.isFinite(result) ? result : fallback;
}

export function normalized(value?: string | null) {
  return (value ?? "").trim().toLowerCase().replace(WHITESPACE, " ");
}

// The shared report helper handles date ranges; it does not expose this
// date-to-financial-year label formatter, so keep this exact helper local.
export function getFinancialYear(date?: string | null) {
  if (!date) return "";

  const [yearPart, monthPart] = date.slice(0, 10).split("-");
  const year = Number(yearPart);
  const month = Number(monthPart);

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return "";
  }

  const startYear = month < 4 ? year - 1 : year;
  return `${startYear}-${startYear + 1}`;
}

export function invoiceDuplicateKey(invoiceNumber?: string | null, invoiceDate?: string | null) {
  const normalizedNumber = normalized(invoiceNumber);
  const financialYear = getFinancialYear(invoiceDate);
  if (!normalizedNumber || !financialYear) return "";
  return `${normalizedNumber}|${financialYear}`;
}

export async function runPool<T>(
  queue: T[],
  worker: (entry: T) => Promise<void>,
  concurrency = CONCURRENCY,
) {
  let cursor = 0;
  const run = async () => {
    while (cursor < queue.length) {
      const entry = queue[cursor++];
      if (entry) await worker(entry);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, run));
}
