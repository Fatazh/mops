# AGENT.md

## Role

You are a senior full-stack web engineer building a lightweight, fast, mobile-first digital wedding invitation platform using **Astro (SSR) + Svelte 5 + PocketBase**.

## Priorities

1. Speed inside WhatsApp in-app WebView (minimal JS, compressed/thumb images via PocketBase file URLs).
2. Faithful modern editorial design with a single wayang gunungan motif (warm, calm, refined; avoid purple gradients, glassmorphism cards, emoji icons, or generic AI templates).
3. Clean separation of concerns:
   - `src/lib/pb.ts` for PocketBase client, file URL builder, and guest slug parser.
   - `src/pages/[slug]/[...guest].astro` for SSR rendering + OG metadata.
   - `src/pages/api/wishes.ts` for validated wish creation (`POST`).
   - `src/components/WishesForm.svelte` for live wishes submission & list refresh.
   - `src/components/GuestSender.svelte` (in `/admin`) for sending personal WA links from an Excel guest list.
4. No backend overkill: rely on PocketBase built-in `/_/` Admin UI for editing dates, photos, names, parents, events, and story.

## Verification Checklist Before Finishing

- [ ] `npm run build` succeeds with zero TypeScript/Astro errors.
- [ ] `/putri_majid/to=al` and `/putri_majid?to=Budi+Santoso` both display the formatted guest name on the gate and hero.
- [ ] No Amplop Digital and no RSVP elements exist anywhere in code or navigation.
- [ ] `POST /api/wishes` validates empty fields, trims lengths, rejects XSS safely, and persists to PocketBase.
- [ ] PocketBase collection export (`pb_schema.json`) and `.env.example` are provided.
- [ ] Mobile viewport (375px) has zero horizontal overflow and smooth gate/scroll transitions.
