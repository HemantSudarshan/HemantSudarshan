import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { Contact } from "@/components/site/Contact";
import { Experience } from "@/components/site/Experience";
import { Footer } from "@/components/site/Footer";
import { Hero } from "@/components/site/Hero";
import { Honors } from "@/components/site/Honors";
import { Nav } from "@/components/site/Nav";
import { OpenSource } from "@/components/site/OpenSource";
import { Outlook } from "@/components/site/Outlook";
import { PixelStory } from "@/components/site/PixelStory";
import { Proof } from "@/components/site/Proof";
import { Stack } from "@/components/site/Stack";
import { Work } from "@/components/site/Work";

export default function Home() {
  return (
    <>
      {/* Lives in the page, not the layout: the layout hydrates first, and SmoothScroll's
          effect writes data-offscreen onto these sections, which must already be hydrated. */}
      <SmoothScroll />
      <Nav />
      <main>
        <Hero />
        <Proof />
        <Work />
        <PixelStory />
        <Outlook />
        <Experience />
        <OpenSource />
        <Honors />
        <Stack />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
