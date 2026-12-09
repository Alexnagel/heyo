"use client";

import type { CSSProperties } from "react";

// Where the blurred blobs sit; one image fills the screen, more spread out to the corners.
const LAYOUTS: CSSProperties[][] = [
  [{ inset: "-20vmax", width: "auto", height: "auto", borderRadius: 0 }],
  [
    { top: "-30vmax", left: "-30vmax" },
    { bottom: "-35vmax", right: "-30vmax" },
  ],
  [
    { top: "-30vmax", left: "-30vmax" },
    { bottom: "-35vmax", right: "-30vmax" },
    { top: "25%", left: "35%", width: "60vmax", height: "60vmax" },
  ],
];

// Shown when nothing has artwork: soft system-colour blobs so the glass still has something to frost.
const FALLBACK = ["#0A84FF", "#BF5AF2", "#FF9F0A"];

/**
 * Fixed, heavily blurred artwork behind the page: the colour that Liquid Glass picks up.
 * `media` makes it a dark, dimmed media backdrop (35% dimming layer) for clear glass controls.
 */
export function Backdrop({ images, media }: { images: (string | undefined)[]; media?: boolean }) {
  const unique = [...new Set(images.filter((s): s is string => !!s))].slice(0, 3);
  const layout = LAYOUTS[Math.max(0, (unique.length || 3) - 1)];
  return (
    <div className={media ? "ambient ambient-media" : "ambient"} aria-hidden>
      {layout.map((pos, i) => (
        <div
          key={i}
          className="ambient-blob"
          style={{
            ...pos,
            ...(unique.length
              ? { backgroundImage: `url("${unique[i]}")` }
              : { background: FALLBACK[i], opacity: "calc(var(--ambient-opacity) * 0.6)" }),
          }}
        />
      ))}
    </div>
  );
}
