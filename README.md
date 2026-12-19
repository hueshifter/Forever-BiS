# Forever BiS

Sitio estático en español con rankings DPS, HPS y TPS y listas BiS de WoW Forever. La fuente de los rankings, las listas y los colores de clase es `database.xlsx`, ubicado en la raíz del proyecto.

## Abrir el sitio

Desde esta carpeta, inicia un servidor local con `python3 -m http.server 8000` y abre `http://localhost:8000`.

## Publicar en GitHub Pages

El flujo de GitHub Actions en `.github/workflows/pages.yml` publica automáticamente el sitio al subir cambios a la rama `main`. En GitHub, configura **Settings → Pages → Build and deployment → Source: GitHub Actions**. El repositorio versiona `data.json` para publicar el sitio. El archivo `database.xlsx` se guarda localmente y Git lo ignora.

## Actualizar el progreso de bandas

En la hoja `Raid history` de `database.xlsx`, edita la columna `estado` de la tabla `Progreso`. Escribe como texto la cantidad de jefes derrotados y el total, por ejemplo `3/7`. Si la planilla lo interpreta como fecha, antepone un apóstrofo (`'3/7`). Para agregar una banda, amplía la tabla con una fila y escribe el nombre en la primera columna.

Guarda la planilla, ejecuta `python3 scripts/convert_workbook.py` y revisa `/#progreso`. Publica el cambio de `data.json` para que toda la hermandad vea el mismo avance. La tabla de asistencia queda fuera de la exportación.

Las imágenes de las bandas provienen del kit de fans de Blizzard (Rocanegra) y del [anuncio de bandas de WoW Forever](https://worldofwarcraft.blizzard.com/en-us/news/24320506/). Las bandas sin imagen en `RAID_IMAGES` usan el portal clásico.

## Actualizar los datos de las listas

Guarda los cambios en `database.xlsx` y ejecuta `python3 scripts/convert_workbook.py` desde la raíz del proyecto. El script regenera `data.json` con los rankings, las listas, los colores y los enlaces a Wowhead. Cuando una pieza carece de enlace en la planilla, el script genera un enlace de búsqueda por nombre en Wowhead. En GitHub Desktop, revisa el cambio de `data.json` antes de crear el commit.
