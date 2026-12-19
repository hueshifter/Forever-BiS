const DATA_URL = "./data.json";
const RAID_IMAGES = {
  "cumbre-rocanegra-superior": "raids/blackrock.jpg",
  "cumbre-roca-negra-superior": "raids/blackrock.jpg",
  "las-cavernas-del-tumulo": "raids/barrow-deeps.avif",
  "la-cima-hyjal": "raids/hyjal.avif",
  "guarida-de-onyxia": "raids/onyxia.avif",
};
const WOWHEAD_TOOLTIP = "https://nether.wowhead.com/tooltip/item/";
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
const crestFiles = { warrior: "guerrero", paladin: "paladin", hunter: "cazador", shaman: "chaman", mage: "mago", priest: "sacerdote", warlock: "brujo", rogue: "picaro" };
let catalog = { items: {}, missing: {} };
const acquired = new Set();
const storageKey = "khazad-dum:gear:v1";
let persistent = true;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
  saved.forEach(key => acquired.add(key));
} catch {
  persistent = false;
}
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
      <span class="rank-num">${String(i + 1).padStart(2, "0")}</span><span class="rank-icon">${target ? `<img src="assets/class%20crest/${crestFiles[target.cls.key]}.png" alt=""/>` : ""}</span><span class="rank-spec"><span class="rank-class" style="color:#${target?.cls.color || "D8AA58"}">${rankClass(entry)}</span>${entry.label || entry.spec}</span><span class="rank-dps">${Math.round(entry[scoreField]).toLocaleString("es-UY")}</span>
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

function showView(view) {
  for (const id of ["welcome", "class-view", "detail", "raid-view"]) {
    $(`#${id}`).classList.toggle("hidden", id !== view);
  }
  $("#home-footer").classList.toggle("hidden", view !== "welcome" && view !== "class-view");
  const page = { welcome: "#home", "raid-view": "#progreso" }[view];
  document.querySelectorAll(".crumb a").forEach((link) => {
    if (link.hash === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function renderRaids() {
  selected = null;
  showView("raid-view");
  const grid = $("#raid-grid");
  grid.replaceChildren();
  const raids = data.raids || [];
  let defeated = 0;
  let total = 0;
  for (const raid of raids) {
    const card = $("#raid-template").content.cloneNode(true);
    const image = RAID_IMAGES[slug(raid.name)] || "classic-portal.jpg";
    card.querySelector("img").src = `assets/${image}`;
    card.querySelector("h2").textContent = raid.name;
    card.querySelector("strong").textContent = `${raid.defeated}/${raid.total}`;
    const bar = card.querySelector("progress");
    bar.max = raid.total;
    bar.value = raid.defeated;
    bar.setAttribute("aria-label", `Jefes derrotados en ${raid.name}`);
    bar.setAttribute("aria-valuetext", `${raid.defeated} de ${raid.total}`);
    grid.append(card);
    defeated += raid.defeated;
    total += raid.total;
  }
  $("#raid-summary").textContent = raids.length
    ? `${defeated} de ${total} jefes derrotados`
    : "Sin bandas registradas";
  renderRanking();
}

function renderHome() {
  selected = null;
  showView("welcome");
  $("#class-total").textContent = data.classes.length;
  $("#class-grid").innerHTML = data.classes.map((cls) => `<a class="class-card" style="--class-color:#${cls.color}" href="#${cls.key}"><img class="class-crest" src="assets/class%20crest/${crestFiles[cls.key]}.png" alt=""/><b>${cls.name}</b><span>${cls.specs.length} especializaciones</span></a>`).join("");
  renderRanking();
}

function renderClassSelection(cls) {
  selected = null;
  showView("class-view");
  $("#class-title").textContent = `Especializaciones de ${cls.name}`;
  $("#class-description").textContent = `Elige una de las ${cls.specs.length} especializaciones disponibles para ver su equipo y talentos.`;
  $("#spec-grid").innerHTML = cls.specs.map((spec) => {
    const dps = rankForSpec(spec, "dps", cls);
    const hps = rankForSpec(spec, "healing", cls);
    const tank = rankForSpec(spec, "tank", cls);
    const scores = [dps && `${Math.round(dps.dps).toLocaleString("es-UY")} DPS`, hps && `${Math.round(hps.hps).toLocaleString("es-UY")} HPS`, tank && `${Math.round(tank.tps).toLocaleString("es-UY")} TPS`].filter(Boolean);
    const meta = `${scores.join(" · ") || "Sin ranking publicado"} · BiS y talentos`;
      return `<a class="class-card" style="--class-color:#${cls.color}" href="#${cls.key}/${slug(spec.name)}/alltime"><img class="spec-card-crest" src="assets/class%20crest/${crestFiles[cls.key]}.png" alt=""/><b>${spec.name}</b><span>${meta}</span></a>`;
  }).join("");
  renderRanking();
}

const qualityColors = ["#9d9d9d", "#ffffff", "#1eff00", "#0070dd", "#a335ee", "#ff8000", "#e6cc80", "#00ccff"];

async function decorateItem(link, id) {
  let item = catalog.items[id];
  if (!item) {
    // Newly added workbook items may not be in the local Forever catalog yet.
    try {
      const response = await fetch(`${WOWHEAD_TOOLTIP}${id}?dataEnv=16&locale=0`);
      if (!response.ok) return;
      item = await response.json();
      if (!item.icon) return;
      catalog.items[id] = item;
    } catch {
      return;
    }
  }
  link.style.color = qualityColors[item.quality] || "inherit";
  const icon = new Image();
  icon.alt = "";
  icon.src = `https://wow.zamimg.com/images/wow/icons/medium/${item.icon}.jpg`;
  icon.onerror = () => icon.remove();
  link.prepend(icon);
}

function renderGear(cls, spec) {
  const list = $("#gear-list");
  list.replaceChildren();
  const progress = $("#gear-progress");
  progress.max = spec.items.length;
  function updateCount() {
    progress.value = list.querySelectorAll("input:checked").length;
    $("#piece-count").textContent = `${progress.value} de ${progress.max} piezas conseguidas`;
    $("#save-note").textContent = persistent
      ? "El progreso se guarda en este navegador para cada especialización."
      : "No se pudo guardar el progreso. Tus marcas se perderán al recargar.";
  }

  for (const piece of spec.items) {
    const id = piece.id || catalog.missing[piece.item];
    const key = JSON.stringify([cls.key, spec.name, piece.slot, id || piece.item]);
    const row = document.createElement("div");
    row.className = "gear-row";
    row.innerHTML = `<span class="slot-name"></span>
      <a class="item-name wowhead-link" target="_blank" rel="noopener noreferrer"></a>
      <span class="item-origin"></span>
      <span class="item-enchantment"></span>
      <label class="owned"><input type="checkbox"></label>`;
    row.querySelector(".slot-name").textContent = piece.slot;
    row.querySelector(".item-origin").textContent = piece.source || "Origen no indicado";
    row.querySelector(".item-enchantment").textContent = piece.enchantment || "";
    const link = row.querySelector("a");
    link.textContent = piece.item;
    link.href = id ? `https://www.wowhead.com/forever/item=${id}` : `https://www.wowhead.com/search?q=${encodeURIComponent(piece.item)}`;
    if (id) decorateItem(link, id);
    const box = row.querySelector("input");
    box.setAttribute("aria-label", `Tengo ${piece.item} (${piece.slot})`);
    box.checked = acquired.has(key);
    box.addEventListener("change", () => {
      if (box.checked) acquired.add(key);
      else acquired.delete(key);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...acquired]));
        persistent = true;
      } catch {
        persistent = false;
      }
      updateCount();
    });
    list.append(row);
  }
  updateCount();
}

function renderDetail(cls, spec, talents) {
  selected = { cls, spec };
  showView("detail");
  $("#back-class").href = `#${cls.key}`;
  $("#back-class").textContent = `← Especializaciones de ${cls.name}`;
  const specRanking = ["tank", "healing", "dps"].find((ranking) => rankForSpec(spec, ranking, cls)) || "dps";
  currentRanking = specRanking;
  const crest = $("#hero-crest");
  crest.src = `assets/class%20crest/${crestFiles[cls.key]}.png`;
  crest.alt = `Escudo de ${cls.name}`;
  $("#hero-icon").style.setProperty("--class-color", `#${cls.color}`);
  $("#hero").style.setProperty("--class-color", `#${cls.color}`);
  $("#hero-class").textContent = cls.name.toLocaleUpperCase("es");
  $("#hero-title").textContent = spec.name;
  $("#hero-subtitle").textContent = `Equipo y talentos de ${cls.name} · ${spec.name}`;
  const rank = rankForSpec(spec, specRanking, cls);
  $("#hero-metric-label").textContent = { dps: "DAÑO POR SEGUNDO", healing: "SANACIÓN POR SEGUNDO", tank: "AMENAZA POR SEGUNDO" }[specRanking];
  $("#hero-metric-source").textContent = { dps: "RANKING DPS", healing: "RANKING HPS", tank: "RANKING TPS" }[specRanking];
  $("#hero-dps").textContent = rank ? Math.round(rank[{ dps: "dps", healing: "hps", tank: "tps" }[specRanking]]).toLocaleString("es-UY") : "Sin dato";
  const path = `#${cls.key}/${slug(spec.name)}`;
  $("#gear-link").href = `${path}/alltime`;
  $("#talent-link").href = `${path}/talentos`;
  $(".spec-nav [aria-current]")?.removeAttribute("aria-current");
  $(talents ? "#talent-link" : "#gear-link").setAttribute("aria-current", "page");
  $(".gear-panel").classList.toggle("hidden", talents);
  $("#talent-panel").classList.toggle("hidden", !talents);
  if (talents) renderTalents(cls, spec);
  else renderGear(cls, spec);
  renderRanking();
}

function handleRoute() {
  const route = location.hash.slice(1).split("/");
  const sameSpec = selected && route[0] === selected.cls.key && route[1] === slug(selected.spec.name);
  if (!sameSpec) window.scrollTo(0, 0);
  if (route[0] === "progreso") return renderRaids();
  if (route[0] === "home" || !route[0]) return renderHome();
  const cls = data.classes.find((entry) => entry.key === route[0]);
  if (cls && !route[1]) return renderClassSelection(cls);
  if (route.length < 2) return renderHome();
  const spec = cls?.specs.find((entry) => slug(entry.name) === route[1]);
  if (!cls || !spec) return renderHome();
  renderDetail(cls, spec, route[2] === "talentos");
  if (sameSpec && window.matchMedia("(max-width: 880px)").matches) $(".spec-nav").scrollIntoView();
}

async function init() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error("No se pudieron leer las listas locales.");
    data = await response.json();
    catalog = await fetch("./assets/items.json").then(res => res.json()).catch(() => catalog);
    document.querySelectorAll(".ranking-tab").forEach((tab) => tab.addEventListener("click", () => setRanking(tab.dataset.ranking)));
    handleRoute();
    window.addEventListener("hashchange", handleRoute);
  } catch (error) {
    document.querySelector("main").innerHTML = `<div class="welcome"><div class="eyebrow">COMPENDIO</div><h1>No pudimos cargar las listas</h1><p>${error.message}</p></div>`;
  }
}
init();
