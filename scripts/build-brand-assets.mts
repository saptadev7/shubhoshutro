import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const publicDir = path.join(root, "public");
const brandDir = path.join(publicDir, "brand");
const iconDir = path.join(publicDir, "icons");
mkdirSync(brandDir, { recursive: true });
mkdirSync(iconDir, { recursive: true });

// ---------------------------------------------------------------------------
// Wordmark: use the cleaned transparent working copy derived from the supplied
// final SVG. We only keep <path> geometry, strip metadata, set an ink colour and
// tighten the viewBox around the actual ink bounds (with breathing room).
// ---------------------------------------------------------------------------
const sourceCandidates = [
  process.env.WORDMARK_SOURCE,
  path.join(process.env.TEMP ?? "", "opencode", "wordmark-transparent-test.svg"),
  path.join(root, "public", "brand", "wordmark-dark.svg"),
].filter(Boolean) as string[];

const sourcePath = sourceCandidates.find((candidate) => existsSync(candidate));
if (!sourcePath) {
  throw new Error("Wordmark source SVG not found. Set WORDMARK_SOURCE to the cleaned transparent SVG.");
}

const raw = readFileSync(sourcePath, "utf8");
const pathTags = raw.match(/<path\b[^>]*>/g) ?? [];
if (pathTags.length === 0) throw new Error("No path geometry found in wordmark source.");

const geometry = pathTags
  .map((tag) => {
    const d = tag.match(/\bd="([^"]+)"/)?.[1];
    if (!d) return "";
    const opacity = tag.match(/\bopacity="([^"]+)"/)?.[1];
    const transform = tag.match(/\btransform="([^"]+)"/)?.[1];
    const attrs = [
      opacity && opacity !== "1" ? ` opacity="${opacity}"` : "",
      transform ? ` transform="${transform}"` : "",
    ].join("");
    return `<path d="${d.replace(/\s+/g, " ").trim()}"${attrs}/>`;
  })
  .filter(Boolean)
  .join("\n");

// Ink bounds measured from the supplied artwork, with ~60px horizontal and
// ~52px vertical breathing room. The tighter viewBox keeps the wordmark legible
// at the 140px minimum width used in the interface.
const viewBox = "36 117 2100 600";

function wordmark(ink: string, background?: string) {
  const bg = background
    ? `<rect width="2172" height="724" fill="${background}"/>\n`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="শুভসূত্র">
${bg}<g fill="${ink}" fill-rule="nonzero">
${geometry}
</g>
</svg>
`;
}

writeFileSync(path.join(brandDir, "wordmark-dark.svg"), wordmark("#080808"));
writeFileSync(path.join(brandDir, "wordmark-light.svg"), wordmark("#FFFDF5"));
writeFileSync(path.join(brandDir, "wordmark-mustard.svg"), wordmark("#FFC400"));
writeFileSync(path.join(brandDir, "wordmark-red.svg"), wordmark("#C8102E"));

// ---------------------------------------------------------------------------
// Temporary mark: a "sutro" (thread) knot. Two interlocking rounded loops with
// a sindoor-red binding dot. To be replaced by the final গাঁটছড়া symbol.
// ---------------------------------------------------------------------------
const markInner = `
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <rect x="122" y="122" width="268" height="268" rx="92" transform="rotate(45 256 256)" stroke="#FFC400" stroke-width="46"/>
    <rect x="122" y="122" width="268" height="268" rx="92" transform="rotate(-45 256 256)" stroke="#FFFDF5" stroke-width="46"/>
  </g>
  <circle cx="256" cy="256" r="38" fill="#080808"/>
  <circle cx="256" cy="256" r="24" fill="#C8102E"/>
`;

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="শুভসূত্র">
  <rect width="512" height="512" rx="112" fill="#080808"/>
  ${markInner}
</svg>`;

const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="শুভসূত্র">
  <circle cx="256" cy="256" r="252" fill="#080808"/>
  ${markInner}
</svg>`;

const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="শুভসূত্র">
  <rect width="512" height="512" fill="#080808"/>
  <g transform="translate(256 256) scale(0.66) translate(-256 -256)">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="122" y="122" width="268" height="268" rx="92" transform="rotate(45 256 256)" stroke="#FFC400" stroke-width="46"/>
      <rect x="122" y="122" width="268" height="268" rx="92" transform="rotate(-45 256 256)" stroke="#FFFDF5" stroke-width="46"/>
    </g>
    <circle cx="256" cy="256" r="38" fill="#080808"/>
    <circle cx="256" cy="256" r="24" fill="#C8102E"/>
  </g>
</svg>`;

writeFileSync(path.join(iconDir, "icon.svg"), iconSvg);
writeFileSync(path.join(iconDir, "mark.svg"), markSvg);
writeFileSync(path.join(iconDir, "maskable.svg"), maskableSvg);

const png = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toBuffer();

const iconBuffers = await Promise.all([
  png(iconSvg, 192),
  png(iconSvg, 512),
  png(maskableSvg, 512),
  png(maskableSvg, 192),
  png(iconSvg, 180),
  png(iconSvg, 32),
]);
writeFileSync(path.join(iconDir, "icon-192.png"), iconBuffers[0]);
writeFileSync(path.join(iconDir, "icon-512.png"), iconBuffers[1]);
writeFileSync(path.join(iconDir, "maskable-512.png"), iconBuffers[2]);
writeFileSync(path.join(iconDir, "maskable-192.png"), iconBuffers[3]);
writeFileSync(path.join(iconDir, "apple-touch-icon.png"), iconBuffers[4]);
writeFileSync(path.join(root, "src", "app", "icon.png"), iconBuffers[5]);

// Open Graph card (1200×630) for link sharing.
const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#FFFDF5"/>
  <rect x="0" y="0" width="18" height="630" fill="#FFC400"/>
  <g transform="translate(80 84) scale(0.21)">
    <rect x="122" y="122" width="268" height="268" rx="92" transform="rotate(45 256 256)" fill="none" stroke="#080808" stroke-width="46"/>
    <rect x="122" y="122" width="268" height="268" rx="92" transform="rotate(-45 256 256)" fill="none" stroke="#FFC400" stroke-width="46"/>
    <circle cx="256" cy="256" r="38" fill="#FFFDF5"/>
    <circle cx="256" cy="256" r="24" fill="#C8102E"/>
  </g>
  <text x="80" y="330" font-family="Georgia, 'Noto Serif Bengali', serif" font-size="76" font-weight="700" fill="#080808">দুই জীবন। এক শহর।</text>
  <text x="80" y="424" font-family="Georgia, 'Noto Serif Bengali', serif" font-size="76" font-weight="700" fill="#080808">একই ভবিষ্যৎ।</text>
  <text x="82" y="510" font-family="Arial, 'Noto Sans Bengali', sans-serif" font-size="28" fill="#4A463C">শুভসূত্র · কলকাতা ও বৃহত্তর কলকাতার হিন্দু বাঙালি ম্যাট্রিমনি</text>
  <rect x="80" y="544" width="150" height="46" rx="23" fill="#FFC400"/>
  <text x="155" y="575" text-anchor="middle" font-family="Arial, sans-serif" font-size="21" font-weight="700" fill="#080808">শুভসূত্র</text>
</svg>`;
writeFileSync(
  path.join(publicDir, "og-image.png"),
  await sharp(Buffer.from(ogSvg), { density: 144 }).png().toBuffer(),
);

console.log("Brand assets built:", brandDir, iconDir);
