-- Enforce bucket-level privacy, size limits (5 MB), and MIME allowlists for image uploads.
-- Review photo uploads now pass exclusively through authenticated server validation (magic-byte checks).

update storage.buckets
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('saree-images', 'review-images');

drop policy if exists "Public read saree and review images" on storage.objects;
drop policy if exists "Verified buyers upload review images" on storage.objects;

-- Catalog saree-images remain readable via signed URLs for storefront rendering.
create policy "Public read catalog saree images" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'saree-images');

-- Review images remain private to their author; storefront serves time-limited signed URLs created server-side.
create policy "Authors read own review images" on storage.objects
  for select to authenticated
  using (bucket_id = 'review-images' and (storage.foldername(name))[1] = auth.uid()::text);
