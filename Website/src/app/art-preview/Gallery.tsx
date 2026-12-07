"use client";

import type { CSSProperties } from "react";
import { PaintedCloud } from "@/components/art/Clouds";
import { Landscape } from "@/components/art/Landscape";
import { Sunset } from "@/components/art/Sunset";
import { Valley } from "@/components/art/Valley";
import { PineArt } from "@/components/site/Proof";
import { PaintedSky, THEMES } from "@/components/site/Work";

const box = (w: number, h: number): CSSProperties => ({ position: "relative", width: w, height: h, overflow: "hidden" });

export function Gallery() {
  return (
    <main style={{ display: "grid", gap: 40, padding: 40, background: "#fff" }}>
      <div data-art="hero-landscape" data-w="2560" data-h="1024" style={box(2560, 1024)}>
        <Landscape idPrefix="art-land" className="absolute inset-0 size-full" />
      </div>
      <div data-art="cloud-billow" data-w="1280" data-h="600" data-alpha="1" style={box(1280, 600)}>
        <PaintedCloud variant="billow" idPrefix="art-cloud-b" className="block size-full" />
      </div>
      <div data-art="cloud-drift" data-w="1200" data-h="560" data-alpha="1" style={box(1200, 560)}>
        <PaintedCloud variant="drift" idPrefix="art-cloud-d" className="block size-full" />
      </div>
      <div data-art="proof-pines" data-w="1080" data-h="1440" data-alpha="1" data-svg-only="1" style={box(1080, 1440)}>
        <PineArt />
      </div>
      {THEMES.map((theme, i) => (
        <div
          key={i}
          data-art={`work-sky-${i}`}
          data-w="1200"
          data-h="640"
          style={{ ...box(1200, 640), isolation: "isolate", background: theme.sky }}
        >
          <PaintedSky index={i} theme={theme} />
        </div>
      ))}
      <div data-art="outlook-sunset" data-w="1200" data-h="1600" style={box(1200, 1600)}>
        <Sunset className="absolute inset-0 size-full" />
      </div>
      <div data-art="contact-valley" data-w="2560" data-h="1600" style={box(2560, 1600)}>
        <Valley idPrefix="art-valley" className="absolute inset-0 size-full" />
      </div>
    </main>
  );
}
