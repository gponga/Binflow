# Changelog

## 2.6.0 — 2026-11-30
- Tras «Actualizar plugin», botón «Recargar panel» para ver la versión nueva sin cerrar Premiere; si la actualización cambia el registro del panel, avisa de que hay que reiniciar Premiere.
- Las máscaras (`.prm`, `.prmf`, `.mask`) ya no van a `_No usados`: se mueven a `Mascaras` (con confirmación y Deshacer).
- (Incluye lo de 2.5.1: cabecera con el nombre y la versión en amarillo y línea separadora.)
- Nueva estructura: la carpeta del trabajo queda con solo `_Final` y `Proyecto`. Dentro de `Proyecto/`: el `.prproj`, `LOG/` y `_Assets/<categorías>`. La carpeta de assets pasa de «01 Assets» a **`_Assets`** (el valor guardado antiguo se sustituye; un nombre propio se respeta).
- Si el `.prproj` está dentro de `Proyecto/`, BinFlow trabaja desde la carpeta superior. Si está suelto, no se mueve (Premiere lo tiene abierto) y se avisa del «Guardar como».
- Proyectos ya organizados con la estructura antigua (`01 Assets` en la raíz, o `Proyecto/01 Assets`): se respetan y no se migran solos. Deshacer y Recuperar funcionan con todas las estructuras.
- Lo que Premiere crea junto al proyecto no se toca: carpetas «Adobe Premiere Pro …» (Auto-Save, Previews, Captured…), copias automáticas sueltas y archivos `.pek`, `.cfa`, `.ims`, `.bak`, `.prlock`, `.lock`.
- Proxies: viajan con su vídeo original, a su misma carpeta, y se vuelven a adjuntar; nunca se mueven por separado. Deshacer devuelve los dos.
- LUT: van a `LUT`, salvo los que el proyecto guardado menciona (Lumetri guarda la ruta dentro del `.prproj`), que se quedan donde están.
- Nuevas pruebas: estructura nueva y antiguas, archivos de Premiere, proxies, LUT y máscaras (216 en total).

## 2.5.1 — 2026-11-30
- Cabecera del panel: el nombre y la versión de BinFlow salen en amarillo, con una línea separadora debajo.

## 2.5.0 — 2026-11-24
- Botón «Actualizar plugin»: BinFlow avisa cuando hay una versión nueva y se actualiza con un clic.
- Antes de actualizar se guarda una copia de la versión actual; si algo falla, vuelve a la anterior sola.
- Solo avisa cuando de verdad hay una versión nueva; si estás al día o no hay internet, no muestra nada.
- Los gráficos de Adobe (`.aegraphic`, `.mogrt`, `.aep`, `.aet`, `.prgraphic`, `.c4d`) se mueven a su carpeta como el resto; antes de organizar avisa de cuáles quedarán sin conexión en Premiere, y el informe lista de dónde a dónde se movieron. Hay un interruptor en Ajustes.
- Nuevo identificador del panel: `com.binflow.organizer` (antes `com.gponga.organizer`). El instalador ofrece apartar la versión antigua. Marca neutra «BinFlow».
- Las descargas de Releases de GitHub se aceptan solo como redirección desde `github.com/gponga/Binflow/releases/download/`.

## 2.4.1 — 2026-11-24
- Los gráficos de Adobe se mueven con el resto de archivos y se avisa de cuáles quedan sin conexión.
- Nuevo interruptor en Ajustes para mover o no los gráficos de Adobe.

## 2.4.0 — 2026-11-24
- Interfaz nueva: un solo flujo, claro y oscuro según Premiere; cada problema tiene su pantalla con el porqué y qué hacer.
- Arreglo de la carga del panel en Premiere 2027.
- Instalador más seguro: comprueba la copia antes de sustituir la versión anterior.
