# Shopify Theme Development Plan

## Scope and current state

This repository is an existing Shopify Online Store 2.0 theme (Horizon 4.5.0), not a blank starter. It already provides a Liquid layout, JSON templates, modular sections and blocks, reusable snippets, schema-driven merchant settings, shared CSS tokens, and vanilla JavaScript feature modules. This plan extends those contracts instead of replacing them.

`DESIGN_BRIEF.md` was not found in the workspace during this planning pass. Brand direction, catalog structure, required page journeys, and custom content fields therefore remain unconfirmed. The first implementation is limited to the foundation already supported by the source: retain the architecture and add the missing section contract documentation to the standard page section. Feature work should be scoped after the design brief is added or its requirements are supplied.

## Principles

- Keep Liquid responsible for initial, semantic storefront output; use JavaScript only for interactions that native HTML and CSS cannot provide.
- Compose JSON templates from stable section IDs and merchant-managed sections; preserve saved configuration when changing schemas.
- Extend the existing block/snippet contracts, settings, CSS owners, tokens, and component framework before introducing new abstractions.
- Treat metafield definitions and metaobject definitions as Shopify data-model work. The theme consumes documented fields and references; it does not create those definitions by itself.
- Keep shop-authored copy and media in merchant settings or Shopify resources. Put interface labels in locale files.
- Implement in reviewable phases. Do not build the complete storefront in one pass.

## Phases

### Phase 0 — Confirm requirements and content model

**Status: blocked on the missing design brief; no storefront assumptions added.**

- Review the brief for brand, audience, catalog, navigation, page types, conversion goals, and required responsive behavior.
- Map each required content field to a native Shopify resource, metafield, or metaobject, with namespace, key, type, ownership, and fallback behavior recorded before Liquid consumes it.
- Identify the minimum page templates and reusable sections the first release needs.

**Exit criteria:** an agreed page and content model, including explicit metafield/metaobject contracts and which fields are optional.

### Phase 1 — Foundation and architecture guardrails

**Status: foundation retained; section contract documented.**

- Preserve `layout/theme.liquid` as the document shell and its current Shopify content insertion points.
- Preserve JSON template composition and stable section IDs in `templates/`.
- Keep page regions in `sections/`, nestable components in `blocks/`, and reusable rendering in `snippets/`.
- Keep schema definitions with their owning Liquid section/block in this runnable package; keep global setting definitions in `config/settings_schema.json` and UI translations in `locales/`.
- Keep component styles with their Liquid owners and use existing global assets and theme tokens for shared foundations.
- Add concise section contract comments and `{% doc %}` contracts where new owners or reusable fragments are introduced.

**Exit criteria:** all new work follows the repository's existing architecture and Shopify editor contracts.

### Phase 2 — Shared storefront shell and design tokens

- Apply confirmed brand choices through existing global settings and the palette/typography token system.
- Adjust header, footer, navigation, and global spacing only where the brief calls for it.
- Verify layout direction, focus states, reduced motion, and merchant-selected colors.

**Exit criteria:** global chrome reflects the brief and remains configurable without invalid setting combinations.

### Phase 3 — Content primitives and reusable sections

- Implement only confirmed reusable content patterns, composing existing theme blocks where they already own the behavior.
- Add focused section/block settings, resource pickers, useful defaults, and translated schema labels.
- Consume the Phase 0 metafield/metaobject contracts with blank-safe Liquid and semantic fallbacks.
- Keep component CSS in its style owner and add JavaScript only for required interaction.

**Exit criteria:** each agreed content pattern works with missing optional data and merchant-edited content.

### Phase 4 — Page templates and journeys

- Compose the required home, collection, product, page, and editorial templates from the approved reusable regions.
- Preserve existing template IDs and saved section configuration wherever possible.
- Keep purchase forms and Shopify product/variant behavior intact when product templates are changed.

**Exit criteria:** every in-scope journey has a complete template composition and coherent empty/error states.

### Phase 5 — Accessibility, performance, and interaction pass

- Review semantic landmarks, heading order, control names, keyboard behavior, focus restoration, and live announcements.
- Check image dimensions, responsive sizes, loading priority, CSS ownership, and feature-module loading paths.
- Exercise section editor re-renders and any asynchronous requests for stale responses and cleanup.

**Exit criteria:** the implemented journeys remain usable across keyboard, touch, zoom, reduced-motion, and slower-loading conditions.

### Phase 6 — Verification and preview

- Run the package-compatible Theme Check and resolve valid findings.
- Validate Liquid/schema/locale consistency and any generated schema source if one is introduced.
- Preview affected templates at desktop and narrow widths, including empty and populated merchant settings and a non-default locale where relevant.
- Record checks that cannot run because store access, representative data, or tooling is unavailable.

**Exit criteria:** checks and previews are reported with concrete results and known gaps.

## First implementation delivered

- Retained the existing OS 2.0 theme architecture rather than scaffolding a parallel system.
- Added the missing contract comment to `sections/main-page.liquid`.
- Added this phased plan. The next feature implementation depends on the design brief and its content requirements.
