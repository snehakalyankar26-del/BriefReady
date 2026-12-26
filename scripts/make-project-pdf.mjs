// Builds docs/BriefReady_Project.pdf and deliverables/BriefReady_Final_Product.pdf
// from the Markdown docs, using Chromium so Hindi and Spanish text render cleanly.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) =>
  escape(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

/** Handles just what these documents use: headings, lists, tables, paragraphs. */
function toHtml(markdown) {
  const out = [];
  let list = null;
  let table = false;
  const close = () => {
    if (list) out.push(`</${list}>`);
    if (table) out.push("</table>");
    list = null;
    table = false;
  };
  for (const line of markdown.replace(/<\/?details>|<summary>.*<\/summary>/g, "").split("\n")) {
    const heading = /^(#{1,3}) (.*)/.exec(line);
    const item = /^\s*(-|\d+\.) (.*)/.exec(line);
    if (heading) {
      close();
      const level = heading[1].length + 1;
      out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
    } else if (line.startsWith("|")) {
      if (/^\|[\s|:-]+$/.test(line)) continue;
      const cell = table ? "td" : "th";
      if (!table) {
        close();
        out.push("<table>");
        table = true;
      }
      const cells = line.split("|").slice(1, -1);
      out.push(`<tr>${cells.map((c) => `<${cell}>${inline(c.trim())}</${cell}>`).join("")}</tr>`);
    } else if (item) {
      const tag = item[1] === "-" ? "ul" : "ol";
      if (list !== tag) {
        close();
        out.push(`<${tag}>`);
        list = tag;
      }
      out.push(`<li>${inline(item[2])}</li>`);
    } else if (line.trim()) {
      close();
      out.push(`<p>${inline(line)}</p>`);
    } else close();
  }
  close();
  return out.join("\n");
}

const figure = (file, caption) =>
  `<figure><img src="data:image/png;base64,${readFileSync(path.join(root, "docs/screenshots", file)).toString("base64")}"><figcaption>${caption}</figcaption></figure>`;

const benchmark = read("docs/BENCHMARK.md")
  .replace(/^# .*$/m, "## Benchmark")
  .replace(/<details>[\s\S]*?<\/details>/g, "Every error is listed in docs/BENCHMARK.md.");

const html = `<!doctype html><meta charset="utf-8"><style>
body{font:10.5pt/1.45 system-ui,sans-serif;color:#1c1917}
h1{font-size:22pt;margin:0 0 4pt}h2{font-size:14pt;color:#1d4ed8;break-after:avoid}h3{font-size:12pt;break-after:avoid}h4{break-after:avoid}
table{border-collapse:collapse;width:100%;margin:6pt 0;font-size:9pt}th,td{border:1px solid #d6d3d1;padding:3pt 5pt;text-align:left;vertical-align:top}
tr,figure,li{break-inside:avoid}img{max-width:100%;max-height:330pt;border:1px solid #d6d3d1}figure{margin:8pt 0}figcaption{font-size:9pt;color:#57534e}
</style>
<h1>BriefReady</h1>
<p>Evidence-backed project brief review. Project document for the 72-hour hackathon final, ${new Date().toISOString().slice(0, 10)}.<br>
<strong>Live App:</strong> https://briefready-oghr.onrender.com &nbsp;|&nbsp; <strong>GitHub:</strong> https://github.com/snehakalyankar26-del/BriefReady</p>
<p><strong>Problem.</strong> Client requests arrive as messy chat messages. Freelancers guess the missing parts and disagree with the client later. BriefReady separates what the client actually said from what is unclear or missing, and keeps each confirmed point tied to the client's words.</p>
${toHtml(read("docs/IMPROVEMENTS.md"))}
<h2>Screens</h2>
${figure("02-review-requirements.png", "Review: each item with its source quote")}
${figure("09-multilingual-hindi.png", "Multilingual offline review: Hindi (Devanagari) with Evidence Lock")}
${figure("06-compare.png", "Compare: a change request against the current brief")}
${figure("07-plan.png", "Plan: missing costs and dates stay marked")}
${figure("08-plan-signoff.png", "Client acknowledgement: locked plan record and PDF download")}
${toHtml(read("docs/TECHNICAL.md"))}
${toHtml(read("deliverables/05-PRODUCT_ROADMAP.md"))}
${toHtml(benchmark)}
${toHtml(read("docs/TEST_LOG.md"))}
${toHtml(read("docs/CHANGES_FROM_PLAN.md"))}
${toHtml(read("docs/SELF_SCORE.md"))}
<h2>Team contributions</h2>
<table>
<tr><th>Team member</th><th>Contribution</th></tr>
<tr><td><strong>Sneha Kalyankar</strong></td><td>Team Lead &amp; Full-Stack Architecture — 6-step workflow, Next.js API routes (/api/analyze, /api/approvals, /approve/[id]), quote verification, deterministic brief template, Render deployment &amp; integration</td></tr>
<tr><td><strong>Prasad Gadkari</strong></td><td>Comparison Engine, Milestone Planner &amp; Exports — Side-by-side comparison &amp; approval gate, version history &amp; change requests, milestone planner with DFS cycle validation, Latin/Unicode PDF exports &amp; JSON workspace backup</td></tr>
<tr><td><strong>Siddhi Mutkule</strong></td><td>Multilingual Offline Rules, Reply Loop &amp; Benchmarking — EN/Hinglish/Hindi/Spanish offline rules &amp; lexicon, contradiction detection, Ask-First ranking, Reply Loop diffing, and 304-case extraction benchmark suite</td></tr>
<tr><td><strong>Agast Kamble</strong></td><td>UI/UX, Accessibility, Offline PWA &amp; QA/Documentation — Responsive 360px screens &amp; Evidence Lock, offline service worker, Vitest &amp; Playwright E2E/accessibility suites, screenshots, and Round 3 deliverables/docs</td></tr>
</table>`;

const browser = await chromium.launch(
  process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}
);
const page = await browser.newPage();
await page.setContent(html);
const pdfPath = path.join(root, "docs/BriefReady_Project.pdf");
await page.pdf({
  path: pdfPath,
  format: "A4",
  margin: { top: "16mm", bottom: "16mm", left: "15mm", right: "15mm" },
  printBackground: true,
});
mkdirSync(path.join(root, "deliverables"), { recursive: true });
copyFileSync(pdfPath, path.join(root, "deliverables/BriefReady_Final_Product.pdf"));
await browser.close();
