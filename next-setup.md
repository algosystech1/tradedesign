# Vercel and Next.js

The Next.js App Router serves the TypeScript application shell, the server-rendered journal at `/blog`, static article pages at `/blog/<slug>`, sitemap and robots policy. The homepage loads the same interactive browser modules as the Sites deployment. Journal pages use Tailwind CSS and the local shadcn-style button component. Both publication paths read the educational content from `dist/learn.js`.

Use Node 22 LTS. From this directory run `npm install`, `npm test`, then `npm run build`. Use `npm run start:next` for the production Next.js server and `npm run dev` for development. The existing `npm start` command serves the independent Sites preview.

In Vercel, import the source repository, select this project directory, choose the Next.js preset, and use `npm run build`. Set `SITE_URL` to the canonical HTTPS origin. Add the production origin to Supabase's allowed redirects and configure the backend functions and private keys following the account and booking setup guides. Vercel deployment is a separate destination from the private Sites publication.

The asset preparation script copies the shared browser modules, styles and illustrations from `dist` to Next's `public` directory. Its optional public environment variables are `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_QUOTE_FEED_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_BUSINESS_HOURS` and `NEXT_PUBLIC_COACH_PHOTO`. The quote feed must expose a browser-safe endpoint. Place payment credentials, email keys and service-role credentials only in backend secrets.

The Next.js production build and the Vercel deployment were not verified in this workspace. Run the build and check the homepage, a direct article URL, `/robots.txt`, `/sitemap.xml` and sign-in redirects in the target environment.
