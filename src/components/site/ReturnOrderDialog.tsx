import { useState } from "react";
import { toast } from "sonner";
import { CheckSquare, Loader2, RotateCcw, ShieldCheck, Square } from "lucide-react";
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
  formatOrderActionError,
  getReturnEligibility,
  RETURN_REASONS,
  withSessionRefresh,
} from "@/lib/orders";
import { requestReturn } from "@/lib/orders.functions";
import type { OrderStatus, PaymentMethod } from "@/lib/types";

interface ReturnOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order: {
    id: string;
    order_number: string;
    total_amount: number;
    order_status: OrderStatus;
    delivered_at?: string | null;
    created_at: string;
    payment_method: PaymentMethod;
  };
  onSuccess?: () => void;
}

export function ReturnOrderDialog({
  open,
  onOpenChange,
  order,
  onSuccess,
}: ReturnOrderDialogProps) {
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [comments, setComments] = useState("");
  const [confirmedTags, setConfirmedTags] = useState(false);
  const [loading, setLoading] = useState(false);

  const eligibility = getReturnEligibility(order);

  async function handleSubmitReturn() {
    if (!confirmedTags) {
      toast.error("Please confirm that authentic tags and original packaging are intact.");
      return;
    }

    setLoading(true);
    try {
      const res = await withSessionRefresh(() =>
        requestReturn({
          data: {
            order_id: order.id,
            reason,
            comments: comments.trim() || undefined,
            confirm_tags_packaging: true,
          },
        }),
      );

      if (!res.ok) {
        toast.error(res.error || "Unable to submit return request.");
        return;
      }

      toast.success(res.message, { duration: 8000 });
      onOpenChange(false);
      onSuccess?.();
    } catch (e) {
      toast.error(formatOrderActionError(e, "Error submitting return request."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-champagne/30 bg-espresso text-champagne sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 text-amber">
            <RotateCcw className="h-5 w-5 shrink-0" />
            <DialogTitle className="font-display text-2xl text-champagne">
              7-Day Saree Return Guarantee
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm text-champagne/70">
            Order {order.order_number} · {eligibility.statusLabel}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-3 space-y-4">
          {/* Policy Information Box */}
          <div className="border border-champagne/20 bg-champagne/5 p-4 text-xs text-champagne/90 space-y-2 leading-relaxed">
            <div className="flex items-center gap-1.5 font-medium text-amber uppercase tracking-wider text-[11px]">
              <ShieldCheck className="h-4 w-4" />
              <span>Complimentary Doorstep Reverse Pickup</span>
            </div>
            <p>
              Once your request is submitted, our courier partner will schedule a complimentary
              pickup from your delivery address within 2–3 business days.
            </p>
            <p>
              Upon safe arrival and verification at our atelier, a full refund of{" "}
              <span className="font-semibold text-ivory">{formatINR(order.total_amount)}</span> will
              be credited directly back to your original payment method (or bank account for COD
              orders).
            </p>
          </div>

          {/* Reason Selection */}
          <div className="space-y-1.5">
            <label htmlFor="return-reason" className="micro text-champagne/80">
              Return Reason *
            </label>
            <select
              id="return-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full border border-champagne/30 bg-espresso/90 px-3 py-2 text-sm text-champagne focus:border-amber focus:outline-none"
            >
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r} className="bg-espresso text-champagne">
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* Additional Comments */}
          <div className="space-y-1.5">
            <label htmlFor="return-comments" className="micro text-champagne/80">
              Additional Notes / Feedback (Optional)
            </label>
            <textarea
              id="return-comments"
              rows={2}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Tell our weavers any specifics about your experience…"
              className="w-full border border-champagne/30 bg-transparent p-2 text-sm text-champagne placeholder:text-champagne/40 focus:border-amber focus:outline-none"
            />
          </div>

          {/* Mandatory Tag & Packaging Confirmation Checkbox */}
          <div
            onClick={() => setConfirmedTags(!confirmedTags)}
            className="flex cursor-pointer items-start gap-3 border border-amber/40 bg-amber/5 p-3 transition-colors hover:bg-amber/10"
          >
            <button
              type="button"
              className="mt-0.5 shrink-0 text-amber focus:outline-none"
              aria-label="Confirm tags and packaging"
            >
              {confirmedTags ? (
                <CheckSquare className="h-4 w-4 text-amber" />
              ) : (
                <Square className="h-4 w-4 text-champagne/60" />
              )}
            </button>
            <label
              htmlFor="confirm-tags"
              className="cursor-pointer select-none text-xs text-champagne/90 leading-tight"
            >
              <span className="font-medium text-ivory">Mandatory Condition:</span> I confirm the
              saree is unworn, unwashed, and kept in its original luxury presentation box with all
              authentic tags and Silk Mark seals intact.
            </label>
          </div>
        </div>

        <DialogFooter className="mt-6 flex gap-2 sm:justify-end">
          <Button
            type="button"
            variant="hairline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Keep Saree
          </Button>
          <Button
            type="button"
            variant="gold"
            size="sm"
            onClick={handleSubmitReturn}
            disabled={loading || !confirmedTags}
            className="border-amber bg-amber text-espresso hover:bg-amber/90 disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Submitting…
              </span>
            ) : (
              "Submit Return Request"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
