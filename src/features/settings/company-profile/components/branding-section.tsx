import { useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { prepareBrandImage } from "../prepare-brand-image";
import { useCompanyBranding, type BrandingDraft } from "../use-company-branding";

type ImageKey = "logo_data" | "signature_data" | "stamp_data";
type ToggleKey = "show_signature" | "show_stamp";

type SlotProps = {
  id: string;
  title: string;
  hint: string;
  value: string | null;
  onChange: (value: string | null) => void;
  toggle?: {
    label: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
  };
};

function ImageSlot({ id, title, hint, value, onChange, toggle }: SlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [processing, setProcessing] = useState(false);

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setProcessing(true);
    try {
      onChange(await prepareBrandImage(file));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div>
        <div className="text-sm font-medium">{title}</div>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>

      <div className="flex h-32 items-center justify-center rounded-md border border-dashed bg-[repeating-conic-gradient(#f4f4f5_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]">
        {value ? (
          <img src={value} alt={title} className="max-h-28 max-w-full object-contain" />
        ) : (
          <ImagePlus className="h-8 w-8 text-muted-foreground" aria-hidden />
        )}
      </div>

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFile}
      />

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1"
          disabled={processing}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="mr-1.5 h-3.5 w-3.5" />
          {processing ? "Processing…" : value ? "Replace" : "Upload"}
        </Button>
        {value && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Remove ${title.toLowerCase()}`}
            onClick={() => onChange(null)}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {toggle && (
        <div className="flex items-center gap-2">
          <Checkbox
            id={`${id}-show`}
            checked={toggle.checked && !!value}
            disabled={!value}
            onCheckedChange={(checked) => toggle.onCheckedChange(checked === true)}
          />
          <Label htmlFor={`${id}-show`} className="text-xs font-normal">
            {toggle.label}
          </Label>
        </div>
      )}
    </div>
  );
}

export function BrandingSection({ companyId }: { companyId: string | undefined }) {
  const branding = useCompanyBranding(companyId);
  const { draft, setDraft } = branding;

  const setImage = (key: ImageKey) => (value: string | null) =>
    setDraft((previous: BrandingDraft) => ({
      ...previous,
      [key]: value,
      // A freshly uploaded signature/stamp is switched on; removing one switches it off.
      ...(key === "signature_data" ? { show_signature: !!value } : {}),
      ...(key === "stamp_data" ? { show_stamp: !!value } : {}),
    }));

  const setToggle = (key: ToggleKey) => (checked: boolean) =>
    setDraft((previous: BrandingDraft) => ({ ...previous, [key]: checked }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Logo, Signature &amp; Stamp</CardTitle>
        <CardDescription>
          The logo appears on documents, the sign-in page and the browser tab. The signature and
          stamp are printed in the “Authorised Signatory” box of invoices and challans when switched
          on. PNG with a transparent background works best for the signature and stamp.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!companyId ? (
          <p className="text-sm text-muted-foreground">
            Save the company details above first, then add the logo, signature and stamp.
          </p>
        ) : branding.loading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : branding.error ? (
          <p className="text-sm text-destructive">
            Could not load branding: {branding.error.message}
          </p>
        ) : (
          <>
            <div className="grid gap-3 md:grid-cols-3">
              <ImageSlot
                id="brand-logo"
                title="Company logo"
                hint="Shown at the top right of every document."
                value={draft.logo_data}
                onChange={setImage("logo_data")}
              />
              <ImageSlot
                id="brand-signature"
                title="Signature"
                hint="Signature of the authorised signatory."
                value={draft.signature_data}
                onChange={setImage("signature_data")}
                toggle={{
                  label: "Print signature on documents",
                  checked: draft.show_signature,
                  onCheckedChange: setToggle("show_signature"),
                }}
              />
              <ImageSlot
                id="brand-stamp"
                title="Company stamp"
                hint="Company seal or rubber stamp."
                value={draft.stamp_data}
                onChange={setImage("stamp_data")}
                toggle={{
                  label: "Print stamp on documents",
                  checked: draft.show_stamp,
                  onCheckedChange: setToggle("show_stamp"),
                }}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!branding.dirty || branding.saving}
                onClick={branding.onReset}
              >
                Discard changes
              </Button>
              <Button
                type="button"
                disabled={!branding.dirty || branding.saving}
                onClick={branding.onSave}
              >
                {branding.saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
