import { useState } from "react";
import { toast } from "sonner";
import { CheckSquare, Film, Loader2, RotateCcw, ShieldCheck, Square, Upload } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  EXCHANGE_REASONS,
  formatOrderActionError,
  getReturnEligibility,
  withSessionRefresh,
} from "@/lib/orders";
import { createExchangeVideoUploadUrl, requestReturn } from "@/lib/orders.functions";
import { readFileBytes } from "@/lib/image-upload";
import type { OrderStatus, PaymentMethod } from "@/lib/types";
import {
  type AllowedVideoMime,
  inspectVideoMagicBytes,
  MAX_EXCHANGE_VIDEO_BYTES,
} from "@/lib/video-upload";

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
  const [reason, setReason] = useState<string>(EXCHANGE_REASONS[0]);
  const [comments, setComments] = useState("");
  const [confirmedTags, setConfirmedTags] = useState(false);
  const [confirmedUncutVideo, setConfirmedUncutVideo] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoMime, setVideoMime] = useState<AllowedVideoMime | null>(null);
  const [uploadStage, setUploadStage] = useState<"idle" | "uploading" | "submitting">("idle");

  const eligibility = getReturnEligibility(order);
  const busy = uploadStage !== "idle";

  async function handleVideoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setVideoFile(null);
      setVideoMime(null);
      return;
    }
    if (file.size <= 0 || file.size > MAX_EXCHANGE_VIDEO_BYTES) {
      toast.error("Unboxing video must be 45 MB or smaller.");
      e.target.value = "";
      setVideoFile(null);
      setVideoMime(null);
      return;
    }
    try {
      const header = await readFileBytes(file.slice(0, 16));
      const magic = inspectVideoMagicBytes(header, file.type);
      if (!magic.ok) {
        toast.error(magic.error);
        e.target.value = "";
        setVideoFile(null);
        setVideoMime(null);
        return;
      }
      setVideoFile(file);
      setVideoMime(magic.mime);
    } catch {
      toast.error("Could not read that video file. Please choose another video.");
      e.target.value = "";
      setVideoFile(null);
      setVideoMime(null);
    }
  }

  async function handleSubmitExchange() {
    if (!videoFile || !videoMime) {
      toast.error("Please upload your continuous, uncut unboxing video proof first.");
      return;
    }
    if (!confirmedUncutVideo) {
      toast.error("Please confirm that the video is uncut and starts from the unopened parcel.");
      return;
    }
    if (!confirmedTags) {
      toast.error("Please confirm that authentic tags and original packaging are intact.");
      return;
    }

    setUploadStage("uploading");
    try {
      const ticket = await withSessionRefresh(() =>
        createExchangeVideoUploadUrl({
          data: {
            order_id: order.id,
            content_type: videoMime,
            file_size: videoFile.size,
          },
        }),
      );

      if (!ticket.ok) {
        toast.error(ticket.error || "Could not prepare video upload.");
        return;
      }

      const { error: uploadErr } = await supabase.storage
        .from("exchange-proofs")
        .uploadToSignedUrl(ticket.path, ticket.token, videoFile, {
          contentType: videoMime,
        });

      if (uploadErr) {
        toast.error("Video upload failed. Please check your connection and try again.");
        return;
      }

      setUploadStage("submitting");
      const res = await withSessionRefresh(() =>
        requestReturn({
          data: {
            order_id: order.id,
            reason,
            comments: comments.trim() || undefined,
            video_proof_path: ticket.path,
            confirm_tags_packaging: true,
            confirm_unboxing_video: true,
          },
        }),
      );

      if (!res.ok) {
        toast.error(res.error || "Unable to submit exchange request.");
        return;
      }

      toast.success(res.message, { duration: 8000 });
      onOpenChange(false);
      onSuccess?.();
    } catch (e) {
      toast.error(formatOrderActionError(e, "Error submitting exchange request."));
    } finally {
      setUploadStage("idle");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[calc(100vw-2rem)] overflow-y-auto border-champagne/30 bg-espresso text-champagne sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 text-amber">
            <RotateCcw className="h-5 w-5 shrink-0" />
            <DialogTitle className="font-display text-2xl text-champagne">
              48-Hour Damaged-Item Exchange
            </DialogTitle>
          </div>
          <DialogDescription className="text-sm text-champagne/75">
            Order {order.order_number} · {eligibility.statusLabel}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-3">
          <div className="space-y-1.5 border border-champagne/20 bg-champagne/5 p-3 text-xs leading-relaxed text-champagne/90">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-amber">
              <ShieldCheck className="h-4 w-4" />
              <span>Exchange Only Policy (No Refunds)</span>
            </div>
            <p>
              Rivaaz verifies and records every saree on video before dispatch. Exchanges apply only
              for damaged, defective, or wrong pieces reported within{" "}
              <strong>48 hours of delivery</strong> with an uncut parcel-opening video.
            </p>
            <p className="text-champagne/75">
              Once approved, we arrange pickup and dispatch a replacement saree. A full refund is
              issued only if the verified piece is out of stock.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exchange-reason" className="micro text-champagne/80">
              Damage / Issue Reason *
            </label>
            <select
              id="exchange-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={busy}
              className="w-full border border-champagne/30 bg-espresso/90 px-3 py-2 text-sm text-champagne focus:border-amber focus:outline-none"
            >
              {EXCHANGE_REASONS.map((r) => (
                <option key={r} value={r} className="bg-espresso text-champagne">
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exchange-video" className="micro text-champagne/80">
              Uncut 360° Unboxing Video Proof * (max 45 MB)
            </label>
            <label
              htmlFor="exchange-video"
              className={
                "flex cursor-pointer items-center gap-3 border border-dashed p-3 text-xs transition-colors " +
                (videoFile
                  ? "border-amber bg-amber/10 text-champagne"
                  : "border-champagne/35 hover:border-amber/70 text-champagne/80")
              }
            >
              {videoFile ? (
                <Film className="h-5 w-5 shrink-0 text-amber" />
              ) : (
                <Upload className="h-5 w-5 shrink-0 text-amber/80" />
              )}
              <span className="flex-1 truncate">
                {videoFile
                  ? `${videoFile.name} (${(videoFile.size / (1024 * 1024)).toFixed(1)} MB)`
                  : "Choose continuous unboxing video from sealed label to saree inspection"}
              </span>
            </label>
            <input
              id="exchange-video"
              type="file"
              accept="video/*"
              onChange={handleVideoChange}
              disabled={busy}
              className="sr-only"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exchange-comments" className="micro text-champagne/80">
              Describe the Damage or Issue (Optional)
            </label>
            <textarea
              id="exchange-comments"
              rows={2}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              disabled={busy}
              placeholder="e.g. Small tear near the pallu border shown at 0:18 in the video…"
              className="w-full border border-champagne/30 bg-transparent p-2 text-sm text-champagne placeholder:text-champagne/40 focus:border-amber focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setConfirmedUncutVideo(!confirmedUncutVideo)}
            disabled={busy}
            className="flex w-full items-start gap-3 border border-champagne/25 bg-champagne/5 p-3 text-left transition-colors hover:border-amber/60"
          >
            {confirmedUncutVideo ? (
              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
            ) : (
              <Square className="mt-0.5 h-4 w-4 shrink-0 text-champagne/60" />
            )}
            <span className="text-xs leading-tight text-champagne/90">
              <strong className="text-ivory">Unboxing Video Confirmation:</strong> This video is
              continuous and unedited, starting cleanly from the unopened shipping label.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmedTags(!confirmedTags)}
            disabled={busy}
            className="flex w-full items-start gap-3 border border-amber/40 bg-amber/5 p-3 text-left transition-colors hover:bg-amber/10"
          >
            {confirmedTags ? (
              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
            ) : (
              <Square className="mt-0.5 h-4 w-4 shrink-0 text-champagne/60" />
            )}
            <span className="text-xs leading-tight text-champagne/90">
              <strong className="text-ivory">Tags &amp; Packaging Intact:</strong> The saree is
              unworn, unwashed, and kept in original packaging with all tags and Silk Mark seals.
            </span>
          </button>
        </div>

        <DialogFooter className="mt-5 flex gap-2 sm:justify-end">
          <Button
            type="button"
            variant="hairline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="gold"
            size="sm"
            onClick={handleSubmitExchange}
            disabled={busy || !videoFile || !confirmedUncutVideo || !confirmedTags}
            className="border-amber bg-amber text-espresso hover:bg-amber/90 disabled:opacity-50"
          >
            {uploadStage === "uploading" ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Uploading video…
              </span>
            ) : uploadStage === "submitting" ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Submitting…
              </span>
            ) : (
              "Submit Exchange Request"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
