import { Progress } from "@/components/ui/progress";
import { percent } from "../utils";

export function DistributionList({
  rows,
  total,
  emptyLabel = "No data yet.",
}: {
  rows: { key: string; label: string; count: number }[];
  total: number;
  emptyLabel?: string;
}) {
  const visible = rows.filter((row) => row.count > 0);
  if (visible.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
  }
  return (
    <div className="space-y-3">
      {visible.map((row) => (
        <div key={row.key} className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span>{row.label}</span>
            <span className="text-muted-foreground">
              {row.count} · {percent(row.count, total)}%
            </span>
          </div>
          <Progress value={percent(row.count, total)} label={`${row.label}: ${row.count}`} />
        </div>
      ))}
    </div>
  );
}
