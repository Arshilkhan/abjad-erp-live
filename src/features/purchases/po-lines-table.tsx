import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TypeaheadInput, type TypeaheadOption } from "@/components/common/typeahead-input";
import { formatINR } from "@/lib/format";
import type { POLine } from "@/hooks/use-po-form";

type Props = {
  lines: POLine[];
  productOptions: TypeaheadOption[];
  addLine: () => void;
  removeLine: (index: number) => void;
  setLine: (index: number, key: keyof POLine, value: any) => void;
  changeProductName: (index: number, value: string) => void;
  selectProduct: (index: number, productId: string, label: string) => void;
};

export function POLinesTable({
  lines, productOptions, addLine, removeLine, setLine, changeProductName, selectProduct,
}: Props) {
  return (
    <div className="mt-4">
      <div className="mb-2 flex items-center justify-between">
        <Label>Line Items</Label>
        <Button type="button" size="sm" variant="outline" onClick={addLine}>
          <Plus className="mr-1 h-3 w-3" />
          Add Line
        </Button>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full min-w-[700px] text-sm">
          <thead className="bg-muted/50 text-xs uppercase">
            <tr>
              <th className="p-2 text-left">Product Name</th>
              <th className="p-2 text-left">Description</th>
              <th className="p-2 w-20">HSN</th>
              <th className="p-2 w-20">Qty</th>
              <th className="p-2 w-24">Rate</th>
              <th className="p-2 w-20">GST%</th>
              <th className="p-2 w-24 text-right">Total</th>
              <th className="p-2 w-10"></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr key={index} className="border-t">
                <td className="p-1">
                  <TypeaheadInput
                    value={line.product_name}
                    options={productOptions}
                    placeholder="Product name"
                    onChange={(value) => changeProductName(index, value)}
                    onSelect={(option) =>
                      selectProduct(index, option.id, option.label)
                    }
                  />
                </td>
                <td className="p-1">
                  <Input
                    value={line.description}
                    onChange={(event) => setLine(index, "description", event.target.value)}
                  />
                </td>
                <td className="p-1">
                  <Input
                    value={line.hsn}
                    onChange={(event) => setLine(index, "hsn", event.target.value)}
                  />
                </td>
                <td className="p-1">
                  <Input
                    type="number"
                    value={line.qty}
                    onChange={(event) => setLine(index, "qty", Number(event.target.value))}
                  />
                </td>
                <td className="p-1">
                  <Input
                    type="number"
                    step="0.01"
                    value={line.rate}
                    onChange={(event) => setLine(index, "rate", Number(event.target.value))}
                  />
                </td>
                <td className="p-1">
                  <Input
                    type="number"
                    value={line.tax_pct}
                    onChange={(event) => setLine(index, "tax_pct", Number(event.target.value))}
                  />
                </td>
                <td className="p-1 text-right tabular-nums">
                  {formatINR(line.qty * line.rate * (1 + line.tax_pct / 100), {
                    withSymbol: false,
                  })}
                </td>
                <td className="p-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => removeLine(index)}
                    disabled={lines.length === 1}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
