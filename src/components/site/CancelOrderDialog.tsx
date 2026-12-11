import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/pricing";
import {
  CANCELLATION_REASONS,
  formatOrderActionError,
  PAYMENT_LABEL,
  withSessionRefresh,
} from "@/lib/orders";
import { cancelOrder } from "@/lib/orders.functions";
import type { PaymentMethod, PaymentStatus } from "@/lib/types";

interface CancelOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: {
    id: string;
    order_number: string;
    total_amount: number;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
  };
  onSuccess?: () => void;
}

export function CancelOrderDialog({
  open,
  onOpenChange,
  order,
  onSuccess,
}: CancelOrderDialogProps) {
  const [reason, setReason] = useState<string>(CANCELLATION_REASONS[0]);
  const [customReason, setCustomReason] = useState("");
  const [loading, setLoading] = useState(false);

  const isPaidOnline = order.payment_status === "paid" && order.payment_method !== "cod";

  async function handleConfirmCancel() {
    setLoading(true);
    const selectedReason =
      reason === "Other reason" && customReason.trim() ? customReason.trim() : reason;
    try {
      const res = await withSessionRefresh(() =>
        cancelOrder({
          data: {
            order_id: order.id,
            reason: selectedReason,
          },
        }),
      );

      if (!res.ok) {
        toast.error(res.error || "Failed to cancel order.");
        return;
      }

      toast.success(res.message, { duration: 6000 });
      onOpenChange(false);
      onSuccess?.();
    } catch (e) {
      toast.error(formatOrderActionError(e, "Error cancelling order."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-champagne/30 bg-espresso text-champagne sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-amber">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <DialogTitle className="font-display text-2xl text-champagne">
              Cancel Order {order.order_number}
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm text-champagne/70">
            Please review the cancellation details for your handloom order below.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-3 space-y-4">
          {/* Refund Notice Box */}
          <div className="border border-champagne/20 bg-champagne/5 p-4 text-xs text-champagne/90 leading-relaxed">
            {isPaidOnline ? (
              <>
                <p className="font-medium text-amber uppercase tracking-wider text-[11px] mb-1">
                  Automatic Refund to Source Account
                </p>
                <p>
                  A 100% refund of{" "}
                  <span className="font-semibold text-ivory">{formatINR(order.total_amount)}</span>{" "}
                  will be automatically refunded to your original payment account (
                  {PAYMENT_LABEL[order.payment_method]}). The amount will reflect in your UPI
                  account, card, or bank statement within 5–7 business days.
                </p>
              </>
            ) : order.payment_method === "cod" ? (
              <>
                <p className="font-medium text-amber uppercase tracking-wider text-[11px] mb-1">
                  Cash on Delivery Order
                </p>
                <p>
                  No payment was collected for this order. It will be cancelled immediately at zero
                  charge, and the saree will be restocked.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium text-amber uppercase tracking-wider text-[11px] mb-1">
                  Awaiting Payment Order
                </p>
                <p>No payment was deducted. This order will be closed immediately.</p>
              </>
            )}
          </div>

          {/* Reason Selection */}
          <div className="space-y-1.5">
            <label htmlFor="cancel-reason" className="micro text-champagne/80">
              Reason for Cancellation
            </label>
            <select
              id="cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full border border-champagne/30 bg-espresso/90 px-3 py-2 text-sm text-champagne focus:border-amber focus:outline-none"
            >
              {CANCELLATION_REASONS.map((r) => (
                <option key={r} value={r} className="bg-espresso text-champagne">
                  {r}
                </option>
              ))}
            </select>
          </div>

          {reason === "Other reason" && (
            <div className="space-y-1.5">
              <label htmlFor="custom-reason" className="micro text-champagne/80">
                Please specify
              </label>
              <textarea
                id="custom-reason"
                rows={2}
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Tell us what happened…"
                className="w-full border border-champagne/30 bg-transparent p-2 text-sm text-champagne placeholder:text-champagne/40 focus:border-amber focus:outline-none"
              />
            </div>
          )}

          <p className="text-[11px] text-champagne/60 italic">
            * Upon cancellation, your reserved saree pieces are immediately returned to stock for
            other patrons.
          </p>
        </div>

        <DialogFooter className="mt-6 flex gap-2 sm:justify-end">
          <Button
            type="button"
            variant="hairline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Keep Order
          </Button>
          <Button
            type="button"
            variant="gold"
            size="sm"
            onClick={handleConfirmCancel}
            disabled={loading}
            className="border-amber/80 bg-amber text-espresso hover:bg-amber/90"
          >
            {loading ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Cancelling…
              </span>
            ) : (
              "Confirm Cancellation"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
