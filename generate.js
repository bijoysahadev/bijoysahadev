// Holo Card profile README generator — no dependencies (Node 18+).
// Locally:      node generate.js            (uses FALLBACK numbers below)
// On GitHub:    the Action runs it daily with a token and pulls your live data.
const fs = require("fs");
const path = require("path");

const CONFIG = {
  username: "bijoysahadev",
  title: "MERN Stack Developer",
  // Leave "" to use the bio from your GitHub profile.
  bio: "Hi, I'm a MERN stack developer. Call me anytime a bug shows up in your code, and I'll be happy to fix the problem.",
  featured: ["Finsweet"], // repo names to show as cards (empty = your top repos)
  maxCards: 2,
  edition: "COLLECTOR'S EDITION",
};

// Used when no token / offline (numbers from your current profile).
const FALLBACK = {
  name: "bijoysahadev", login: "bijoysahadev", since: 2018,
  repos: 62, stars: 3, followers: 6, contributions: 469, streak: 24, best: 76,
  langs: [["JavaScript", 38, "#f1e05a"], ["CSS", 36, "#b39ddb"], ["HTML", 26, "#e34c26"]],
  cards: [{ name: "Finsweet", desc: "A project in progress.", stars: 0, forks: 0, lang: "CSS", color: "#b39ddb" }],
  days: null, avatar: null,
};

const LANG_COLORS = { JavaScript: "#f1e05a", CSS: "#b39ddb", HTML: "#e34c26", TypeScript: "#3178c6", Python: "#3572a5", SCSS: "#c6538c", EJS: "#a91e50", Java: "#b07219" };
const C = { bg: "#0b0d12", panel: "#11141c", tile: "#151925", border: "#242a38", text: "#f1f3f8", muted: "#8b93a7", dim: "#5b6378", cyan: "#22d3ee", green: "#34d399", pink: "#f472b6", purple: "#a78bfa", gold: "#facc15" };
const MONO = "'JetBrains Mono','Fira Code',ui-monospace,Menlo,monospace";
const SANS = "'Inter','Segoe UI',system-ui,-apple-system,sans-serif";
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------------- data ----------------
async function gql(token, query, variables) {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "holo-card" },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors || !j.data) throw new Error(JSON.stringify(j.errors || j.message || j));
  return j.data;
}

async function liveData(token) {
  const q = `query($login:String!){ user(login:$login){
    name login bio avatarUrl(size:256) createdAt followers{totalCount}
    all: repositories(ownerAffiliations:OWNER){totalCount}
    repositories(ownerAffiliations:OWNER,isFork:false,first:100,orderBy:{field:PUSHED_AT,direction:DESC}){
      nodes{ name description stargazerCount forkCount primaryLanguage{name color}
        languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}} } }
    contributionsCollection{ contributionCalendar{ totalContributions
      weeks{ contributionDays{ contributionCount date } } } } } }`;
  const { user: u } = await gql(token, q, { login: CONFIG.username });
  const repos = u.repositories.nodes;
  const stars = repos.reduce((s, r) => s + r.stargazerCount, 0);

  const size = {};
  for (const r of repos) for (const e of r.languages.edges) {
    size[e.node.name] = size[e.node.name] || { b: 0, c: e.node.color };
    size[e.node.name].b += e.size;
  }
  const top = Object.entries(size).sort((a, b) => b[1].b - a[1].b).slice(0, 3);
  const tot = top.reduce((s, [, v]) => s + v.b, 0) || 1;
  const langs = top.map(([n, v]) => [n, Math.round((v.b / tot) * 100), LANG_COLORS[n] || v.c || C.purple]);

  const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const { streak, best } = streaks(days);

  let picks = CONFIG.featured.map((f) => repos.find((r) => r.name.toLowerCase() === f.toLowerCase())).filter(Boolean);
  for (const r of [...repos].sort((a, b) => b.stargazerCount - a.stargazerCount)) {
    if (picks.length >= CONFIG.maxCards) break;
    if (!picks.includes(r)) picks.push(r);
  }
  const cards = picks.slice(0, CONFIG.maxCards).map((r) => ({
    name: r.name, desc: r.description || "A project in progress.", stars: r.stargazerCount, forks: r.forkCount,
    lang: r.primaryLanguage?.name || "", color: LANG_COLORS[r.primaryLanguage?.name] || r.primaryLanguage?.color || C.purple,
  }));

  let avatar = null;
  try {
    const res = await fetch(u.avatarUrl);
    avatar = `data:${res.headers.get("content-type") || "image/png"};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {}

  return {
    name: u.login, login: u.login, bio: u.bio, since: new Date(u.createdAt).getFullYear(),
    repos: u.all.totalCount, stars, followers: u.followers.totalCount,
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
    streak, best, langs, cards, days, avatar,
  };
}

function streaks(days) {
  let best = 0, run = 0;
  for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; best = Math.max(best, run); }
  let streak = 0, i = days.length - 1;
  if (days[i] && days[i].contributionCount === 0) i--; // today may not have commits yet
  for (; i >= 0 && days[i].contributionCount > 0; i--) streak++;
  return { streak, best };
}

function localAvatar() {
  for (const f of ["avatar.jpg", "avatar.jpeg", "avatar.png"]) {
    const p = path.join(__dirname, f);
    if (fs.existsSync(p)) return `data:image/${f.endsWith("png") ? "png" : "jpeg"};base64,${fs.readFileSync(p).toString("base64")}`;
  }
  return null;
}

function fakeDays(total) { // deterministic placeholder heatmap
  let s = 7; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const out = [];
  for (let i = 0; i < 182; i++) out.push({ contributionCount: rnd() < 0.3 ? 0 : Math.floor(rnd() * 8) });
  return out;
}

// ---------------- svg parts ----------------
const DEFS = `<defs>
  <linearGradient id="holo" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${C.purple}"/><stop offset=".35" stop-color="${C.cyan}"/>
    <stop offset=".65" stop-color="${C.green}"/><stop offset="1" stop-color="${C.pink}"/>
    <animateTransform attributeName="gradientTransform" type="rotate" values="0 .5 .5;360 .5 .5" dur="8s" repeatCount="indefinite"/>
  </linearGradient>
  <linearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
</defs>
<style>
  .m{font-family:${MONO}} .s{font-family:${SANS}}
  .up{animation:up .7s ease both} @keyframes up{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
</style>`;

const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${DEFS}${inner}</svg>`;
const holoFrame = (w, h) => `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="16" fill="${C.panel}" stroke="url(#holo)" stroke-width="2.5"/>`;
const label = (x, y, t, color = C.cyan) => `<text x="${x}" y="${y}" class="m" font-size="10" font-weight="700" letter-spacing="2" fill="${color}">${esc(t.toUpperCase())}</text>`;
const langIcon = (x, y, n, c) => `<rect x="${x}" y="${y}" width="16" height="16" rx="3" fill="${c}" fill-opacity=".2" stroke="${c}"/><text x="${x + 8}" y="${y + 12}" text-anchor="middle" class="m" font-size="8" font-weight="700" fill="${c}">${esc(n.slice(0, 2).toUpperCase())}</text>`;

function avatarImg(d, x, y, w, h, id, rx = 10, circle = false) {
  if (!d.avatar) {
    const cx = x + w / 2, cy = y + h / 2;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${circle ? w / 2 : rx}" fill="${C.tile}"/>
<text x="${cx}" y="${cy + 10}" text-anchor="middle" class="m" font-size="${Math.min(w, h) / 3}" font-weight="700" fill="${C.cyan}">${esc(d.login.slice(0, 2).toUpperCase())}</text>`;
  }
  const clip = circle ? `<circle cx="${x + w / 2}" cy="${y + h / 2}" r="${w / 2}"/>` : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`;
  return `<clipPath id="${id}">${clip}</clipPath><image href="${d.avatar}" xlink:href="${d.avatar}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;
}

function rarity(d) {
  const score = d.stars * 5 + d.followers * 2 + d.contributions / 50;
  return score > 400 ? "LEGENDARY" : score > 150 ? "EPIC" : score > 60 ? "RARE" : "COMMON";
}

function hero(d) {
  const W = 840, H = 400, cx = 36, cy = 28, cw = 290, ch = 344;
  const tiles = [[d.stars, "STARS", C.cyan], [d.followers, "FOLLOWERS", C.green], [d.contributions, "CONTRIBUTIONS", C.cyan], [d.streak, "DAY STREAK", C.green]];
  return svg(W, H, `
<rect x="0" y="0" width="${W}" height="${H}" rx="16" fill="${C.bg}"/>
<g class="up">
  <rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="16" fill="url(#holo)"/>
  <rect x="${cx + 5}" y="${cy + 5}" width="${cw - 10}" height="${ch - 10}" rx="12" fill="${C.panel}"/>
  <text x="${cx + 20}" y="${cy + 36}" class="m" font-size="17" font-weight="800" fill="${C.text}">${esc(d.login)}</text>
  <text x="${cx + cw - 20}" y="${cy + 35}" text-anchor="end" class="m" font-size="11" font-weight="700" fill="${C.gold}">★ ${d.stars}</text>
  ${avatarImg(d, cx + 18, cy + 50, cw - 36, 150, "heroAv")}
  <text x="${cx + 20}" y="${cy + 226}" class="m" font-size="9" letter-spacing="1.5" fill="${C.muted}">${rarity(d)} · ${d.repos} REPOS · SINCE ${d.since}</text>
  ${d.langs.map(([n, p, c], i) => `${langIcon(cx + 20, cy + 242 + i * 26, n, c)}
  <text x="${cx + 44}" y="${cy + 254 + i * 26}" class="s" font-size="12" font-weight="600" fill="${C.text}">${esc(n)}</text>
  <text x="${cx + cw - 20}" y="${cy + 254 + i * 26}" text-anchor="end" class="m" font-size="10" fill="${C.muted}">${p} PWR</text>`).join("")}
  <clipPath id="cardClip"><rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" rx="16"/></clipPath>
  <g clip-path="url(#cardClip)"><rect x="${cx - cw}" y="${cy}" width="${cw}" height="${ch}" fill="url(#shine)">
    <animate attributeName="x" values="${cx - cw};${cx + cw}" dur="3.5s" repeatCount="indefinite"/>
  </rect></g>
</g>
<g class="up" style="animation-delay:.2s">
  ${label(372, 84, `${CONFIG.edition} · ${new Date().getFullYear()}`)}
  <text x="370" y="128" class="s" font-size="36" font-weight="800" fill="${C.text}">@${esc(d.login)}</text>
  <text x="372" y="152" class="s" font-size="13" fill="${C.muted}">${esc(d.langs.slice(0, 2).map((l) => l[0]).join(" · "))} developer</text>
  ${tiles.map(([v, l, c], i) => {
    const x = 372 + (i % 2) * 222, y = 176 + Math.floor(i / 2) * 84;
    return `<rect x="${x}" y="${y}" width="208" height="70" rx="10" fill="${C.tile}" stroke="${C.border}"/>
  <text x="${x + 16}" y="${y + 34}" class="m" font-size="22" font-weight="700" fill="${c}">${v}</text>
  <text x="${x + 16}" y="${y + 54}" class="m" font-size="9" letter-spacing="1.5" fill="${C.muted}">${l}</text>`;
  }).join("")}
</g>
<text x="${W - 20}" y="${H - 14}" text-anchor="end" class="m" font-size="9" fill="${C.dim}">@${esc(d.login)}</text>`);
}

function wrap(s, n) {
  const out = []; let line = "";
  for (const w of String(s).split(/\s+/)) {
    if ((line + " " + w).trim().length > n) { out.push(line.trim()); line = w; } else line += " " + w;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

function collector(d) {
  const W = 840, bio = wrap(CONFIG.bio || d.bio || CONFIG.title, 70).slice(0, 3);
  const H = 120 + bio.length * 20;
  return svg(W, H, `${holoFrame(W, H)}
<g class="up">
  ${label(28, 36, "Collector card")}
  <text x="28" y="68" class="s" font-size="22" font-weight="800" fill="${C.text}">${esc(d.login)}</text>
  ${bio.map((l, i) => `<text x="28" y="${94 + i * 20}" class="s" font-size="13" fill="${C.text}" fill-opacity=".85">${esc(l)}</text>`).join("")}
  <text x="28" y="${H - 22}" class="m" font-size="10" fill="${C.cyan}">${d.followers} followers · ${d.repos} repositories · ★ ${d.stars} stars</text>
  <circle cx="${W - 82}" cy="${H / 2}" r="${H / 2 - 22}" fill="none" stroke="${C.cyan}" stroke-width="3"/>
  ${avatarImg(d, W - 82 - (H / 2 - 27), H / 2 - (H / 2 - 27), 2 * (H / 2 - 27), 2 * (H / 2 - 27), "colAv", 0, true)}
</g>`);
}

function projectCard(c, i) {
  const W = 412, H = 150, desc = wrap(c.desc, 48).slice(0, 2);
  return svg(W, H, `${holoFrame(W, H)}
<g class="up" style="animation-delay:${i * 0.15}s">
  ${label(24, 34, `Card #${String(i + 1).padStart(2, "0")}`)}
  <text x="24" y="62" class="m" font-size="15" font-weight="700" fill="${C.text}">${esc(c.name)}</text>
  ${desc.map((l, j) => `<text x="24" y="${84 + j * 17}" class="s" font-size="11" fill="${C.muted}">${esc(l)}</text>`).join("")}
  <text x="24" y="${H - 22}" class="m" font-size="10" fill="${C.muted}">★ ${c.stars} · ${c.forks} forks</text>
  ${c.lang ? `${langIcon(120, H - 34, c.lang, c.color)}<text x="142" y="${H - 22}" class="m" font-size="10" fill="${C.muted}">${esc(c.lang)}</text>` : ""}
</g>`);
}

function powers(d) {
  const W = 840, H = 64 + d.langs.length * 34;
  return svg(W, H, `${holoFrame(W, H)}
${label(28, 38, "Powers")}
${d.langs.map(([n, p, c], i) => {
    const y = 66 + i * 34, bx = 200, bw = 520;
    return `${langIcon(28, y - 12, n, c)}
  <text x="54" y="${y}" class="s" font-size="13" font-weight="600" fill="${C.text}">${esc(n)}</text>
  <rect x="${bx}" y="${y - 10}" width="${bw}" height="10" rx="5" fill="${C.tile}"/>
  <rect x="${bx}" y="${y - 10}" width="0" height="10" rx="5" fill="${c}">
    <animate attributeName="width" from="0" to="${(bw * Math.max(p, 2)) / 100}" dur="1.2s" begin="${i * 0.15}s" fill="freeze"/>
  </rect>
  <text x="${W - 28}" y="${y}" text-anchor="end" class="m" font-size="11" fill="${C.muted}">${p}%</text>`;
  }).join("")}`);
}

function season(d) {
  const W = 840, H = 230, weeks = 26, cell = 13, gap = 4, gx = 28, gy = 58;
  const days = (d.days || fakeDays()).slice(-weeks * 7);
  const max = Math.max(1, ...days.map((x) => x.contributionCount));
  const shades = ["#1a1e2b", "#3b2a6b", "#5b3fb0", "#7c5cf0", C.cyan, C.green];
  const color = (n) => {
    if (!n) return shades[0];
    const r = n / max;
    return r > 0.85 ? shades[5] : r > 0.65 ? shades[4] : r > 0.4 ? shades[3] : r > 0.15 ? shades[2] : shades[1];
  };
  const grid = days.map((x, i) => {
    const col = Math.floor(i / 7), row = i % 7;
    return `<rect x="${gx + col * (cell + gap)}" y="${gy + row * (cell + gap)}" width="${cell}" height="${cell}" rx="3" fill="${color(x.contributionCount)}" opacity="0"><animate attributeName="opacity" from="0" to="1" dur=".3s" begin="${(col * 0.03).toFixed(2)}s" fill="freeze"/></rect>`;
  }).join("");
  const sx = gx + weeks * (cell + gap) + 40;
  const stat = (y, l, v) => `${label(sx, y, l, C.muted)}<text x="${sx}" y="${y + 24}" class="s" font-size="20" font-weight="800" fill="${C.text}">${v}</text>`;
  return svg(W, H, `${holoFrame(W, H)}
${label(28, 38, `Season · ${weeks} weeks`)}
${grid}
${stat(70, "Current streak", `${d.streak} days`)}
${stat(124, "Best streak", `${d.best} days`)}
${stat(178, "Contributions this year", d.contributions)}`);
}

// ---------------- build ----------------
(async () => {
  let d = { ...FALLBACK };
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (token) {
    try { d = await liveData(token); console.log("Live data loaded."); }
    catch (e) { console.warn("Live fetch failed, using fallback:", e.message); }
  } else console.log("No token: using fallback numbers.");
  d.avatar = localAvatar() || d.avatar;
  if (!d.langs.length) d.langs = FALLBACK.langs;
  if (!d.cards.length) d.cards = FALLBACK.cards;

  const A = path.join(__dirname, "assets");
  fs.mkdirSync(A, { recursive: true });
  const out = { "hero.svg": hero(d), "collector.svg": collector(d), "powers.svg": powers(d), "season.svg": season(d) };
  d.cards.forEach((c, i) => (out[`card-${i + 1}.svg`] = projectCard(c, i)));
  for (const [f, s] of Object.entries(out)) fs.writeFileSync(path.join(A, f), s);

  const U = CONFIG.username;
  const readme = `<div align="center">

<img src="./assets/hero.svg" width="100%" alt="${U} holo card" />

<img src="./assets/collector.svg" width="100%" alt="collector card" />

${d.cards.map((c, i) => `<a href="https://github.com/${U}/${encodeURIComponent(c.name)}"><img src="./assets/card-${i + 1}.svg" width="49%" alt="${esc(c.name)}" /></a>`).join("\n")}

<img src="./assets/powers.svg" width="100%" alt="languages" />

<img src="./assets/season.svg" width="100%" alt="contribution season" />

</div>

[GitHub](https://github.com/${U})

<sub>Holo Card · collector's edition · auto-updated daily by GitHub Actions</sub>
`;
  fs.writeFileSync(path.join(__dirname, "README.md"), readme);
  console.log("Wrote README.md and", Object.keys(out).length, "SVGs.");
})();
