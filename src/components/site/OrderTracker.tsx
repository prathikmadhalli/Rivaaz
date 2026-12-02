import { Check } from "lucide-react";
import { ORDER_STATUS_LABEL, ORDER_STEPS } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";

export function OrderTracker({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return <p className="micro-xs text-amber">This order was cancelled</p>;
  }
  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="flex items-center" aria-label="Order progress">
      {ORDER_STEPS.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-2">
              <span
                className={
                  "flex h-7 w-7 items-center justify-center rounded-full border " +
                  (done
                    ? "border-champagne bg-champagne text-espresso-deep"
                    : "border-hairline text-champagne/40")
                }
                aria-current={i === current ? "step" : undefined}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <span className="text-[10px]">{i + 1}</span>
                )}
              </span>
              <span className={"micro-xs " + (done ? "text-champagne" : "text-champagne/45")}>
                {ORDER_STATUS_LABEL[s]}
              </span>
            </div>
            {i < ORDER_STEPS.length - 1 && (
              <span
                className={
                  "mx-2 mb-6 h-px flex-1 " + (i < current ? "bg-champagne" : "bg-hairline")
                }
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
