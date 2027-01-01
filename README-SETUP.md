# Wikasitha Pre School — Website + Admin + Supabase (one connected system)

Files (keep them together in one folder):
- index.html           public website
- admin.html           admin dashboard (the CMS)
- supabase-config.js   your Supabase URL + anon key (ONE place, used by both)
- live-content.js      loads published content into the website
- supabase-setup.sql   creates tables, security policies, storage bucket
- images/              put your logo + teacher + Trust images here:
                       FACE_BOOK_PROFILE_WIKASITHA-2.png, fars_logo.jpg,
                       IMG-20251117-WA0008.jpg … WA0012.jpg

## One-time setup (about 10 minutes)
1. supabase.com > New project (free plan is fine).
2. SQL Editor > New query > paste supabase-setup.sql > Run.
3. Authentication > Users > Add user (your email + a strong password, tick "Auto confirm").
   Authentication > Sign In / Providers > turn OFF "Allow new users to sign up".
4. SQL Editor > run:
   insert into public.admins (user_id) select id from auth.users where email = 'YOUR-EMAIL' on conflict do nothing;
5. Project Settings > API: copy "Project URL" and the "anon public" key into supabase-config.js.
   (Never use or paste the service_role key.)
6. Host the whole folder on any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages).
   Open /admin.html, sign in, upload a photo, then open /index.html in another browser.
