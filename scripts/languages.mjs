import { writeFileSync, mkdirSync } from "node:fs";

const USER = "aruxyz";
const TOP = 6;
const TOKEN = process.env.GITHUB_TOKEN;
const headers = { "User-Agent": "aruxyz-profile-stats", Accept: "application/vnd.github+json" };
if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

async function getJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function fetchRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await getJson(`https://api.github.com/users/${USER}/repos?per_page=100&page=${page}`);
    repos.push(...batch);
    if (batch.length < 100) return repos;
  }
}

const repos = (await fetchRepos()).filter((r) => !r.fork);
const totals = {};
for (const repo of repos) {
  const langs = await getJson(`https://api.github.com/repos/${repo.full_name}/languages`);
  for (const [name, bytes] of Object.entries(langs)) totals[name] = (totals[name] || 0) + bytes;
}

const sum = Object.values(totals).reduce((a, b) => a + b, 0);
const rows = Object.entries(totals)
  .sort((a, b) => b[1] - a[1])
  .slice(0, TOP)
  .map(([name, bytes]) => ({ name, pct: (bytes / sum) * 100 }));

const themes = {
  light: { bg: "#F7F4EE", stroke: "#E4DFD4", ink: "#1B1A17", muted: "#5E574C", track: "#E6E0D4", bar: "#B4AC9E", accent: "#2F6B4F" },
  dark: { bg: "#131211", stroke: "#2B2823", ink: "#F3EFE7", muted: "#A8A093", track: "#2A2722", bar: "#6E665B", accent: "#7DC9A3" },
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const mono = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

function render(t) {
  const barX = 240;
  const barW = 820;
  const body = rows
    .map((row, i) => {
      const y = 88 + i * 42;
      const w = Math.max(6, Math.round((barW * row.pct) / 100));
      const fill = i === 0 ? t.accent : t.bar;
      const weight = i === 0 ? 700 : 500;
      return [
        `  <text x="68" y="${y}" font-family="${sans}" font-size="18" font-weight="${weight}" fill="${t.ink}">${esc(row.name)}</text>`,
        `  <rect x="${barX}" y="${y - 5}" width="${barW}" height="10" rx="5" fill="${t.track}"/>`,
        `  <rect x="${barX}" y="${y - 5}" width="${w}" height="10" rx="5" fill="${fill}"/>`,
        `  <text x="1212" y="${y}" text-anchor="end" font-family="${mono}" font-size="15" fill="${i === 0 ? t.ink : t.muted}">${row.pct.toFixed(1)}%</text>`,
      ].join("\n");
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 372" width="1280" height="372" role="img" aria-labelledby="t d">
  <title id="t">Languages used by ${USER}</title>
  <desc id="d">${rows.map((r) => `${r.name} ${r.pct.toFixed(1)} percent`).join(", ")}</desc>
  <rect width="1280" height="372" rx="20" fill="${t.bg}"/>
  <rect x="0.5" y="0.5" width="1279" height="371" rx="19.5" fill="none" stroke="${t.stroke}"/>
  <text x="68" y="52" font-family="${sans}" font-size="15" fill="${t.muted}">Public repositories, by bytes of code</text>
  <text x="1212" y="52" text-anchor="end" font-family="${mono}" font-size="13" fill="${t.muted}">${repos.length} repos</text>
${body}
  <text x="68" y="344" font-family="${sans}" font-size="13" fill="${t.muted}">Updated daily from the GitHub API</text>
</svg>
`;
}

mkdirSync("assets", { recursive: true });
for (const [name, theme] of Object.entries(themes)) {
  writeFileSync(`assets/languages-${name}.svg`, render(theme));
}
console.log(rows.map((r) => `${r.name} ${r.pct.toFixed(1)}%`).join(", "));
