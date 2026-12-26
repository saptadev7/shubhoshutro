import type { BiodataModel } from "@/lib/biodata";

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(input: string): string {
  return escapeHtml(input).replace(/\r?\n/g, " ");
}

/**
 * Self-contained, print-ready HTML document for a matrimonial biodata.
 * No external assets are referenced, so the downloaded file works offline and
 * prints/saves as PDF from any browser.
 */
export function renderBiodataHtml(model: BiodataModel): string {
  const isBn = model.locale === "bn";
  const lang = isBn ? "bn" : "en";
  const fontStack = isBn
    ? "'Noto Sans Bengali', 'Hind Siliguri', 'Nirmala UI', 'Vrinda', system-ui, sans-serif"
    : "'Georgia', 'Times New Roman', system-ui, sans-serif";

  const sectionsHtml = model.sections
    .map((section) => {
      const rows = section.rows
        .map((row) => {
          return `<div class="row${row.wide ? " wide" : ""}">
            <div class="label">${escapeHtml(row.label)}</div>
            <div class="value">${escapeHtml(row.value)}</div>
          </div>`;
        })
        .join("\n");
      return `<section class="block">
        <h2>${escapeHtml(section.title)}</h2>
        <div class="rows">${rows}</div>
      </section>`;
    })
    .join("\n");

  const photoHtml = model.photoSrc
    ? `<img class="photo" src="${escapeAttr(model.photoSrc)}" alt="${escapeAttr(model.name)}" />`
    : `<div class="photo photo-fallback" aria-hidden="true">${escapeHtml(model.name.slice(0, 1).toUpperCase())}</div>`;

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(isBn ? "বায়োডাটা" : "Biodata")} — ${escapeHtml(model.name)}</title>
<style>
  :root { --ink: #080808; --mustard: #FFC400; --sindoor: #C8102E; --shankha: #FFFDF5; --line: #e6e0d2; --muted: #6b665e; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #f3efe4; color: var(--ink); }
  body { font-family: ${fontStack}; font-size: 13px; line-height: 1.55; }
  .toolbar { max-width: 820px; margin: 0 auto; padding: 14px 18px 0; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .toolbar p { margin: 0; font-size: 12px; color: var(--muted); }
  .toolbar button { border: 1px solid var(--ink); background: var(--ink); color: var(--shankha); padding: 8px 14px; border-radius: 999px; font: inherit; font-weight: 700; cursor: pointer; }
  .sheet { max-width: 820px; margin: 14px auto 28px; background: var(--shankha); border: 1px solid var(--line); border-radius: 18px; overflow: hidden; }
  .masthead { padding: 26px 30px 20px; border-bottom: 3px solid var(--mustard); display: flex; gap: 20px; justify-content: space-between; align-items: flex-start; }
  .brand { font-family: Georgia, 'Times New Roman', serif; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
  .brand span { color: var(--sindoor); }
  .kicker { margin-top: 2px; font-size: 10.5px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: var(--sindoor); }
  h1 { margin: 8px 0 2px; font-family: Georgia, 'Times New Roman', serif; font-size: 28px; line-height: 1.15; }
  .summary { margin: 0; color: var(--muted); font-size: 12.5px; }
  .photo { width: 112px; height: 138px; object-fit: cover; border-radius: 12px; border: 1px solid var(--line); background: #efe9da; flex: 0 0 auto; }
  .photo-fallback { display: flex; align-items: center; justify-content: center; font-size: 42px; font-weight: 700; color: var(--sindoor); }
  .blocks { padding: 6px 30px 8px; }
  .block { padding: 14px 0 10px; border-bottom: 1px solid var(--line); break-inside: avoid; }
  .block:last-child { border-bottom: 0; }
  h2 { margin: 0 0 8px; font-family: Georgia, 'Times New Roman', serif; font-size: 16px; }
  .rows { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 22px; }
  .row { break-inside: avoid; }
  .row.wide { grid-column: 1 / -1; }
  .label { font-size: 10.5px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; color: var(--muted); }
  .value { font-size: 13px; font-weight: 600; white-space: pre-wrap; overflow-wrap: anywhere; }
  .foot { padding: 14px 30px 20px; border-top: 1px solid var(--line); font-size: 10.5px; color: var(--muted); }
  .foot strong { color: var(--ink); }
  @media (max-width: 620px) { .rows { grid-template-columns: 1fr; } .masthead { padding: 20px; } .blocks { padding: 4px 20px 6px; } .foot { padding: 12px 20px 18px; } }
  @page { size: A4; margin: 12mm; }
  @media print {
    html, body { background: #fff; }
    .toolbar { display: none; }
    .sheet { max-width: none; margin: 0; border: 0; border-radius: 0; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <p>${escapeHtml(isBn ? "ব্রাউজারের প্রিন্ট থেকে 'PDF হিসেবে সংরক্ষণ' বেছে নিতে পারেন।" : "Tip: use Print → Save as PDF to keep a PDF copy.")}</p>
    <button type="button" onclick="window.print()">${escapeHtml(isBn ? "প্রিন্ট / PDF" : "Print / Save PDF")}</button>
  </div>
  <article class="sheet">
    <header class="masthead">
      <div>
        <div class="brand">${escapeHtml(model.brandName)}<span>.</span></div>
        <div class="kicker">${escapeHtml(model.documentTitle)}</div>
        <h1>${escapeHtml(model.name)}, ${model.age}</h1>
        <p class="summary">${escapeHtml(model.summary)}</p>
      </div>
      ${photoHtml}
    </header>
    <div class="blocks">
      ${sectionsHtml}
    </div>
    <footer class="foot">
      <p>${escapeHtml(model.privacyNote)}</p>
      <p><strong>${escapeHtml(model.brandName)}</strong> — ${escapeHtml(model.tagline)}</p>
    </footer>
  </article>
</body>
</html>
`;
}

/** A filesystem-safe ASCII slug derived from the member's display name. */
export function biodataFileSlug(displayName: string): string {
  const slug = displayName
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return slug.length > 0 ? slug.slice(0, 40) : "profile";
}