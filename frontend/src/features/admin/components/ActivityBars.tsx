import type { TimePoint } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";
import { timelineMax } from "../utils";

export function ActivityBars({ points, label }: { points: TimePoint[]; label: string }) {
  const max = timelineMax(points);
  if (points.length === 0 || max === 0) {
    return <p className="text-sm text-muted-foreground">No activity recorded yet.</p>;
  }
  return (
    <div className="space-y-2">
      <div className="flex h-28 items-end gap-1" role="img" aria-label={label}>
        {points.map((point) => (
          <div
            key={point.date}
            className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
            title={`${formatDate(point.date)}: ${point.count}`}
          >
            <span
              className="w-full rounded-t bg-primary/70"
              style={{ height: `${Math.max(4, Math.round((point.count / max) * 100))}%` }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{formatDate(points[0]?.date)}</span>
        <span>{formatDate(points[points.length - 1]?.date)}</span>
      </div>
    </div>
  );
}
