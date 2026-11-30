---
name: awesome-design-md
description: Reference library of DESIGN.md design-system write-ups for 70+ well-known sites (Apple, Linear, Stripe, Vercel, Notion, Tesla, Ferrari, Nike, Figma, x.ai and more): colors, type, spacing, components and tone. Use when the user wants a page to look or feel like a named brand, asks for design inspiration or a design direction, or wants a DESIGN.md for their own project.
---

# Awesome DESIGN.md

A local copy of [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT, see `LICENSE`). Each folder in `designs/` holds one `DESIGN.md`: an *inspired interpretation* of a site's design language, with YAML tokens at the top (colors, type, radii, spacing) and prose on layout, components and voice.

Available: 1win, airbnb, airtable, aljazeera, apple, binance, bmw, bmw-m, bugatti, cal, claude, clay, clickhouse, cohere, coinbase, composio, cursor, dell-1996, dji, elevenlabs, expo, ferrari, figma, framer, hashicorp, hp, ibm, intercom, jobright, kraken, lamborghini, linear.app, lovable, mastercard, mercury, meta, minimax, mintlify, miro, mistral.ai, mongodb, mydealz, nerdwallet, nike, nintendo-2001, notion, nvidia, ollama, opencode.ai, oracle, oura, pinterest, playstation, posthog, raycast, renault, replicate, resend, revolut, runwayml, sanity, sap, sentry, shopify, slack, spacex, spotify, starbucks, stripe, supabase, superhuman, tesla, theverge, together.ai, uber, vercel, vodafone, voltagent, warp, webflow, wired, wise, x.ai, zapier.

## How to use

1. Pick the one to three references closest to what the user wants (ask if it is unclear). Read only those files: `designs/<name>/DESIGN.md`. They are long; do not load the whole folder.
2. Borrow principles (palette structure, type scale, spacing rhythm, component shapes, motion, tone), not identity. Never copy a brand's logo, name, trademarked wordmark, product imagery or exact marketing copy, and never present a page as that company's.
3. Map the tokens onto the project's own system (Tailwind `@theme` tokens, CSS variables), respecting the project's existing constraints such as self-hosted fonts and its Content Security Policy.
4. To give the project its own DESIGN.md, write a new one in the same structure describing the project's design, not a copy of a reference.
