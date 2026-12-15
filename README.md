# Forever BiS

Sitio estático en español con rankings DPS y HPS y listas BiS de WoW Forever, preparado a partir de `sheet.xlsx`. Los colores de clase se extraen de los encabezados con estilo de color de esa planilla y se aplican a las tarjetas, rankings y fichas.

## Abrir el sitio

Desde esta carpeta, inicia un servidor local con `python3 -m http.server 8000` y abre `http://localhost:8000`.

## Publicar en GitHub Pages

El flujo de GitHub Actions en `.github/workflows/pages.yml` publica automáticamente el sitio al subir cambios a la rama `main`. En GitHub, configura **Settings → Pages → Build and deployment → Source: GitHub Actions**. El sitio publicado incluye solo los archivos necesarios para la web; la planilla fuente `sheet.xlsx` queda fuera del repositorio.

## Actualizar los datos de las listas

Al modificar la planilla, vuelve a exportar el contenido con `python3 scripts/convert_workbook.py`. El sitio usa `data.json` para los rankings, las listas y los enlaces Wowhead asociados a cada objeto. Los nombres, atributos y tooltips se consultan desde Wowhead; el sitio suma en la gráfica únicamente los atributos publicados por Wowhead. Si no hay conexión o Wowhead no publica datos para un objeto, se muestra el enlace a su ficha.
