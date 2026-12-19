# Forever BiS

Sitio estático en español con rankings DPS, HPS y TPS y listas BiS de WoW Forever. La fuente de los rankings, las listas y los colores de clase es `database.xlsx`, ubicado en la raíz del proyecto.

## Abrir el sitio

Desde esta carpeta, inicia un servidor local con `python3 -m http.server 8000` y abre `http://localhost:8000`.

## Publicar en GitHub Pages

El flujo de GitHub Actions en `.github/workflows/pages.yml` publica automáticamente el sitio al subir cambios a la rama `main`. En GitHub, configura **Settings → Pages → Build and deployment → Source: GitHub Actions**. El repositorio versiona `data.json` para publicar el sitio. El archivo `database.xlsx` se guarda localmente y Git lo ignora.

## Cambiar una build de talentos

1. Abre la especialización en la armería y entra en **Talentos → Ajustar puntos**.
2. Usa **Quitar** o **Sumar** y pulsa los talentos. Con **Vaciar** puedes empezar de cero y con **Restaurar** recuperas la build publicada.
3. Pulsa **Copiar código** antes de salir. Los cambios en el navegador son temporales.
4. En [talentos.json](talentos.json), busca la clase y la especialización. Reemplaza solo el código entre comillas. Por ejemplo, en `paladin`, la [build de Retribución de MythicSim](https://mythicsim.com/wow-forever/builds/8481345d-3cf4-4dca-aece-7c1f74359177?scenario=st-240-v1) tiene 12/8/31 puntos y su entrada es `"Retribucion": "050050002-503-05233301001301351"`.
5. Guarda, recarga la página y revisa los puntos. Publica el cambio de `talentos.json` con GitHub Desktop. Este archivo es independiente de Excel.

Cada cifra representa el rango de un talento, de izquierda a derecha y de arriba abajo. Los guiones separan las ramas y se pueden omitir los ceros finales de cada rama. Conserva los nombres de especialización tal como aparecen en `data.json`. Para comprobar la sintaxis, ejecuta `python3 -m json.tool talentos.json`.

Las distribuciones iniciales y la posición de los talentos provienen de [MythicSim Forever](https://mythicsim.com/wow-forever/sim) para el cliente 70707. Son puntos de partida y no recalculan los rankings. El catálogo técnico en `assets/arboles.json` usa los nombres e iconos de [Wowhead Forever](https://www.wowhead.com/forever/talent-calc) en español. Las fichas enlazan al hechizo base. El rango elegido aparece sobre el icono.

## Actualizar el progreso de bandas

En la hoja `Raid history` de `database.xlsx`, edita la columna `estado` de la tabla `Progreso`. Escribe como texto la cantidad de jefes derrotados y el total, por ejemplo `3/7`. Si la planilla lo interpreta como fecha, antepone un apóstrofo (`'3/7`). Para agregar una banda, amplía la tabla con una fila y escribe el nombre en la primera columna.

Guarda la planilla, ejecuta `python3 scripts/convert_workbook.py` y revisa `/#progreso`. Publica el cambio de `data.json` para que toda la hermandad vea el mismo avance. La tabla de asistencia queda fuera de la exportación.

Las imágenes de las bandas provienen del kit de fans de Blizzard (Rocanegra) y del [anuncio de bandas de WoW Forever](https://worldofwarcraft.blizzard.com/en-us/news/24320506/). Las bandas sin imagen en `RAID_IMAGES` usan el portal clásico.

## Actualizar los datos de las listas

En cada hoja de clase, escribe el encantamiento junto al objeto y su origen, en la columna `Encantamiento` de la especialización correspondiente. Las columnas son D, G y J, más M para la cuarta especialización de Paladín. Deja la celda vacía cuando no haya recomendación.

Guarda los cambios en `database.xlsx` y ejecuta `python3 scripts/convert_workbook.py` desde la raíz del proyecto. El script regenera `data.json` con los rankings, las listas, los colores y los enlaces a Wowhead. Cuando una pieza carece de enlace en la planilla, el script genera un enlace de búsqueda por nombre en Wowhead. En GitHub Desktop, revisa el cambio de `data.json` antes de crear el commit.
