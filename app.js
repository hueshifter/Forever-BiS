const DATA_URL = "./data.json";
const STAT_FIELDS = [
  ["strength", "Fuerza"], ["agility", "Agilidad"], ["stamina", "Aguante"],
  ["intellect", "Intelecto"], ["spirit", "Espíritu"], ["armor", "Armadura"],
  ["attackPower", "Poder de ataque"], ["spellPower", "Poder con hechizos"],
  ["hit", "Prob. de golpe %"], ["crit", "Prob. crítica %"],
];
const WOWHEAD_TOOLTIP = "https://nether.wowhead.com/tooltip/item/";
const CLASS_ICONS = { warrior: "⚔", paladin: "✥", hunter: "➶", shaman: "ϟ", mage: "✧", priest: "☼", warlock: "☾", rogue: "⌁" };
const RANK_NAMES = {
  sutileza: "Subtlety", combate: "Combat", asesinato: "Assasination", furia: "Fury", armas: "Arms",
  proteccion: "Protection", retribucion: "Retribution", sagrado: "Holy", shockadin: "Shockadin",
  "beast mastery": "Beast Master", marksmanship: "Marksmanship", survival: "Survival (melee)", "survival (melee)": "Survival (melee)", enhance: "Enchance",
  elemental: "Elemental", mejora: "Enchance", restauracion: "Restoration", arcano: "Arcane", fuego: "Fire", escarcha: "Frost",
  sombra: "Shadow", disciplina: "Disciplina", afliccion: "Affliction", demonologia: "Demonology", destruccion: "Destruction",
  "assassination": "Assasination",
  "supervivencia melee": "Superviviencia (melee)", supervivencia: "Superviviencia (melee)",
  "superviviencia melee": "Superviviencia (melee)", "supervivencia (melee)": "Superviviencia (melee)",
  "dominio de bestias": "Dominio de Bestias", punteria: "Punteria",
  retribucion: "Retribucion", proteccion: "Proteccion", "sombras": "Sombras", "fuego": "Fuego",
  escarcha: "Escarcha", "arcano": "Arcano", "afliccion": "Afliccion", "demonologia": "Demonologia",
  destruccion: "Destruccion", "sagrado": "Sagrado", disciplina: "Disciplina", restauracion: "Restauracion",
};
const $ = (selector) => document.querySelector(selector);
let data;
let itemIndex = new Map();
let selected = null;
let currentRanking = "dps";

let wowheadMouse = { x: 0, y: 0 };
let wowheadPositionFrame = 0;
function positionWowheadTooltip() {
  wowheadPositionFrame = 0;
  const tooltip = document.querySelector(".wowhead-tooltip");
  if (!tooltip || !tooltip.getClientRects().length) return;
  const bounds = tooltip.getBoundingClientRect();
  const gap = 14;
  const left = wowheadMouse.x + bounds.width + gap < window.innerWidth
    ? wowheadMouse.x + gap
    : Math.max(8, wowheadMouse.x - bounds.width - gap);
  const top = wowheadMouse.y + bounds.height + gap < window.innerHeight
    ? wowheadMouse.y + gap
    : Math.max(8, wowheadMouse.y - bounds.height - gap);
  Object.assign(tooltip.style, { position: "fixed", left: `${left}px`, top: `${top}px`, right: "auto", bottom: "auto", zIndex: "10000" });
}
function scheduleWowheadTooltipPosition(event) {
  wowheadMouse = { x: event.clientX, y: event.clientY };
  if (!wowheadPositionFrame) wowheadPositionFrame = requestAnimationFrame(positionWowheadTooltip);
}
document.addEventListener("pointermove", scheduleWowheadTooltipPosition, true);
document.addEventListener("mouseover", (event) => {
  if (event.target.closest?.(".wowhead-link")) requestAnimationFrame(positionWowheadTooltip);
}, true);
new MutationObserver(() => {
  if (!wowheadPositionFrame) wowheadPositionFrame = requestAnimationFrame(positionWowheadTooltip);
}).observe(document.documentElement, { childList: true, subtree: true });

function normalize(value) {
  return value.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function slug(value) { return normalize(value).replaceAll(" ", "-"); }
function specForRank(rank) {
  const classes = rank.classKey ? data.classes.filter((entry) => entry.key === rank.classKey) : data.classes;
  const direct = classes.flatMap((cls) => cls.specs.map((spec) => ({ cls, spec })))
    .find(({ spec }) => normalize(spec.name) === normalize(rank.spec));
  if (direct) return direct;
  const english = RANK_NAMES[normalize(rank.spec)];
  const needle = normalize(english || rank.spec);
  for (const cls of classes) {
    const spec = cls.specs.find((entry) => normalize(entry.name) === needle);
    if (spec) return { cls, spec };
  }
  return null;
}
function rankForSpec(spec, ranking = currentRanking, cls = selected?.cls) {
  return data.rankings[ranking].find((rank) => {
    if (rank.classKey && cls && rank.classKey !== cls.key) return false;
    if (normalize(rank.spec) === normalize(spec.name)) return true;
    const english = RANK_NAMES[normalize(rank.spec)];
    return normalize(english || rank.spec) === normalize(spec.name);
  });
}
function rankClass(rank) { return rank.classKeyLabel || specForRank(rank)?.cls.name || "Especialización"; }

function renderRanking() {
  const ranking = $("#ranking");
  const entries = data.rankings[currentRanking] || [];
  const scoreField = { dps: "dps", healing: "hps", tank: "tps" }[currentRanking];
  const rankingLabel = { dps: "Ranking de DPS", healing: "Ranking de sanación HPS", tank: "Ranking de tanques TPS" }[currentRanking];
  ranking.setAttribute("aria-label", rankingLabel);
  document.querySelectorAll(".ranking-tab").forEach((tab) => {
    const active = tab.dataset.ranking === currentRanking;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  ranking.innerHTML = [...entries].sort((a, b) => b[scoreField] - a[scoreField]).map((entry, i) => {
    const target = specForRank(entry);
    const active = target && selected && target.spec.name === selected.spec.name && target.cls.key === selected.cls.key;
    return `<button class="rank-item ${active ? "active" : ""}" style="--class-color:#${target?.cls.color || "D8AA58"}" data-class="${target?.cls.key || ""}" data-spec="${target ? slug(target.spec.name) : ""}">
      <span class="rank-num">${String(i + 1).padStart(2, "0")}</span><span class="rank-spec"><span class="rank-class" style="color:#${target?.cls.color || "D8AA58"}">${rankClass(entry)}</span>${entry.label || entry.spec}</span><span class="rank-dps">${Math.round(entry[scoreField]).toLocaleString("es-UY")}</span>
    </button>`;
  }).join("");
  ranking.querySelectorAll(".rank-item").forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.class && button.dataset.spec) location.hash = `${button.dataset.class}/${button.dataset.spec}/alltime`;
  }));
}

function setRanking(ranking) {
  currentRanking = ranking;
  renderRanking();
}

function renderHome() {
  selected = null;
  $("#welcome").classList.remove("hidden"); $("#class-view").classList.add("hidden"); $("#home-footer").classList.remove("hidden"); $("#detail").classList.add("hidden");
  $("#crumb-class").textContent = "TODAS LAS CLASES";
  const crestFiles = { warrior: "guerrero", paladin: "paladin", hunter: "cazador", shaman: "chaman", mage: "mago", priest: "sacerdote", warlock: "brujo", rogue: "picaro" };
  $("#class-grid").innerHTML = data.classes.map((cls) => `<a class="class-card" style="--class-color:#${cls.color}" href="#${cls.key}"><img class="class-crest" src="assets/class%20crest/${crestFiles[cls.key]}.png" alt=""/><b>${cls.name}</b><span>${cls.specs.length} especializaciones · ver listas</span></a>`).join("");
  renderRanking();
}

function renderClassSelection(cls) {
  selected = null;
  $("#welcome").classList.add("hidden"); $("#class-view").classList.remove("hidden"); $("#home-footer").classList.remove("hidden"); $("#detail").classList.add("hidden");
  $("#crumb-class").textContent = cls.name.toLocaleUpperCase("es");
  $("#class-title").textContent = `Especializaciones de ${cls.name}`;
  $("#class-description").textContent = `Elige una de las ${cls.specs.length} especializaciones disponibles para ver su lista de equipo recomendada.`;
  $("#spec-grid").innerHTML = cls.specs.map((spec) => {
    const dps = rankForSpec(spec, "dps", cls);
    const hps = rankForSpec(spec, "healing", cls);
    const tank = rankForSpec(spec, "tank", cls);
    const scores = [dps && `${Math.round(dps.dps).toLocaleString("es-UY")} DPS`, hps && `${Math.round(hps.hps).toLocaleString("es-UY")} HPS`, tank && `${Math.round(tank.tps).toLocaleString("es-UY")} TPS`].filter(Boolean);
    const meta = `${scores.join(" · ") || "Sin ranking publicado"} · ver lista BiS`;
    const crestFiles = { warrior: "guerrero", paladin: "paladin", hunter: "cazador", shaman: "chaman", mage: "mago", priest: "sacerdote", warlock: "brujo", rogue: "picaro" };
    return `<a class="class-card" style="--class-color:#${cls.color}" href="#${cls.key}/${slug(spec.name)}/alltime"><img class="spec-card-crest" src="assets/class%20crest/${crestFiles[cls.key]}.png" alt=""/><b>${spec.name}</b><span>${meta}</span></a>`;
  }).join("");
  renderRanking();
}

function parseWowheadTooltip(tooltip) {
  const text = new DOMParser().parseFromString(tooltip, "text/html").body.textContent.replace(/\s+/g, " ");
  const stats = {};
  const capture = (pattern) => Number((text.match(pattern)?.[1] || "0").replaceAll(",", ""));
  stats.strength = capture(/([+-]?\d+(?:\.\d+)?)\s+Strength/i);
  stats.agility = capture(/([+-]?\d+(?:\.\d+)?)\s+Agility/i);
  stats.stamina = capture(/([+-]?\d+(?:\.\d+)?)\s+Stamina/i);
  stats.intellect = capture(/([+-]?\d+(?:\.\d+)?)\s+Intellect/i);
  stats.spirit = capture(/([+-]?\d+(?:\.\d+)?)\s+Spirit/i);
  stats.armor = capture(/([\d,]+)\s+Armor/i);
  stats.attackPower = capture(/([+-]?\d+(?:\.\d+)?)\s+Attack Power/i);
  stats.spellPower = capture(/([+-]?\d+(?:\.\d+)?)\s+(?:Spell Damage|Spell Power|Healing Spells)/i);
  stats.hit = capture(/chance to hit by\s+([+-]?\d+(?:\.\d+)?)%/i);
  stats.crit = capture(/chance to get a critical strike by\s+([+-]?\d+(?:\.\d+)?)%/i);
  return stats;
}

async function loadWowheadItem(piece) {
  if (!piece.id) return null;
  if (itemIndex.has(piece.id)) return itemIndex.get(piece.id);
  try {
    const response = await fetch(`${WOWHEAD_TOOLTIP}${piece.id}?dataEnv=4&locale=0`);
    if (!response.ok) return null;
    const record = await response.json();
    const item = {name: record.name, quality: record.quality, icon: record.icon, stats: parseWowheadTooltip(record.tooltip)};
    itemIndex.set(piece.id, item);
    return item;
  } catch {
    return null;
  }
}
function renderGear(spec) {
  $("#piece-count").textContent = `${spec.items.length} ${spec.items.length === 1 ? "pieza" : "piezas"}`;
  $("#gear-list").innerHTML = spec.items.map((piece) => `<div class="gear-row">
    <span class="slot-name">${piece.slot}</span><a class="item-name wowhead-link" href="${piece.url || `https://www.wowhead.com/search?q=${encodeURIComponent(piece.item)}`}" target="_blank" rel="noreferrer">${piece.item}</a><span class="item-origin">${piece.source || "Origen no indicado"}</span>
  </div>`).join("");
}

let statsRequest = 0;
async function renderStats(spec) {
  const chart = $("#stats-chart"), footnote = $("#stats-footnote");
  const request = ++statsRequest;
  chart.innerHTML = `<div class="chart-loading"><span class="spinner"></span> Consultando atributos en Wowhead…</div>`;
  const records = await Promise.all(spec.items.map(loadWowheadItem));
  if (request !== statsRequest) return;
  const totals = new Map(STAT_FIELDS.map(([field]) => [field, 0]));
  const found = records.filter(Boolean).length;
  for (const record of records) {
    if (!record) continue;
    for (const [field] of STAT_FIELDS) totals.set(field, totals.get(field) + Number(record.stats[field] || 0));
  }
  const visible = STAT_FIELDS.map(([field, label]) => ({ field, label, value: Math.round(totals.get(field) * 10) / 10 })).filter((stat) => stat.value > 0);
  if (!visible.length) {
    chart.innerHTML = `<div class="chart-loading">Sin atributos publicados para estas piezas.</div>`;
  } else {
    const max = Math.max(...visible.map((stat) => stat.value));
    chart.innerHTML = visible.map((stat) => `<div class="stat-row"><span class="stat-name">${stat.label}</span><div class="stat-track"><div class="stat-bar" style="width:${Math.max(4, stat.value / max * 100)}%"></div></div><span class="stat-value">${stat.value}</span></div>`).join("");
  }
  footnote.textContent = found ? `Atributos obtenidos de Wowhead para ${found} de ${spec.items.length} piezas. Solo se suman atributos que Wowhead publica en el tooltip.` : "Wowhead no devolvió atributos para estas piezas. Abre el enlace del objeto para consultar su ficha.";
}

function renderDetail(cls, spec) {
  selected = { cls, spec };
  const specRanking = ["tank", "healing", "dps"].find((ranking) => rankForSpec(spec, ranking, cls)) || "dps";
  currentRanking = specRanking;
  $("#welcome").classList.add("hidden"); $("#home-footer").classList.add("hidden"); $("#detail").classList.remove("hidden");
  $("#crumb-class").textContent = cls.name.toLocaleUpperCase("es");
  const crestFiles = { warrior: "guerrero", paladin: "paladin", hunter: "cazador", shaman: "chaman", mage: "mago", priest: "sacerdote", warlock: "brujo", rogue: "picaro" };
  const crest = $("#hero-crest");
  crest.src = `assets/class%20crest/${crestFiles[cls.key]}.png`;
  crest.alt = `Escudo de ${cls.name}`;
  $("#hero-icon").style.setProperty("--class-color", `#${cls.color}`);
  $("#hero").style.setProperty("--class-color", `#${cls.color}`);
  $("#hero-class").textContent = cls.name.toLocaleUpperCase("es");
  $("#hero-title").textContent = spec.name;
  $("#hero-subtitle").textContent = `Equipo recomendado para ${spec.name} · ${cls.name}`;
  const rank = rankForSpec(spec, specRanking, cls);
  $("#hero-metric-label").textContent = { dps: "DAÑO POR SEGUNDO", healing: "SANACIÓN POR SEGUNDO", tank: "AMENAZA POR SEGUNDO" }[specRanking];
  $("#hero-metric-source").textContent = { dps: "RANKING DPS", healing: "RANKING HPS", tank: "RANKING TPS" }[specRanking];
  $("#hero-dps").textContent = rank ? Math.round(rank[{ dps: "dps", healing: "hps", tank: "tps" }[specRanking]]).toLocaleString("es-UY") : "Sin dato";
  renderGear(spec); renderStats(spec); renderRanking();
}

function handleRoute() {
  const route = location.hash.slice(1).split("/");
  if (route[0] === "home" || !route[0]) return renderHome();
  const cls = data.classes.find((entry) => entry.key === route[0]);
  if (cls && !route[1]) return renderClassSelection(cls);
  if (route.length < 2) return renderHome();
  const spec = cls?.specs.find((entry) => slug(entry.name) === route[1]);
  if (cls && spec) renderDetail(cls, spec); else renderHome();
}

async function init() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error("No se pudieron leer las listas locales.");
    data = await response.json();
    document.querySelectorAll(".ranking-tab").forEach((tab) => tab.addEventListener("click", () => setRanking(tab.dataset.ranking)));
    handleRoute();
    window.addEventListener("hashchange", handleRoute);
  } catch (error) {
    document.querySelector("main").innerHTML = `<div class="welcome"><div class="eyebrow">COMPENDIO</div><h1>No pudimos cargar las listas</h1><p>${error.message}</p></div>`;
  }
}
init();
