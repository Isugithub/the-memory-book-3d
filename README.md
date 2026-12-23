# The Memory Book — realistic page-turn starter

This version uses `react-pageflip` / StPageFlip for interactive page-curl physics, corner dragging, touch swipes, shadows, and a hardcover-style cover.

## Run
```bash
npm install
npm run dev
```

## Controls
- Drag a page corner to turn it.
- Swipe left/right on touch screens.
- Use the arrow controls below the book.
- Click “Open the book” on the front cover.

## Note
The page-turn effect is provided by StPageFlip, not a CSS-only animation. Replace placeholder imagery and copy with your own content. Use original wizard-inspired assets rather than copyrighted film stills, logos, or character artwork.

## Share the book and collect ideas

The book needs a public deployment and a Supabase project before friends can use online autosave. Writing is saved after a short pause. Friends can submit anonymously; only the owner account can view the saved ideas in the **My friends’ ideas** panel.

1. Create a Supabase project. In **Authentication → Sign In / Providers**, enable **Anonymous Sign-Ins**. Disable public email sign-ups, then create the owner's email/password account from the Supabase dashboard. This keeps idea-reading access limited to the account you create.
2. Run this SQL in the Supabase SQL Editor:

   ```sql
   create table if not exists public.friend_ideas (
     id uuid primary key default gen_random_uuid(),
     author_id uuid not null references auth.users(id) on delete cascade,
     page_number integer not null check (page_number >= 7),
     message text not null check (char_length(btrim(message)) between 1 and 2000),
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     unique (author_id, page_number)
   );

   alter table public.friend_ideas enable row level security;

   grant select on public.friend_ideas to authenticated;

   drop policy if exists "Owners can read submitted ideas" on public.friend_ideas;
   create policy "Owners can read submitted ideas"
   on public.friend_ideas
   for select
   to authenticated
   using ((auth.jwt() ->> 'is_anonymous')::boolean = false);

   create or replace function public.save_guest_idea(p_page_number integer, p_message text)
   returns void
   language plpgsql
   security definer
   set search_path = ''
   as $$
   declare
     current_user_id uuid := auth.uid();
     clean_message text := btrim(p_message);
   begin
     if current_user_id is null or p_page_number < 7 or char_length(clean_message) > 2000 then
       raise exception 'Invalid idea submission';
     end if;

     if clean_message = '' then
       delete from public.friend_ideas
       where author_id = current_user_id and page_number = p_page_number;
       return;
     end if;

     insert into public.friend_ideas (author_id, page_number, message)
     values (current_user_id, p_page_number, clean_message)
     on conflict (author_id, page_number)
     do update set message = excluded.message, updated_at = now();
   end;
   $$;

   revoke all on function public.save_guest_idea(integer, text) from public, anon, authenticated;
   grant execute on function public.save_guest_idea(integer, text) to authenticated;
   ```

3. Set `VITE_SUPABASE_URL` to the Supabase project URL and `VITE_SUPABASE_ANON_KEY` to the publishable or legacy anon key from **Project Settings → API**. Set these in `.env.local` for local development and in Netlify's build environment for deploys. Use only a browser-safe key in the frontend, never a secret or service-role key.
   If Netlify's smart secret detection flags these public Supabase values, add `SECRETS_SCAN_SMART_DETECTION_OMIT_VALUES` in **Project configuration → Environment variables** with the exact false-positive value(s), separated by commas. Do not disable secret scanning.
4. Deploy the site to Netlify. Connect the project repository and use the build settings in `netlify.toml`, or run `npm run build` and deploy `dist` after setting the environment variables.
5. Send friends the deployed URL. They can write on as many pages as they like; text saves automatically. Open **My friends’ ideas** and sign in with the owner account to view submissions. Each visitor's pages update their own saved entry as they edit it.
