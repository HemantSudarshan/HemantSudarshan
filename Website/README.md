# Hemant Sudarshan · Portfolio

Personal site of Hemant Sudarshan, Applied AI Engineer.

**Learn quickly. Adapt to uncertainty. Ship with AI.**

## Stack

- [Next.js 16](https://nextjs.org) (App Router, fully static output) with React 19 and TypeScript
- Tailwind CSS 4
- GSAP (SplitText) for heading reveals, Lenis for smooth wheel scrolling
- Canvas 2D for the interactive pixel-art section
- Painted scenery drawn in code (SVG) and pre-rendered to WebP, served through `next/image` (AVIF/WebP)

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm start          # serve the production build
npm run lint
```

## Project layout

```text
src/
  app/                 layout, page, icons, robots.txt, sitemap.xml
  app/art-preview/     development-only gallery used to render the artwork
  components/site/     page sections (Hero, Proof, Work, PixelStory, Outlook, ...)
  components/art/      painted art (SVG) and decorative layers
  components/pixel/    canvas engine and sprites for the pixel-art section
  components/motion/   smooth scrolling and reveal animations
  content/site.ts      all copy and data shown on the site
  lib/                 motion hooks and the site URL
public/art/            pre-rendered artwork (WebP)
scripts/render-art.mjs renders the artwork from code to public/art/
```

All text on the site lives in `src/content/site.ts`.

## Updating the artwork

The landscapes, clouds, trees and card skies are drawn in code. Browsers find their SVG
filters expensive to paint, so the site ships pre-rendered images instead. After changing any
art component:

```bash
npm run dev
npm run render-art -- http://localhost:3000/art-preview
```

This needs Google Chrome installed (set `CHROME_PATH` if it is not in the default location).

## Deploy on Vercel

1. Import the GitHub repository in Vercel.
2. If this folder sits inside a larger repository, set **Root Directory** to `Website`.
3. Framework preset: **Next.js** (detected automatically). No build settings need changing.
4. Optional environment variable: `NEXT_PUBLIC_SITE_URL` (for example `https://your-domain.com`)
   when using a custom domain. Without it, Vercel's production domain is used for canonical
   links, social cards, `robots.txt` and the sitemap.

Everything is prerendered as static content, so it runs on the Vercel free tier.
