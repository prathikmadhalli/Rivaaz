import { Star } from "lucide-react";

export function StarRating({
  value,
  size = 12,
  className = "",
}: {
  value: number;
  size?: number;
  className?: string;
}) {
  return (
    <span
      role="img"
      className={"inline-flex items-center gap-0.5 " + className}
      aria-label={`${value.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star
              className="absolute inset-0 text-champagne/30"
              style={{ width: size, height: size }}
              strokeWidth={1.25}
            />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star
                className="fill-champagne text-champagne"
                style={{ width: size, height: size }}
                strokeWidth={1.25}
              />
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function RatingBadge({ rating, count }: { rating: number; count: number }) {
  if (!count) return <span className="micro-xs text-champagne/80">New arrival</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <StarRating value={Number(rating)} size={12} />
      <span className="micro-xs text-champagne/80">
        {Number(rating).toFixed(1)} ({count})
      </span>
    </span>
  );
}
