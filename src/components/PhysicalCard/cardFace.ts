// The drawn face of a card for a bank that has no picture (cardPhotos.ts), made to sit well next to the pictures:
// the brand's colours as a lit gradient, one printed motif (fine sweeping lines, guilloche rings, angled planes or a
// fine mesh), and a soft light from the top left. The chip, the contactless sign, the big faded brand mark and the
// logo are laid over it by PhysicalCard. Pure: one SVG string per bank, built once (no React, no assets), so a
// preview can draw exactly what the app draws. Only elements react-native-svg's SvgXml supports (no filters or patterns).

export const FACE_W = 358;
export const FACE_H = 226;

export type Motif = 'lines' | 'rings' | 'planes' | 'mesh';

// The older `pattern` names in bankCards.ts grouped into the four printed motifs.
export function motifOf(pattern: string): Motif {
  if (pattern === 'ring' || pattern === 'dots') return 'rings';
  if (pattern === 'diagonal' || pattern === 'chevrons' || pattern === 'stripes') return 'planes';
  if (pattern === 'grid' || pattern === 'hex' || pattern === 'squares') return 'mesh';
  return 'lines'; // waves, arcs, contour
}

// A small stable number per bank, so two banks with the same motif do not look the same.
function seedOf(slug: string): number {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) h = Math.imul(h ^ slug.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

function hex(c: string): [number, number, number] {
  const v = c.replace('#', '');
  return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16)) as [number, number, number];
}

function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return `#${m(r1, r2)}${m(g1, g2)}${m(b1, b2)}`;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function linesMotif(ink: string, s: number): string {
  // fine lines sweeping from the left edge up across the card, like a printed guilloche band
  const out: string[] = [];
  const lift = 40 + s * 50;
  for (let i = 0; i < 16; i++) {
    const y = 120 + i * 7;
    const op = r1(0.05 + 0.25 * Math.sin((i / 15) * Math.PI)) / 1;
    out.push(
      `<path d="M-10 ${y} C ${r1(90 + s * 40)} ${r1(y - lift - i * 2)}, ${r1(220 - s * 30)} ${r1(y + 30 - i * 3)}, 370 ${r1(y - 90 - i * 4)}" stroke="${ink}" stroke-width="0.8" fill="none" stroke-opacity="${op}"/>`,
    );
  }
  out.push(`<path d="M-10 226 C 90 170, 200 210, 370 120 L 370 226 Z" fill="${ink}" fill-opacity="0.06"/>`);
  return out.join('');
}

function ringsMotif(ink: string, s: number): string {
  // concentric rings off the right edge, the security print of a premium card
  const cx = r1(285 + s * 40);
  const cy = r1(120 + s * 50);
  const out: string[] = [];
  for (let i = 0; i < 20; i++) {
    const r = 18 + i * 9;
    out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${ink}" stroke-width="${i % 4 === 0 ? 1.2 : 0.6}" fill="none" stroke-opacity="${r1(0.22 - i * 0.008)}"/>`);
  }
  out.push(`<circle cx="${cx}" cy="${cy}" r="62" fill="${ink}" fill-opacity="0.07"/>`);
  return out.join('');
}

function planesMotif(ink: string, shade: string, s: number): string {
  // big angled planes of light and shade, like folded paper
  const x = r1(150 + s * 60);
  return [
    `<path d="M${x} -10 L${r1(x + 120)} -10 L${r1(x - 20)} 236 L${r1(x - 140)} 236 Z" fill="${ink}" fill-opacity="0.10"/>`,
    `<path d="M${r1(x + 120)} -10 L370 -10 L370 236 L${r1(x - 20)} 236 Z" fill="${shade}" fill-opacity="0.16"/>`,
    `<path d="M${r1(x + 60)} -10 L${r1(x + 90)} -10 L${r1(x - 50)} 236 L${r1(x - 80)} 236 Z" fill="${ink}" fill-opacity="0.12"/>`,
    `<path d="M${r1(x + 160)} -10 L${r1(x + 168)} -10 L${r1(x + 28)} 236 L${r1(x + 20)} 236 Z" fill="${ink}" fill-opacity="0.18"/>`,
  ].join('');
}

function meshMotif(ink: string, s: number): string {
  // a fine isometric mesh fading in from the right, under one large rounded tile
  const out: string[] = [];
  for (let i = -8; i < 26; i++) {
    const x = i * 16;
    out.push(`<path d="M${x} 236 L${x + 136} -10" stroke="${ink}" stroke-width="0.5" stroke-opacity="${r1(Math.max(0, (i - 6) / 20) * 0.22)}"/>`);
    out.push(`<path d="M${x} -10 L${x + 136} 236" stroke="${ink}" stroke-width="0.5" stroke-opacity="${r1(Math.max(0, (i - 6) / 20) * 0.22)}"/>`);
  }
  const a = r1(18 + s * 20);
  out.push(`<rect x="230" y="40" width="150" height="150" rx="28" transform="rotate(${a} 305 115)" fill="${ink}" fill-opacity="0.08"/>`);
  return out.join('');
}

export function cardFaceSvg(slug: string, bg: string, bgEnd: string, fg: string, pattern: string): string {
  const s = seedOf(slug);
  const light = fg === '#0A0A0A'; // a light card: the motif is printed darker, not lighter
  const ink = light ? '#000000' : '#FFFFFF';
  const shade = light ? '#FFFFFF' : '#000000';
  const mid = mix(bg, bgEnd, 0.5);
  const motif = motifOf(pattern);
  const art =
    motif === 'rings' ? ringsMotif(ink, s) : motif === 'planes' ? planesMotif(ink, shade, s) : motif === 'mesh' ? meshMotif(ink, s) : linesMotif(ink, s);
  const id = slug.replace(/[^a-z0-9]/gi, '');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${FACE_W} ${FACE_H}" preserveAspectRatio="none">` +
    `<defs>` +
    `<linearGradient id="b${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="0.55" stop-color="${mid}"/><stop offset="1" stop-color="${bgEnd}"/></linearGradient>` +
    `<radialGradient id="h${id}" cx="0.12" cy="0" r="0.9"><stop offset="0" stop-color="#FFFFFF" stop-opacity="${light ? 0.35 : 0.22}"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="s${id}" cx="1" cy="1" r="0.8"><stop offset="0" stop-color="#000000" stop-opacity="${light ? 0.12 : 0.3}"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect width="${FACE_W}" height="${FACE_H}" fill="url(#b${id})"/>` +
    art +
    `<rect width="${FACE_W}" height="${FACE_H}" fill="url(#s${id})"/>` +
    `<rect width="${FACE_W}" height="${FACE_H}" fill="url(#h${id})"/>` +
    `</svg>`
  );
}
