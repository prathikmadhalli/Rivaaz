import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, ImagePlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { reviewsQuery } from "@/lib/products";
import { submitReview, uploadReviewImage } from "@/lib/orders.functions";
import {
  bytesToBase64,
  inspectImageMagicBytes,
  MAX_IMAGE_UPLOAD_BYTES,
  readFileBytes,
} from "@/lib/image-upload";
import type { Product } from "@/lib/types";
import { StarRating } from "./StarRating";
import { isSafeHttpsImageUrl } from "@/lib/safe-validation";

export function Reviews({ product }: { product: Product }) {
  const { data: reviews = [] } = useQuery(reviewsQuery(product.id));
  const [filter, setFilter] = useState<number | null>(null);
  const counts = [5, 4, 3, 2, 1].map((s) => ({
    star: s,
    n: reviews.filter((r) => r.rating === s).length,
  }));
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const shown = filter ? reviews.filter((r) => r.rating === filter) : reviews;

  return (
    <section className="border-t border-hairline py-16" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading" className="display-title text-4xl text-champagne md:text-5xl">
        Reviews
      </h2>
      <div className="mt-10 grid gap-12 md:grid-cols-[320px_1fr]">
        <div>
          <p className="font-display text-6xl text-champagne">
            {avg.toFixed(1)}
            <span className="text-2xl text-champagne/80"> / 5.0</span>
          </p>
          <StarRating value={avg} size={16} className="mt-2" />
          <p className="micro-xs mt-2 text-champagne/80">{reviews.length} verified reviews</p>
          <ul className="mt-6 space-y-2">
            {counts.map(({ star, n }) => (
              <li key={star}>
                <button
                  type="button"
                  onClick={() => setFilter(filter === star ? null : star)}
                  aria-pressed={filter === star}
                  className={
                    "flex w-full items-center gap-3 text-xs " +
                    (filter === star ? "text-ivory" : "text-champagne/85")
                  }
                >
                  <span className="w-6">{star}★</span>
                  <span className="relative h-1 flex-1 bg-champagne/15">
                    <span
                      className="absolute inset-y-0 left-0 bg-champagne"
                      style={{ width: `${reviews.length ? (n / reviews.length) * 100 : 0}%` }}
                    />
                  </span>
                  <span className="w-6 text-right">{n}</span>
                </button>
              </li>
            ))}
          </ul>
          {filter && (
            <button
              type="button"
              className="micro-xs mt-4 text-amber"
              onClick={() => setFilter(null)}
            >
              Show all reviews
            </button>
          )}
          <ReviewForm product={product} />
        </div>

        <ul className="flex flex-col divide-y divide-hairline">
          {shown.length === 0 && (
            <li className="py-6 text-sm text-champagne/80">
              {reviews.length
                ? "No reviews with this rating yet."
                : "No reviews yet — reviews open to customers once their saree is delivered."}
            </li>
          )}
          {shown.map((r) => (
            <li key={r.id} className="py-6">
              <div className="flex flex-wrap items-center gap-3">
                <StarRating value={r.rating} size={13} />
                <span className="text-sm text-champagne">{r.reviewer_name}</span>
                {r.is_verified_purchase && (
                  <span className="micro-xs inline-flex items-center gap-1 text-amber">
                    <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.5} /> Verified buyer
                  </span>
                )}
                <span className="micro-xs text-champagne/80">
                  {new Date(r.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <h3 className="mt-3 font-display text-xl text-champagne">{r.title}</h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-champagne/85">
                {r.comment}
              </p>
              {r.review_image && isSafeHttpsImageUrl(r.review_image) && (
                <img
                  src={r.review_image}
                  alt={`Drape photo from ${r.reviewer_name}`}
                  loading="lazy"
                  className="mt-4 h-40 w-32 border border-hairline object-cover"
                />
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ReviewForm({ product }: { product: Product }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const submit = useServerFn(submitReview);
  const uploadPhoto = useServerFn(uploadReviewImage);
  const { data: orderId } = useQuery({
    queryKey: ["reviewable", product.id, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.rpc("my_reviewable_order", { _product_id: product.id });
      return data ?? null;
    },
  });
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user) {
    return (
      <p className="mt-8 text-xs leading-relaxed text-champagne/80">
        Bought this saree?{" "}
        <Link to="/auth" className="text-champagne underline underline-offset-4">
          Sign in
        </Link>{" "}
        to review it once it's delivered.
      </p>
    );
  }
  if (!orderId) {
    return (
      <p className="mt-8 text-xs leading-relaxed text-champagne/80">
        Reviews open once this saree has been delivered to you.
      </p>
    );
  }

  return (
    <form
      method="post"
      className="mt-8 flex flex-col gap-3 border border-hairline p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          let image: string | null = null;
          if (file) {
            if (file.size <= 0 || file.size > MAX_IMAGE_UPLOAD_BYTES) {
              throw new Error("Images must be 5 MB or smaller.");
            }
            const bytes = await readFileBytes(file);
            const magic = inspectImageMagicBytes(bytes);
            if (!magic.ok) throw new Error(magic.error);

            const uploaded = await uploadPhoto({
              data: {
                product_id: product.id,
                order_id: orderId,
                data_base64: bytesToBase64(bytes),
              },
            });
            if (!uploaded.ok) throw new Error(uploaded.error);
            image = uploaded.url;
          }
          const res = await submit({
            data: {
              product_id: product.id,
              order_id: orderId,
              rating,
              title,
              comment,
              review_image: image,
            },
          });
          if (!res.ok) throw new Error(res.error);
          toast.success("Thank you — your review is live.");
          setTitle("");
          setComment("");
          setFile(null);
          await qc.invalidateQueries({ queryKey: ["reviews", product.id] });
          await qc.invalidateQueries({ queryKey: ["reviewable", product.id] });
          await qc.invalidateQueries({ queryKey: ["product", product.slug] });
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Couldn't post your review.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="micro-xs text-amber">Write a review</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Your rating">
        {[1, 2, 3, 4, 5].map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={rating === s}
            onClick={() => setRating(s)}
            className={"text-xl " + (s <= rating ? "text-champagne" : "text-champagne/25")}
          >
            ★
          </button>
        ))}
      </div>
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title"
        maxLength={120}
        required
        minLength={2}
        className="rounded-none border-hairline bg-transparent"
      />
      <Textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="How does it drape? How was the fabric?"
        maxLength={2000}
        required
        minLength={10}
        rows={4}
        className="rounded-none border-hairline bg-transparent"
      />
      <label className="micro-xs flex cursor-pointer items-center gap-2 text-champagne/70">
        <ImagePlus className="h-4 w-4" strokeWidth={1.25} />
        {file ? file.name : "Add a drape photo (optional)"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      <Button type="submit" variant="gold" disabled={busy}>
        {busy ? "Posting…" : "Post review"}
      </Button>
    </form>
  );
}
