# Forever BiS

Sitio estático en español con rankings DPS, HPS y TPS y listas BiS de WoW Forever. Los datos locales se generan desde una exportación de [Hueshifter's Bis list en Google Sheets](https://docs.google.com/spreadsheets/d/1ZMOr2t4dz8_riRM-9QAYXvviY11Wc3bH82tKmhjQTM8/edit?gid=1827571729#gid=1827571729), guardada como `google-sheet.xlsx`. Los colores de clase se extraen de los encabezados con estilo de color y se aplican a las tarjetas, rankings y fichas.

## Abrir el sitio

Desde esta carpeta, inicia un servidor local con `python3 -m http.server 8000` y abre `http://localhost:8000`.

## Publicar en GitHub Pages

El flujo de GitHub Actions en `.github/workflows/pages.yml` publica automáticamente el sitio al subir cambios a la rama `main`. En GitHub, configura **Settings → Pages → Build and deployment → Source: GitHub Actions**. El sitio publicado incluye solo los archivos necesarios para la web; las exportaciones de las planillas quedan fuera del repositorio.

## Actualizar los datos de las listas

Para actualizar los datos, descarga la hoja enlazada como Microsoft Excel (`.xlsx`), reemplaza `google-sheet.xlsx` y ejecuta `python3 scripts/convert_workbook.py`. El sitio usa `data.json` para los rankings, las listas y los enlaces Wowhead asociados a cada objeto. Los nombres, atributos y tooltips se consultan desde Wowhead; el sitio suma en la gráfica únicamente los atributos publicados por Wowhead. Si no hay conexión o Wowhead no publica datos para un objeto, se muestra el enlace a su ficha.
