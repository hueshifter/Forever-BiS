import json
from pathlib import Path
import posixpath
import re
from urllib.parse import quote
import zipfile
import xml.etree.ElementTree as ET

PROJECT_ROOT = Path(__file__).resolve().parents[1]
BOOK = PROJECT_ROOT / "database.xlsx"
NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}


def workbook_path(target):
    # XLSX editors can store paths relative to xl/workbook.xml or to the package root.
    return posixpath.normpath(posixpath.join("xl", target)).lstrip("/")


def read_raid_progress(archive, targets, rows):
    for target in targets:
        path = posixpath.normpath(posixpath.join("xl/worksheets", target)).lstrip("/")
        table = ET.fromstring(archive.read(path))
        if table.get("displayName", "").casefold() != "progreso":
            continue

        # Only the two columns inside Progreso belong on the public site.
        columns = table.findall("m:tableColumns/m:tableColumn", NS)
        if len(columns) != 2 or columns[1].get("name", "").strip().casefold() != "estado":
            raise ValueError("Progreso debe tener dos columnas: nombre de la banda y estado.")
        name_col, first, status_col, last = re.fullmatch(r"([A-Z]+)(\d+):([A-Z]+)(\d+)", table.attrib["ref"]).groups()
        last_row = int(last) - int(table.get("totalsRowCount", 0))
        raids = []
        for number in range(int(first) + 1, last_row + 1):
            row = rows.get(number, {})
            name = (row.get(name_col) or "").strip()
            status = (row.get(status_col) or "").strip()
            if not name and not status:
                continue
            match = re.fullmatch(r"(\d+)\s*/\s*(\d+)", status)
            if not name or not match:
                raise ValueError(f"Progreso, fila {number}: se esperaba una banda y un estado como 3/7.")
            defeated, total = map(int, match.groups())
            if total == 0 or defeated > total:
                raise ValueError(f"Progreso, fila {number}: estado inválido ({status}).")
            raids.append({"name": name, "defeated": defeated, "total": total})
        return raids
    raise ValueError("Falta la tabla Progreso en Raid history.")


def workbook_sheets():
    archive = zipfile.ZipFile(BOOK)
    strings_root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
    strings = ["".join(node.itertext()) for node in strings_root]
    workbook = ET.fromstring(archive.read("xl/workbook.xml"))
    relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    targets = {node.attrib["Id"]: node.attrib["Target"] for node in relationships}
    sheets = {}
    raids = None
    for sheet in workbook.find("m:sheets", NS):
        target = targets[sheet.attrib[f"{{{NS['r']}}}id"]]
        sheet_path = workbook_path(target)
        root = ET.fromstring(archive.read(sheet_path))
        rel_path = "xl/worksheets/_rels/" + target.split("/")[-1] + ".rels"
        rels = ET.fromstring(archive.read(rel_path)) if rel_path in archive.namelist() else None
        rel_targets = {node.attrib["Id"]: node.attrib["Target"] for node in rels} if rels is not None else {}
        links = {}
        for hyperlink in root.findall("m:hyperlinks/m:hyperlink", NS):
            rel_id = hyperlink.attrib.get(f"{{{NS['r']}}}id")
            if rel_id and rel_id in rel_targets:
                links[hyperlink.attrib["ref"]] = rel_targets[rel_id]
        rows = {}
        for row in root.findall(".//m:sheetData/m:row", NS):
            values = {}
            for cell in row.findall("m:c", NS):
                address = cell.attrib["r"]
                column = "".join(char for char in address if char.isalpha())
                value = cell.find("m:v", NS)
                if value is not None:
                    values[column] = strings[int(value.text)] if cell.attrib.get("t") == "s" else value.text
                if address in links:
                    values[column + "_url"] = links[address]
            rows[int(row.attrib["r"])] = values
        sheets[sheet.attrib["name"]] = list(rows.values())
        if sheet.attrib["name"].casefold() == "raid history":
            tables = root.findall("m:tableParts/m:tablePart", NS)
            paths = [rel_targets[part.attrib[f"{{{NS['r']}}}id"]] for part in tables]
            raids = read_raid_progress(archive, paths, rows)
    if raids is None:
        raise ValueError("Falta la hoja Raid history.")
    return sheets, raids


def build_class(name, sheet, key):
    rows = SHEETS[sheet]
    specs = []
    for column, title in rows[0].items():
        if column == "A" or not title.strip():
            continue
        source_column = chr(ord(column) + 1)
        enchant_column = chr(ord(column) + 2)
        has_enchants = rows[1].get(enchant_column, "").strip().casefold() in {"encantamiento", "enchantment"}
        items = []
        for row in rows[2:]:
            slot, item = row.get("A", "").strip(), row.get(column, "").strip()
            if slot and item:
                items.append({
                    "slot": slot,
                    "item": item,
                    "source": row.get(source_column, "").strip(),
                    "enchantment": row.get(enchant_column, "").strip() if has_enchants else "",
                    "url": row.get(column + "_url", "") or ("https://www.wowhead.com/search?q=" + quote(item.strip())),
                    "id": int(match.group(1)) if (match := re.search(r"item=(\d+)", row.get(column + "_url", ""))) else None,
                })
        if items:
            specs.append({"name": title.strip(), "items": items})
    return {"name": name, "key": key, "color": class_colors[sheet], "specs": specs}


def read_class_colors():
    archive = zipfile.ZipFile(BOOK)
    workbook = ET.fromstring(archive.read("xl/workbook.xml"))
    relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
    targets = {node.attrib["Id"]: node.attrib["Target"] for node in relationships}
    sheets = {node.attrib["name"]: targets[node.attrib[f"{{{NS['r']}}}id"]] for node in workbook.find("m:sheets", NS)}
    styles = ET.fromstring(archive.read("xl/styles.xml"))
    xfs = styles.find("m:cellXfs", NS)
    fills = styles.find("m:fills", NS)
    colors = {}
    for name, path in sheets.items():
        if name not in {"Guerrero", "Paladin", "Cazador", "Chaman", "Mago", "Sacerdote", "Brujo", "Picaro"}:
            continue
        sheet = ET.fromstring(archive.read(workbook_path(path)))
        header = sheet.find(".//m:sheetData/m:row[@r='1']/m:c[@r='B1']", NS)
        xf = xfs[int(header.attrib.get("s", "0"))]
        fill = fills[int(xf.attrib.get("fillId", "0"))]
        color = fill.find("m:patternFill/m:fgColor", NS)
        if color is not None and "rgb" in color.attrib:
            colors[name] = color.attrib["rgb"][-6:].upper()
    return colors


SHEETS, raids = workbook_sheets()
class_colors = read_class_colors()
rankings = []
healing_rankings = []
tank_rankings = []
for row in SHEETS["HOME"][1:]:
    spec, dps = row.get("F", "").strip(), row.get("G", "").strip()
    if spec and dps:
        rankings.append({"spec": spec, "dps": float(dps)})
    spec, hps = row.get("I", "").strip(), row.get("J", "").strip()
    if spec and hps:
        healing_rankings.append({"spec": spec, "label": spec, "classKey": None, "hps": float(hps)})
    spec, tps = row.get("L", "").strip(), row.get("M", "").strip()
    if spec and tps:
        tank_rankings.append({"spec": spec, "label": spec, "classKey": None, "tps": float(tps)})

# HOME lists healing specs without a class column. Resolve duplicate spec names
# in worksheet order against the class roster (Holy is Priest first, Paladin second).
healing_classes = {"Sagrado": ["priest", "paladin"], "Disciplina": ["priest"], "Restauracion": ["shaman"]}
seen_healing_specs = {}
for rank in healing_rankings:
    candidates = healing_classes.get(rank["spec"], [])
    index = seen_healing_specs.get(rank["spec"], 0)
    seen_healing_specs[rank["spec"]] = index + 1
    if index < len(candidates):
        rank["classKey"] = candidates[index]

# Tank scores also omit their class in HOME. Match repeated Protection rows
# against the class order shown in the sheet (Warrior, then Paladin).
tank_classes = {"Proteccion": ["warrior", "paladin"]}
seen_tank_specs = {}
for rank in tank_rankings:
    candidates = tank_classes.get(rank["spec"], [])
    index = seen_tank_specs.get(rank["spec"], 0)
    seen_tank_specs[rank["spec"]] = index + 1
    if index < len(candidates):
        rank["classKey"] = candidates[index]

class_sources = [
    ("Guerrero", "Guerrero", "warrior"),
    ("Paladín", "Paladin", "paladin"),
    ("Cazador", "Cazador", "hunter"),
    ("Chamán", "Chaman", "shaman"),
    ("Mago", "Mago", "mage"),
    ("Sacerdote", "Sacerdote", "priest"),
    ("Brujo", "Brujo", "warlock"),
    ("Pícaro", "Picaro", "rogue"),
]
data = {
    "rankings": {"dps": rankings, "healing": healing_rankings, "tank": tank_rankings},
    "classes": [build_class(*entry) for entry in class_sources],
    "raids": raids,
}
with (PROJECT_ROOT / "data.json").open("w", encoding="utf-8") as output:
    json.dump(data, output, ensure_ascii=False, separators=(",", ":"))
print(f"Exportados {len(rankings)} rankings DPS, {len(healing_rankings)} rankings HPS, {len(tank_rankings)} rankings TPS, colores para {len(class_colors)} clases, {sum(len(c['specs']) for c in data['classes'])} listas y {len(raids)} bandas.")
