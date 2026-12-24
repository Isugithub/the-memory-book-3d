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

The book needs a public deployment and a Supabase project before friends can use online autosave. Writing is saved after a short pause. Friends can submit anonymously, and saved ideas appear in order on the shared book pages. Writers can edit their own entries; everyone can read them. The owner account can also view all entries in the **My friends’ ideas** panel.

1. Create a Supabase project. In **Authentication → Sign In / Providers**, enable **Anonymous Sign-Ins**. Disable public email sign-ups, then create the owner's email/password account from the Supabase dashboard for the **My friends’ ideas** panel. Submitted writing is intentionally visible to everyone who opens the shared book.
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

   alter table public.friend_ideas
     drop constraint if exists friend_ideas_message_check;
   alter table public.friend_ideas
     add constraint friend_ideas_message_check
     check (char_length(btrim(message)) <= 2000);

   alter table public.friend_ideas enable row level security;

   grant select on public.friend_ideas to authenticated;

   drop policy if exists "Owners can read submitted ideas" on public.friend_ideas;
   create policy "Owners can read submitted ideas"
   on public.friend_ideas
   for select
   to authenticated
   using ((auth.jwt() ->> 'is_anonymous')::boolean = false);

   -- Convert existing per-writer page numbers into one shared sequence.
   alter table public.friend_ideas
     drop constraint if exists friend_ideas_author_id_page_number_key;

   do $$
   begin
     if exists (
       select 1 from public.friend_ideas
       group by page_number
       having count(*) > 1
     ) then
       with numbered as (
         select id, row_number() over (order by created_at, id) + 6 as new_page
         from public.friend_ideas
       )
       update public.friend_ideas as ideas
       set page_number = numbered.new_page
       from numbered
       where ideas.id = numbered.id;
     end if;
   end;
   $$;

   create unique index if not exists friend_ideas_author_page_number_key
     on public.friend_ideas(author_id, page_number);
   create unique index if not exists friend_ideas_page_number_key
     on public.friend_ideas(page_number);

   drop function if exists public.get_public_ideas();
   create function public.get_public_ideas()
   returns table(page_number integer, message text, updated_at timestamptz, is_mine boolean)
   language sql
   stable
   security definer
   set search_path = ''
   as $$
     select ideas.page_number, ideas.message, ideas.updated_at,
            ideas.author_id = auth.uid()
     from public.friend_ideas as ideas
     order by ideas.page_number;
   $$;

   revoke all on function public.get_public_ideas() from public;
   grant execute on function public.get_public_ideas() to anon, authenticated;

   drop function if exists public.save_guest_idea(integer, text);
   create function public.save_guest_idea(p_page_number integer, p_message text)
   returns integer
   language plpgsql
   security definer
   set search_path = ''
   as $$
   declare
     current_user_id uuid := auth.uid();
     clean_message text := btrim(p_message);
     assigned_page integer;
   begin
     if current_user_id is null
        or (p_page_number is not null and p_page_number < 7)
        or p_message is null
        or char_length(clean_message) > 2000 then
       raise exception 'Invalid idea submission';
     end if;

     if p_page_number is null then
       if clean_message = '' then
         return null;
       end if;

       perform pg_catalog.pg_advisory_xact_lock(1729304299);
       select coalesce(max(page_number), 6) + 1
       into assigned_page
       from public.friend_ideas;

       insert into public.friend_ideas (author_id, page_number, message)
       values (current_user_id, assigned_page, clean_message);
       return assigned_page;
     end if;

     update public.friend_ideas
     set message = clean_message, updated_at = now()
     where author_id = current_user_id and page_number = p_page_number;

     if not found then
       raise exception 'You can only edit your own idea pages';
     end if;

     return p_page_number;
   end;
   $$;

   revoke all on function public.save_guest_idea(integer, text) from public, anon, authenticated;
   grant execute on function public.save_guest_idea(integer, text) to authenticated;

   drop function if exists public.delete_friend_idea(integer);
   create function public.delete_friend_idea(p_page_number integer)
   returns void
   language plpgsql
   security definer
   set search_path = ''
   as $$
   declare
     owner_id uuid;
   begin
     owner_id := auth.uid();
     if owner_id is null
        or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true) then
       raise exception 'Only the owner can remove ideas';
     end if;

     delete from public.friend_ideas
     where page_number = p_page_number;

     update public.friend_ideas
     set page_number = page_number + 1000000
     where page_number >= 7;

     with renumbered as (
       select id,
              row_number() over (order by page_number, id) + 6 as new_page
       from public.friend_ideas
     )
     update public.friend_ideas as ideas
     set page_number = renumbered.new_page
     from renumbered
     where ideas.id = renumbered.id;
   end;
   $$;

   revoke all on function public.delete_friend_idea(integer) from public, anon, authenticated;
   grant execute on function public.delete_friend_idea(integer) to authenticated;

   notify pgrst, 'reload schema';
   ```

3. Set `VITE_SUPABASE_URL` to the Supabase project URL and `VITE_SUPABASE_ANON_KEY` to the publishable or legacy anon key from **Project Settings → API**. Set these in `.env.local` for local development and in Netlify's build environment for deploys. Use only a browser-safe key in the frontend, never a secret or service-role key.
   If Netlify's smart secret detection flags these public Supabase values, add `SECRETS_SCAN_SMART_DETECTION_OMIT_VALUES` in **Project configuration → Environment variables** with the exact false-positive value(s), separated by commas. Do not disable secret scanning.
4. Deploy the site to Netlify. Connect the project repository and use the build settings in `netlify.toml`, or run `npm run build` and deploy `dist` after setting the environment variables.
5. Run the SQL above once to migrate existing submissions into sequential pages and enable the shared-page behavior. Then send friends the deployed URL. Saved ideas fill pages 7, 8, and onward; each friend can use multiple pages, and only their own pages are editable. The owner can sign in and view all submissions in **My friends’ ideas**.
