# Cómo funciona BinFlow

BinFlow lee el proyecto abierto en Premiere, calcula un plan y te lo enseña **antes** de tocar nada. Solo cambia algo cuando confirmas.

## Modos (Ajustes)

| Modo | Qué hace |
|---|---|
| Bins y archivos (recomendado) | Premiere y el disco quedan con la misma estructura. |
| Solo bins en Premiere | No se mueve ningún archivo del disco. |
| Solo archivos del disco | Se re-enlazan en Premiere; los bins no cambian. |

«Solo ver qué hay (no cambia nada)» analiza y enseña el plan sin ejecutarlo.

## Cómo queda la carpeta del trabajo (v2.6.0)

```
<trabajo>/
├─ _Final/           lo pones tú; BinFlow no la toca ni la crea
└─ Proyecto/
   ├─ <proyecto>.prproj
   ├─ LOG/           sesiones de Deshacer e informes
   └─ _Assets/       _Secuencias, Videos, Music & SFX, Images, VFX & Motion, Mascaras, Docs, LUT, Z_Others, _No usados
```

- Lo ideal es guardar el `.prproj` **dentro de `Proyecto/`** («Guardar como»). Entonces BinFlow trabaja desde la carpeta superior (la que tiene `_Final` y `Proyecto`) y la raíz queda solo con esas dos carpetas.
- Si el `.prproj` está suelto fuera de `Proyecto/`, BinFlow **no lo mueve** (Premiere lo tiene abierto): organiza igual dentro de `Proyecto/_Assets` y te avisa. Cuando acabes, haz «Guardar como» dentro de `Proyecto/`.
- **Proyectos ya organizados con la estructura antigua** (`01 Assets` en la raíz, o `Proyecto/01 Assets` de la primera 2.6): se respetan tal cual y no se migran solos. Deshacer y Recuperar funcionan con todas las estructuras.

## Plantillas

La plantilla define las carpetas (`Videos`, `Music & SFX`, `Images`, `VFX & Motion`, `Mascaras`, `Docs`, `Z_Others`…) y qué extensiones van a cada una. Hay varias (Estándar, Documental, YouTube/Reel, Publicidad, Ficción, Personalizado) y la personalizada se puede editar y exportar desde Ajustes. Las secuencias van siempre a `_Secuencias`. La carpeta de assets se llama `_Assets` por defecto (se puede cambiar en Ajustes). Si tenías guardado el valor antiguo `01 Assets`, el panel pasa a `_Assets`; los proyectos que ya tienen `01 Assets` en disco siguen usándolo.

## Reglas principales

1. **Nada se pierde.** Todo archivo de la carpeta del proyecto se conserva, aunque el proyecto no lo use.
2. **Sin uso, pero a mano.** Los archivos sin uso se quedan junto a su versión usada (por ejemplo `logo.psd` junto a `logo.png`) o van a `_No usados/<categoría>/`. El panel genera un PDF con la lista.
3. **Regla de la mayoría (80 %).** Si un bin tiene al menos un 80 % de un mismo tipo, se conserva entero (por ejemplo `Videos/Brutos/…`) en vez de repartirse.
4. **Medios fuera del proyecto.** Los archivos que están fuera de la carpeta del proyecto (disco externo, otro volumen) se **copian** dentro; los que ya están dentro se **mueven**.
5. **Gráficos de Adobe** (`.aegraphic`, `.mogrt`, `.aep`, `.aet`, `.prgraphic`, `.c4d`): se mueven a su carpeta. Premiere los marcará sin conexión; hay que re-enlazarlos a mano. El panel avisa antes y el informe lista de dónde a dónde se movieron. Se puede desactivar en Ajustes.
6. **No toca** lo que Premiere crea junto al proyecto: carpetas que empiezan por «Adobe Premiere Pro » (`Auto-Save`, `Audio Previews`, `Video Previews`, `Captured Audio`, `Captured Video`, `Preview Files`…), `Media Cache`, `Peak Files`, copias automáticas sueltas (`Proyecto-AAAA-MM-DD_HH-MM-SS.prproj`) y los archivos `.pek`, `.cfa`, `.ims`, `.prv`, `.mcdb`, `.pkf`, `.bak`, `.prlock` y `.lock`. Tampoco `LOG`, `_Final`, `_Finales`, `_Previo`, `Exportaciones`. Ni se mueven, ni se copian, ni cuentan como «no usados».
7. **Proxies con su original.** Si un medio tiene proxy adjunto, el proxy va a la misma carpeta que el original (se mueve si está dentro, se copia si está fuera) y se vuelve a adjuntar. Si el proxy no se puede mover (carpeta protegida o falla), el original tampoco se mueve: nunca quedan separados. Deshacer devuelve los dos.
8. **LUT** (`.cube`, `.look`, `.3dl`, `.lut`, `.itx`, `.csp`, `.mga`, `.m3d`): van a `Proyecto/_Assets/LUT`, **salvo** los que el proyecto guardado menciona (Lumetri guarda la ruta del LUT dentro del `.prproj`): esos se quedan donde están. Si BinFlow no puede leer el proyecto guardado, no mueve ningún LUT. Guarda el proyecto antes de organizar.
9. **Máscaras** (`.prm`, `.prmf`, `.mask`): las carga un efecto, no son ítems del panel; nunca van a `_No usados`, se mueven a `Mascaras` (con confirmación).
10. **Nunca pisa.** Si hay un nombre repetido, no sobrescribe: renombra o lo deja como incidencia.

## Deshacer, cancelar y recuperar

- Cada organización guarda una sesión con lo que ha movido (en `Proyecto/LOG`, junto al `.prproj`). **Deshacer** la revierte.
- **Cancelar** durante la ejecución detiene el proceso y deja lo hecho de forma deshacible.
- Si Premiere o el panel se cierran a mitad, al volver puedes **recuperar** la organización interrumpida.

## Informes

Cada organización escribe un informe (HTML y JSON) en la carpeta `LOG`, con lo que se movió, lo que se copió, las incidencias y los gráficos que quedaron sin conexión.

## Actualizar

Al instalar una versión nueva, la pantalla final ofrece **Recargar panel**: BinFlow vuelve a cargarse sin cerrar Premiere. Si la actualización cambia algo del registro del panel (manifest), o si tras recargar sigue cargada la versión anterior, BinFlow pide **reiniciar Premiere**. La recarga no se ha podido probar en un Premiere real.

## Límites conocidos

- **Solo macOS** (el instalador y el actualizador usan herramientas del sistema).
- **Sin probar en Premiere real** (ver README).
- El panel no está firmado: necesita el «modo desarrollador» de Adobe (lo activa el instalador).
- Los ajustes se guardan en el almacenamiento local del panel; al cambiar de identificador (`com.gponga.organizer` → `com.binflow.organizer`) pueden no conservarse y habría que volver a elegir plantilla y modo.
- Adjuntar proxies y re-enlazar LUT dependen de funciones de Premiere (`attachProxy`) que no se han podido probar en un Premiere real.
