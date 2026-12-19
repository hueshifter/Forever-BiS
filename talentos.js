const TALENT_LIMIT = 51;
let talentData;

async function loadTalentFile(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.json();
}

function talentError(trees, ranks) {
  let total = 0;
  for (const [i, tree] of trees.entries()) {
    const branch = ranks[i];
    const rows = Array(7).fill(0);
    for (const [j, node] of tree.nodes.entries()) {
      const rank = branch[j];
      if (!rank) continue;
      if (rank > node.max) return `${node.name} admite hasta ${node.max} puntos.`;
      if (rows.slice(0, node.row).reduce((sum, value) => sum + value, 0) < node.row * 5) {
        return `${node.name} requiere ${node.row * 5} puntos en las filas anteriores de ${tree.name}.`;
      }
      const prerequisite = tree.nodes[node.requires];
      if (prerequisite && branch[node.requires] < prerequisite.max) {
        return `Para elegir ${node.name}, completa ${prerequisite.name}.`;
      }
      rows[node.row] += rank;
      total += rank;
    }
  }
  return total > TALENT_LIMIT ? "Quita un punto antes de asignar otro." : "";
}

function readTalentCode(trees, code) {
  if (typeof code !== "string" || !/[1-9]/.test(code) || !/^[0-9]*(-[0-9]*){0,2}$/.test(code)) return null;
  const parts = code.split("-");
  if (parts.some((part, i) => part.length > trees[i].nodes.length)) return null;
  const ranks = trees.map((tree, i) => tree.nodes.map((_, j) => Number(parts[i]?.[j] || 0)));
  return talentError(trees, ranks) ? null : ranks;
}

async function renderTalents(cls, spec) {
  const status = $("#talent-status");
  const grid = $("#talent-trees");
  const edit = $("#edit-talents");
  const tools = $("#talent-tools");
  const controls = $("#talent-controls");
  const code = $("#talent-code");
  const title = $("#talent-split");
  grid.replaceChildren();
  title.textContent = "Talentos";
  status.textContent = "Cargando talentos…";
  edit.hidden = true;
  tools.classList.add("hidden");
  controls.classList.add("hidden");

  let catalog, builds;
  try {
    talentData ||= Promise.all([loadTalentFile("./assets/arboles.json"), loadTalentFile("./talentos.json")]);
    [catalog, builds] = await talentData;
  } catch {
    talentData = null;
    status.textContent = "No se pudieron cargar los talentos. Revisa los archivos de talentos y recarga la página.";
    return;
  }
  if (selected?.spec !== spec) return;
  const trees = catalog[cls.key];
  if (!trees) {
    status.textContent = "Todavía no hay árboles para esta clase.";
    return;
  }
  const original = readTalentCode(trees, builds?.[cls.key]?.[spec.name]);
  const empty = trees.map(tree => tree.nodes.map(() => 0));
  let ranks = original || empty;
  let editing = false;
  let step = 1;
  const instructions = "Elige un talento. Copia el código antes de salir.";
  const fallback = original ? "" : "Build ausente o inválida en talentos.json. Puedes armar una desde cero.";

  function change(i, j) {
    const node = trees[i].nodes[j];
    const rank = ranks[i][j] + step;
    if (rank < 0 || rank > node.max) {
      status.textContent = `${node.name} · ${ranks[i][j]}/${node.max} · ${rank < 0 ? "Sin puntos para quitar." : "Rango máximo."}`;
      return;
    }
    const next = ranks.map(branch => [...branch]);
    next[i][j] = rank;
    const error = talentError(trees, next);
    if (error) {
      status.textContent = error;
      return;
    }
    ranks = next;
    updatePoints();
    status.textContent = `${node.name} · ${rank}/${node.max}`;
  }

  function updatePoints() {
    const totals = ranks.map(branch => branch.reduce((sum, value) => sum + value, 0));
    title.textContent = `Talentos · ${totals.join(" / ")}`;
    const left = TALENT_LIMIT - totals.reduce((a, b) => a + b);
    $("#points-left").textContent = left === 1 ? "1 disponible" : `${left} disponibles`;
    code.value = ranks.map(branch => branch.join("").replace(/0+$/, "")).join("-").replace(/-+$/, "");
    $("#copy-talents").disabled = !code.value;
    trees.forEach((tree, i) => {
      const section = grid.children[i];
      section.querySelector("strong").textContent = totals[i];
      section.querySelectorAll(".talent-node").forEach((element, j) => {
        const node = tree.nodes[j];
        const rank = ranks[i][j];
        element.classList.toggle("invested", rank > 0);
        element.classList.toggle("maxed", rank === node.max);
        element.querySelector("span").textContent = `${rank}/${node.max}`;
        const label = `${node.name} · ${rank} de ${node.max}`;
        element.setAttribute("aria-label", label);
        if (editing) element.title = label;
      });
    });
  }

  function drawTrees() {
    edit.hidden = false;
    edit.textContent = editing ? "Salir sin guardar" : "Ajustar puntos";
    edit.setAttribute("aria-expanded", String(editing));
    tools.classList.toggle("hidden", !editing);
    controls.classList.toggle("hidden", !editing);
    status.textContent = editing ? instructions : fallback;
    grid.replaceChildren();
    trees.forEach((tree, i) => {
      const section = document.createElement("section");
      section.className = "talent-tree";
      section.style.setProperty("--tree-art", `url("https://wow.zamimg.com/images/wow/talents/backgrounds/tbc/${tree.background}.jpg")`);
      section.innerHTML = '<h3><span></span><strong></strong></h3><div class="talent-branch"></div>';
      section.querySelector("span").textContent = tree.name;
      const branch = section.querySelector(".talent-branch");
      tree.nodes.forEach((node, j) => {
        const element = document.createElement(editing ? "button" : "a");
        element.className = "talent-node";
        element.style.gridArea = `${node.row + 1} / ${node.col + 1}`;
        if (editing) {
          element.onclick = () => change(i, j);
        } else {
          element.classList.add("wowhead-link");
          element.href = `https://www.wowhead.com/forever/es/spell=${node.spell}`;
          element.target = "_blank";
          element.rel = "noopener noreferrer";
        }
        const prerequisite = tree.nodes[node.requires];
        if (prerequisite) {
          element.classList.add(prerequisite.row === node.row ? "requires-left" : "requires-above");
          element.style.setProperty("--distance", node.row - prerequisite.row);
        }
        const icon = new Image();
        icon.alt = node.name;
        icon.src = `https://wow.zamimg.com/images/wow/icons/large/${node.icon}.jpg`;
        element.append(icon, document.createElement("span"));
        branch.append(element);
      });
      grid.append(section);
    });
    updatePoints();
  }

  function setStep(value) {
    step = value;
    $("#add-point").setAttribute("aria-pressed", String(step === 1));
    $("#remove-point").setAttribute("aria-pressed", String(step === -1));
  }
  edit.onclick = () => {
    editing = !editing;
    ranks = original || empty;
    setStep(1);
    drawTrees();
  };
  $("#add-point").onclick = () => setStep(1);
  $("#remove-point").onclick = () => setStep(-1);
  $("#clear-talents").onclick = () => {
    ranks = empty;
    setStep(1);
    updatePoints();
    status.textContent = instructions;
  };
  $("#restore-talents").disabled = !original;
  $("#restore-talents").onclick = () => {
    ranks = original;
    updatePoints();
    status.textContent = "Se restauró la build publicada.";
  };
  $("#copy-talents").onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.value);
      status.textContent = `Código copiado para ${cls.name} · ${spec.name}.`;
    } catch {
      code.select();
      status.textContent = "Copia el código seleccionado con la opción Copiar de tu dispositivo.";
    }
  };
  drawTrees();
}
