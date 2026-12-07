import { notFound } from "next/navigation";
import { Gallery } from "./Gallery";

/**
 * Development-only gallery of the painted art. `scripts/render-art.mjs` captures each
 * [data-art] block from this page as a WebP in public/art/. Not served in production.
 */
export const metadata = { robots: { index: false, follow: false } };

export default function ArtPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Gallery />;
}
