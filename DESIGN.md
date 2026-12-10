# Glazora design system

## Brand overview
Glazora curates crockery, practical kitchen tools, table pieces, and distinctive small finds for people in Pakistan who enjoy making everyday meals and gatherings feel considered. The experience should feel welcoming, tactile, useful, and easy to shop with cash on delivery.

## Design thesis
A calm modern table setting, composed like an editorial still life, makes useful objects feel worth keeping close.

## Colors
- Paper white — `#F7F6F1` — `settings.color_palette.background` — primary page surface.
- Deep ink — `#1E2421` — `settings.color_palette.foreground` — text and primary actions.
- Olive slate — `#515A52` — `settings.color_palette.color1` — secondary text and quiet accents.
- Fired clay — `#D8D5CA` — `settings.color_palette.color2` — separators and soft borders.

## Typography
- Headings: the merchant-selected theme heading face (currently Inter, weight 700), with a close sans-serif fallback; large, tight, sentence case.
- Body: the merchant-selected theme body face (currently Inter, weight 400), with a sans-serif fallback; 14–16px, relaxed line height.
- Display scale: 56px H1 and 48px H2 at desktop, responsive down to 38px and 32px on mobile.
- Keep labels concise and avoid all-caps body copy.

## Spacing and composition
- Use a full-width, image-led editorial hero and a constrained page-width category rail below it.
- Set hero gutters with responsive `clamp()` spacing; keep a steady 24–32px section rhythm.
- Cards are square-cornered or softly rounded in keeping with active theme settings; avoid unnecessary shadows.
- Let product photography carry texture. Until merchant photography is selected, keep original ceramic line art as the honest brand fallback.

## Components
- Header: sticky, white/paper surface, Glazora wordmark from the store name, grouped links for dining, kitchen, and exploration.
- Announcement: one quiet, centered line about table finds and COD availability in Pakistan.
- Hero: headline and two actions on the left, a responsive pair of image-picker panels on the right; image controls stay editable.
- Category links: four curated collection cards using Shopify collection images and titles.
- Product cards: use actual active Glazora products, their real prices, inventory and images; do not feature unrelated catalog items.
- Buttons: theme primary and secondary button classes, using the configured palette and border-radius settings.
- Footer: short newsletter invitation, actual store navigation and policies, and only merchant-provided social URLs.

## Dos and Don'ts
- Do make collection links, hero copy, calls to action, and imagery merchant-editable.
- Do keep cash-on-delivery instructions clear at checkout.
- Do use real product photos, titles, prices, and stock once supplied.
- Don't show the previous apparel, jewelry, or fitness catalog as Glazora merchandise.
- Don't invent product claims, delivery timelines, discounts, or customer reviews.
- Don't reuse Fellow's branding, copy, or photography.

## Motion philosophy
Keep the first visit calm and immediate. Use the theme's existing reduced-motion-aware transitions only for clear interactive feedback; no autoplay or decorative movement.
