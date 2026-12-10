import { Check } from "lucide-react";
import { ORDER_STATUS_LABEL, ORDER_STEPS } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";

export function OrderTracker({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return <p className="micro-xs text-amber">This order was cancelled</p>;
  }
  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="grid grid-cols-3" aria-label="Order progress">
      {ORDER_STEPS.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s} className="relative flex flex-col items-center">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={
                  "absolute left-0 right-1/2 top-3.5 -z-0 h-px " +
                  (i <= current ? "bg-champagne" : "bg-hairline")
                }
              />
            )}
            {i < ORDER_STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={
                  "absolute left-1/2 right-0 top-3.5 -z-0 h-px " +
                  (i < current ? "bg-champagne" : "bg-hairline")
                }
              />
            )}
            <span
              className={
                "relative z-10 flex h-7 w-7 items-center justify-center rounded-full border " +
                (done
                  ? "border-champagne bg-champagne text-espresso-deep"
                  : "border-hairline bg-mocha text-champagne/80")
              }
              aria-current={i === current ? "step" : undefined}
            >
              {done ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <span className="text-xs">{i + 1}</span>
              )}
            </span>
            <span
              className={
                "micro-xs mt-2 text-center " + (done ? "text-champagne" : "text-champagne/80")
              }
            >
              {ORDER_STATUS_LABEL[s]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
