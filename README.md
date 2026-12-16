# Forever BiS

Sitio estático en español con rankings DPS, HPS y TPS y listas BiS de WoW Forever. La fuente de los rankings, las listas y los colores de clase es `database.xlsx`, ubicado en la raíz del proyecto.

## Abrir el sitio

Desde esta carpeta, inicia un servidor local con `python3 -m http.server 8000` y abre `http://localhost:8000`.

## Publicar en GitHub Pages

El flujo de GitHub Actions en `.github/workflows/pages.yml` publica automáticamente el sitio al subir cambios a la rama `main`. En GitHub, configura **Settings → Pages → Build and deployment → Source: GitHub Actions**. El repositorio versiona `data.json` para publicar el sitio. El archivo `database.xlsx` se guarda localmente y Git lo ignora.

## Actualizar los datos de las listas

Guarda los cambios en `database.xlsx` y ejecuta `python3 scripts/convert_workbook.py` desde la raíz del proyecto. El script regenera `data.json` con los rankings, las listas, los colores y los enlaces a Wowhead. Cuando una pieza carece de enlace en la planilla, el script genera un enlace de búsqueda por nombre en Wowhead. En GitHub Desktop, revisa el cambio de `data.json` antes de crear el commit.
