# MegaClipboard

Herramienta web de Mega24 para cargar viajes de reparto y copiar cada destino junto con su patente.

## Cómo se usa

1. Escribí la patente.
2. Pegá los destinos, uno por línea, y tocá **Cargar destinos**.
3. Tocá **Copiar siguiente**, o el destino que necesites. Con Enter seguís con el próximo.
4. Cuando termines, pasá el viaje al historial.

## Qué incluye

- Varios viajes en curso, con avance y opción de deshacer
- Formato de copiado configurable
- Extracción de dirección y localidad en listas con formato `código - CLIENTE CALLE - número - piso - depto - localidad`
- Lo mismo en listas con etiquetas `Provincia: … Direccion: … Localidad: …`, con aviso si traen errores de Excel
- Avisos de patente faltante, con formato no reconocido o cargada en 2 viajes, y de destinos repetidos
- Historial con búsqueda por patente, cliente y fecha
- Clientes frecuentes, con aviso de nombres parecidos
- Respaldo: descarga y restauración en un archivo JSON

## Cómo abrirla

No necesita instalación ni compilación. Abrí `index.html` en el navegador o subí la carpeta a un servidor web. Usá HTTPS: el navegador puede limitar el copiado en sitios HTTP.

La tipografía Montserrat se carga desde Google Fonts. Sin conexión se usa Arial.

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Estructura de la página |
| `styles.css` | Estilos, con modo claro y oscuro |
| `script.js` | Funcionamiento |
| `assets/mega24-logo.png` | Logo |

## Datos

Los viajes, el historial y los clientes se guardan en el navegador de cada persona (`localStorage`, clave `megaclipboard.v1`). La aplicación no los envía a ningún servidor.

Los respaldos contienen patentes y clientes. No los subas al repositorio.
