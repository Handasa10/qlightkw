-- Customers could not create their own wishlist: the table had SELECT and UPDATE policies only,
-- so useWishlist's insert (when the sign-up trigger had not made one yet) failed with 403.
-- Applied by hand on the hosted project on 2026-12-16.
CREATE POLICY "Users can create own wishlist" ON public.wishlists
  FOR INSERT WITH CHECK (auth.uid() = user_id);
