# Fellow Products Storefront — Design Brief

**Reference:** [fellowproducts.com](https://fellowproducts.com/)  
**Reviewed:** December 10, 2026  
**Scope:** Homepage, global header and navigation, representative collection, product detail, cart drawer, mobile layouts. This is a visual and interaction reference only; it does not prescribe implementation.

## Design direction

Fellow presents precision coffee and bar tools as part of a considered home ritual. The site balances quiet product-led editorial design with dense, useful commerce navigation. Typography and controls stay restrained so lifestyle photography, sculptural product silhouettes, and color variants carry most of the character. The overall impression is premium, warm, contemporary, and practical rather than highly decorative.

## Global visual system

### Layout and spacing

- Use wide, nearly full-bleed content areas on desktop, with internal content aligned to a consistent left/right page inset. The desktop page has generous vertical gaps between major sections and tighter spacing within product information groups.
- Favor clear, modular bands: announcement bar, primary header, quick category navigation, then page content. Section edges are mostly unboxed; whitespace, image fields, and typography create separation.
- Collection and product pages place concise orientation content near the top, followed by more detailed shopping or editorial content. Long pages alternate product grids, media, and explanatory sections to keep the experience scannable.
- Cards generally avoid ornamental borders and heavy shadows. Product imagery sits in light neutral fields; text remains close to its image, price, and variant controls.
- Buttons and chips use generous horizontal padding and rounded pill silhouettes. Primary actions are dark filled pills with high-contrast light text; secondary actions are lighter or outlined.

### Typography

- Display and page headings use the custom **Fellow Solar** face. A desktop page H1 observed on the reference rendered at 48 px, medium weight (500), with approximately 1.1 line-height. Scale headings down on mobile while retaining the same character.
- Body and interface copy use a clean system sans-serif stack. Body text is compact and readable; navigation and utility labels are small, plain, and functional.
- Headline style is direct and editorial, often short, with sentence case and occasional intentional line breaks. Product copy stays concise near the buy area, while deeper product education can be longer.
- Prices and ratings are visually secondary to product names, but remain easy to locate. Reviews use a compact star/rating/count treatment.

### Color

- Foundation is white / warm white with near-black text. On the observed page, body text was a dark charcoal (`rgb(30, 30, 31)`); the page background was white.
- Black is used for announcement bars, primary buttons, and strong emphasis. Neutral greys appear in gallery backgrounds, separators, disabled/sold-out states, and secondary text.
- Product and campaign photography introduces restrained warm beige, wood, cream, muted green, and seasonal color. UI chrome remains quiet so those colors lead.
- Use color chips/swatches to expose product variants. Availability labels such as “Sold out” remain explicit rather than relying on a muted swatch alone.

### Image treatments

- Product images are clean, carefully lit studio stills, usually isolated or staged against soft neutral backdrops. Product form, material, finish, and color are made legible without busy overlays.
- Editorial imagery uses lived-in kitchens, drinks, ingredients, people, hands, and tabletop scenes. Homepage holiday creative uses a tightly cropped, tile-like photo mosaic; the campaign copy sits in its own white tile.
- Collection category cards use lifestyle or product-in-context photography, often square-ish crops. Product card images are larger and consistent in a regular grid.
- PDP galleries combine a large hero image with a strip/carousel of alternate angles and use a zoom affordance. Longer PDPs mix full-width imagery/video with explanatory copy and feature callouts.
- Preserve original image aspect ratios where practical; use intentional crop choices rather than arbitrary stretching. Image alt labels are descriptive on observed product cards.

## Homepage

### Structure

1. Rotating promotional announcement band.
2. Global header with brand mark, primary navigation, search, account, and cart.
3. Secondary “quick nav” row of popular categories.
4. Seasonal or campaign hero. During this review it was a six-panel holiday image mosaic paired with a text tile and two prominent actions (“Shop By Moments” and “Shop By Price”).
5. “Shop by category” horizontal carousel with image-led category cards.
6. Featured campaign/product hero (“Introducing the Mixology Set”).
7. Best Sellers product carousel with product imagery, names, prices, and navigation/pagination.
8. Bundle or kit promotional feature, subscription/coffee content, editorial/social content, about story, and a multi-column footer.

### Interaction and motion

- Announcement copy rotates between timely offers, shipping cutoffs, gifts, and Fellow Drops. Previous/next controls are available; short text remains centered and links are embedded in the message.
- Category and product rails have previous/next controls and slide indicators. On touch screens they become horizontal carousels.
- Calls to action use clear, pill-shaped buttons. Promotional modules may link both image and text to the same destination.
- Motion is understated: carousel movement and small state transitions support browsing; no prominent page-load animation was observed.

## Header and mega menu

### Desktop

- A thin dark announcement strip sits above a white navigation bar. The desktop header aligns the Fellow wordmark on the left, category links across the center, and search/account/cart icons on the right.
- Navigation is category-led and information-dense. Top-level categories span Espresso, Coffee Makers, Grinders, Kettles, Drinkware, Mixology Set, Accessories, bundles, coffee/tea, Fellow Drops, and Academy.
- The mega-menu content is organized into labeled category links, secondary “shop all”/comparison/education routes, promotional bundle links, and highlighted product cards. The Kettles menu, for example, combines subtype and compare links with a “Highlights” area of kettle product cards.
- Promotional announcement and quick-category navigation are separate layers from the main category menu, giving users several routes into high-priority categories.

### Mobile

- The primary row compresses to hamburger, search, centered wordmark, account, and cart. A horizontally scrollable quick-category strip remains visible below the header.
- The hamburger opens a full-height drawer. The first level is a simple vertical list with chevrons. Selecting a category opens a nested panel with a back control, close control, category destinations, promotional link(s), and highlighted product cards.
- Mobile category panels are vertically scrollable; links and product highlights appear in a single column or compact two-column image grid depending on the panel. The drawer avoids forcing desktop mega-menu columns into a narrow viewport.
- Announcement messages continue to rotate in a compact strip. At small widths, the hero mosaic stacks/crops into a tiled image field above its heading, explanatory copy, and vertically stacked actions.

## Collection pages

### Layout structure

- Breadcrumb, large H1, and a short descriptive sentence introduce the collection.
- A “Categories” carousel may appear before the product listing. On Kettles, six category/product cards appeared in a horizontal rail with image, title, and carousel controls.
- A filter/sort control and item count sit immediately above the product grid. Filtering opens a dedicated “Filters” dialog with sort select and filter groups (e.g., Color / Material checkboxes and counts).
- Product cards are arranged in a four-column grid at a 1440 px desktop viewport. Card imagery is large and square-like, followed by name, optional rating, price, variant swatches, and availability / sale badges. Mobile should reduce the grid to fewer columns and preserve swipe/scroll access to variant swatches.
- Sold-out and refurbished labels are concise overlays/badges. Sale pricing separates previous and current price. Color variants surface as swatches/links with a “+N” overflow indicator.

### Interactions

- Filter and sort opens a modal/drawer rather than expanding controls inline. Options are clearly grouped and counted.
- Collection category rail and product grid provide distinct browsing layers; category links lead directly to relevant sub-collections or product pages.
- Product-card color swatches link to the corresponding product variant. Ratings and stock labels are visible at the card level.

## Product detail pages

### Layout structure

- Desktop PDP begins with a two-column composition: media gallery on one side and a purchase/details column on the other. A compact selected-product summary can remain available as the buyer scrolls.
- The gallery emphasizes one large image with a thumbnail or slide rail, a zoom control, and labels such as New or Sold out where relevant.
- The purchase panel includes breadcrumb, product title, price, review score/count, concise benefit line, model/color selectors, quantity control, and the primary add-to-cart or availability action. Shipping, returns, and warranty reassurance appear close to the action.
- Below the buy area, content expands into bundle suggestions, accordions for highlights/experience/details/features/care, video or product-use demonstrations, “Take a closer look” feature storytelling, reviews, FAQs, and recently viewed items.
- Product education uses repeated image-plus-copy modules to explain functional details and material benefits. The buy panel is information-dense but grouped into short units.

### Interactions and states

- Image thumbnails/slide controls change the main gallery item; zoom opens a closer view.
- Model and color choices use radio-like controls and image/color swatches. Chosen option is explicit in the label and selected state.
- Quantity steppers use clear plus/minus controls. When the selected variant is unavailable, purchase quantity is disabled and the CTA changes to “Notify Me When Available.”
- Accordions reveal supporting copy without overwhelming the initial buy decision. Reviews link directly to the review section. Bundle cards have independent shop actions.
- Sticky purchase summary/action supports long product pages; on mobile, the primary action can remain anchored to the viewport bottom while the user scrolls.

## Cart experience

- Cart opens as a right-side drawer/dialog from the header rather than immediately replacing the page. It has a clear Cart heading and close control.
- Empty state is friendly and action-oriented: “Your cart is currently empty,” supporting copy, and a “Continue shopping” link.
- The empty state includes a “Why Not Add” recommendation carousel with product image, name, and price. Carousel controls allow browsing without leaving the drawer.
- The reference session showed only the empty-cart state. The sampled featured products were unavailable, so a populated cart, quantity editing, shipping progress, and checkout summary could not be observed directly.
- The underlying page remains in place when the drawer is open, which preserves browsing context and supports quick return to the product.

## Responsive behavior

- At 390 px mobile width, the header simplifies to icon controls plus centered wordmark; the quick navigation row remains horizontally scrollable.
- Desktop-wide page sections use large image fields and multi-column product grids. Mobile transforms these into stacked editorial blocks, swipeable carousels, compact card layouts, and drawer navigation.
- Mobile PDP product media appears first, with a horizontal thumbnail rail below; product title, price, ratings, and description follow. The purchase action is sticky at the bottom of the viewport in the inspected view.
- Campaign hero image tiles crop and reflow above copy. Buttons stack vertically and remain full/near-full width for touch use.
- Responsive layouts retain generous touch targets, clear section hierarchy, readable line lengths, and visible purchase controls. Horizontal rails expose partial next cards as an affordance that more content is available.

## Reference URLs inspected

- [Homepage](https://fellowproducts.com/)
- [Kettles collection](https://fellowproducts.com/collections/kettles)
- [Stagg EKG Electric Kettle PDP](https://fellowproducts.com/products/stagg-ekg-electric-pour-over-kettle)
- [Mixology Set PDP](https://fellowproducts.com/products/mixology-set)
- [Cart](https://fellowproducts.com/cart)

## Notes for future design work

- Treat this brief as a reference for hierarchy, tone, and interaction patterns, not a pixel-perfect copy specification.
- The homepage and announcement content are seasonal and will change; the review captured the live holiday campaign in December 2026.
- Product stock was unusually limited in the sampled pages, which constrained inspection to unavailable-variant behavior and empty cart state.
