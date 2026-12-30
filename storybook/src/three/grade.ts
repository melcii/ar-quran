// The storybook colour grade, applied to every world's light on top of its own
// look (sky, sun, fog), so each world keeps its character (golden evening,
// desert noon, dusk) but all of them sit in one soft, pastel palette:
// warm-cream sunlight instead of orange-yellow, muted blue skies, a fog that
// is a pale haze rather than a peach wash, and much more fill light from the
// sky so shadows read as gentle shade instead of black.
import * as THREE from 'three';

type Graded = {
  zen: string;
  mid: string;
  hor: string;
  sunColor: string;
  sunI: number;
  hemiSky: string;
  hemiGround: string;
  hemiI: number;
  fog: string;
  stars?: number;
  cloudTint?: string;
};

const c = new THREE.Color();
const mix = (a: string, b: string, k: number) => `#${c.set(a).lerp(new THREE.Color(b), k).getHexString()}`;

/** Soften a look toward the storybook palette. Night looks are graded more lightly. */
export function gradeLook<L extends Graded>(look: L): L {
  const k = (look.stars ?? 0) > 0.4 ? 0.45 : 1;
  const sunI = look.sunI * (1 - 0.2 * k);
  return {
    ...look,
    zen: mix(look.zen, '#8fb4dc', 0.25 * k),
    mid: mix(look.mid, '#c6dbea', 0.3 * k),
    hor: mix(look.hor, '#f4efe2', 0.4 * k),
    sunColor: mix(look.sunColor, '#fff5e6', 0.55 * k),
    sunI,
    hemiSky: mix(look.hemiSky, '#dbe7f1', 0.35 * k),
    // The bounce from the ground was dark olive: grass and the shaded side of
    // everything went murky. A soft sage keeps it green but light.
    hemiGround: mix(look.hemiGround, '#b5c49a', 0.55 * k),
    hemiI: Math.max(look.hemiI * (1 + 0.25 * k), sunI * 0.5 * k),
    fog: mix(look.fog, '#e7ece6', 0.4 * k),
    cloudTint: mix(look.cloudTint ?? '#fff1e6', '#fffaf2', 0.5 * k),
  };
}

/** How dark cast shadows get (1 = black). Kept light so shade never reads as a hole. */
export const SHADOW_STRENGTH = 0.55;

const hsl = { h: 0, s: 0, l: 0 };
/**
 * Nudge a painted ground or grass colour into the storybook palette: olive and
 * mustard greens lean toward fresh pastel green, everything loses a little of
 * its saturation and gains a little light. Sand, stone and earth keep their hue.
 */
export function pastel(col: THREE.Color) {
  col.getHSL(hsl);
  let h = hsl.h;
  // Yellow-olive (about 45-80 degrees) leans toward green; sand (below ~45) is left alone.
  if (h > 0.125 && h < 0.23) h += (0.23 - h) * 0.35 * Math.min(1, (h - 0.125) / 0.03);
  col.setHSL(h, hsl.s * 0.84, Math.min(0.92, hsl.l * 1.04 + 0.02));
  return col;
}
