# Repository Guidelines

## Project Structure

Forever BiS is a Spanish-language static site for WoW Forever rankings and best-in-slot gear lists. Root-level `index.html` defines the page, and `app.js` loads `data.json`, renders rankings and gear, and integrates Wowhead tooltips. The browser loads `styles.css` first, then `class-selection.css`. Keep images in `assets/` and class icons in `assets/class crest/`.

## Local Development and Data Updates

Run commands from the repository root. The site needs no build step or package installation.

- `python3 -m http.server 8000 --bind 127.0.0.1` serves the site at `http://127.0.0.1:8000/`. Use HTTP so the browser can fetch `data.json`.
- `python3 scripts/convert_workbook.py` regenerates `data.json` from the local, Git-ignored `database.xlsx`. A fresh clone includes the JSON and can run without the workbook.
- `python3 -m json.tool data.json` prints formatted JSON for inspection and reports syntax errors.

Edit rankings and gear in the workbook. Review and commit the generated JSON. Preserve the order of duplicate specializations on the `HOME` sheet. The converter assigns the first `Sagrado` row to Priest and the second to Paladin.

## Coding Style and Naming

Use two spaces in HTML and JavaScript. Follow the existing JavaScript style with double quotes, semicolons, camelCase functions, and uppercase constants such as `DATA_URL`. Use four spaces and snake_case in Python. Keep CSS selectors in kebab-case and user-facing instructions in Spanish. No formatter or linter is configured.

## Testing Guidelines

There is no automated test suite or coverage threshold. Check desktop and mobile layouts manually. Switch among DPS, HPS, and TPS, open a specialization from both the rankings and class grid, verify gear links and tooltips, and return via HOME. For data changes, compare affected scores and items with the workbook.

## Commits and Pull Requests

Follow the common short, imperative commit style, such as `Update main logo`. In pull requests, summarize the change, link related issues, describe manual checks, and include screenshots for visual changes.

Pushes to `main` deploy to GitHub Pages. Add any new root-level runtime files to the copy step in `.github/workflows/pages.yml`. The workflow already copies all of `assets/`.
