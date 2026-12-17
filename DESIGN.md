---
name: MeriendaX
description: Merienda compartida del equipo, llevada como un talonario de comandas de copetín.
colors:
  ink: "#1e2a4a"
  ink-soft: "#2c3a60"
  ink-muted: "#5c6378"
  paper: "#f2eee4"
  sheet: "#ffffff"
  rule: "#ddd6c6"
  rule-soft: "#ebe6da"
  rule-strong: "#c9c1ae"
  carbon: "#c8102e"
  carbon-dark: "#a20d25"
  stamp-green: "#2e7d4f"
  ballpoint: "#3346c2"
  ballpoint-halo: "#c9cffa"
  graphite: "#6b7083"
  rail-line: "#6d7aa0"
  rail-text: "#cdd3e4"
  refund: "#2e6f8e"
  error-ink: "#8d0a20"
  error-wash: "#fbecee"
  error-line: "#edb9c1"
  success-ink: "#1f5a38"
  success-wash: "#e9f3ec"
  success-line: "#a9d0b6"
typography:
  display:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 5vw, 3.75rem)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Archivo, Segoe UI, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.06em"
  numeral:
    fontFamily: "Barlow Condensed, Archivo, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.1
    fontFeature: "tnum"
  mark:
    fontFamily: "Barlow Condensed, Archivo, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    letterSpacing: "0.04em"
    fontFeature: "tnum"
  stamp:
    fontFamily: "Barlow Condensed, Archivo, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.08em"
rounded:
  stamp: "4px"
  control: "6px"
  sheet: "8px"
  overlay: "10px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.carbon}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  button-primary-hover:
    backgroundColor: "{colors.carbon-dark}"
    textColor: "{colors.sheet}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  button-danger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.carbon-dark}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  button-compact:
    rounded: "{rounded.control}"
    padding: "5px 10px"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  card:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "24px"
  slip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "24px 18px 16px"
  badge-pending:
    textColor: "{colors.carbon}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "5px 8px 4px"
  badge-paid:
    textColor: "{colors.stamp-green}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "5px 8px 4px"
  badge-open:
    textColor: "{colors.ballpoint}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "5px 8px 4px"
  badge-cancelled:
    textColor: "{colors.graphite}"
    typography: "{typography.stamp}"
    rounded: "{rounded.stamp}"
    padding: "5px 8px 4px"
  rail:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    width: "15.5rem"
  rail-item-active:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  section-tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.sheet}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
  totals-strip:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "16px 20px"
---

# Design System: MeriendaX

## Overview

**Creative North Star: "El talonario de comandas"**

Cada pedido es una comanda numerada y la recepción es el talonario. La interfaz se lee como la libreta de un copetín: una barra azul tinta sostiene la navegación, el fondo es papel de comanda y el trabajo ocurre sobre hojas blancas con el borde superior troquelado, como recién arrancadas del block. Los estados no son pastillas de color sino sellos de goma estampados, ligeramente torcidos, en las tintas que un mostrador realmente usa: rojo carbónico para lo que falta pagar, verde sello para lo pagado, azul bolígrafo para lo escrito a mano (cantidades y montos que la persona carga).

La densidad es de herramienta de trabajo, no de panel de métricas: navegación, tablas y controles son estándar y legibles; el carácter vive en tres firmas (troquel, sello, numeración N.º 012) y en las cifras tabulares condensadas. El mundo rechaza el panel SaaS genérico de tarjetas iguales y métricas gigantes. La copia es voseo rioplatense/paraguayo, sin leyendas que expliquen lo evidente.

**Key Characteristics:**
- Barra lateral azul tinta sobre papel de comanda; hojas blancas encima.
- Borde superior troquelado en comandas, hojas de recepción y la tarjeta del tutorial.
- Sellos de estado rotados (-3deg) en Barlow Condensed mayúscula, con borde del color de la tinta.
- Numeración "N.º 012" en rojo carbónico, siempre con tres dígitos.
- Cifras tabulares en todo monto, cantidad y fecha; totales en Barlow Condensed.
- Movimiento físico y breve (la comanda baja, el sello se estampa, el total late), todo apagado bajo prefers-reduced-motion.

## Colors

Tres tintas de mostrador sobre papel y azul tinta; cada tinta tiene un significado y no se usa por decoración.

### Primary
- **Rojo carbónico** (carbon): la acción principal de cada pantalla (botón primario), el sello PENDIENTE/PARCIAL, la numeración N.º, el saldo adeudado y el contador del tutorial. Su versión **Rojo carbónico profundo** (carbon-dark) es el hover del primario y el texto de la acción peligrosa.

### Secondary
- **Verde sello** (stamp-green): exclusivamente lo saldado: sello PAGADO o CERRADO y la barra de progreso de entrega.

### Tertiary
- **Azul bolígrafo** (ballpoint): lo escrito por la persona: cantidades ("2 ×"), el total en vivo del editor, el nombre del artículo con cantidad, enlaces, el anillo de foco y el sello de recepción ABIERTA. **Halo bolígrafo** (ballpoint-halo) es el contorno de foco de los campos y el aro de la comanda recién guardada.

### Neutral
- **Azul tinta** (ink): fondo de la barra de navegación, todo el texto principal, los bordes de botones secundarios y las reglas gruesas (2px) bajo encabezados de tabla y pestañas. **Tinta suave** (ink-soft) es el hover dentro de la barra.
- **Tinta apagada** (ink-muted): metadatos, etiquetas de totales, fechas y texto secundario.
- **Papel de comanda** (paper): fondo de la página y de los bloques incrustados (formulario de pago, progreso de entrega, placeholder sin foto).
- **Hoja** (sheet): superficie de trabajo: tarjetas, comandas, tira de totales, diálogos.
- **Regla** (rule), **regla suave** (rule-soft), **regla marcada** (rule-strong): bordes de hojas, separadores de filas y el trazo de campos y bordes discontinuos respectivamente.
- **Grafito** (graphite): sello neutro, CANCELADO (tachado) y lo que falta recibir en la entrega.
- **Línea de barra** (rail-line): bordes sobre la barra azul tinta (botón Menú). **Texto de barra** (rail-text): ítems inactivos y "Ver tutorial" sobre la barra.
- **Azul devolución** (refund): exclusivamente lo que hay que devolver (A devolver, sello A DEVOLVER). Separa la devolución del azul bolígrafo de lo escrito.
- **Avisos**: error en tinta, fondo y borde carbónicos apagados (error-ink, error-wash, error-line); éxito en los equivalentes del verde sello (success-ink, success-wash, success-line). Solo en las franjas de aviso.

### Named Rules
**The Three Inks Rule.** Rojo es deuda o acción principal, verde es saldado, azul bolígrafo es lo que escribió la persona y azul devolución lo que se le debe a la persona. Un color fuera de su significado (un monto pagado en rojo, una acción en verde) es un error.

**The No Fake Links Rule.** Las acciones son botones con caja (primario, secundario, peligroso o discreto); el texto azul subrayado queda solo para navegar a otra página (enlaces y "Volver a…"). En la barra tinta, las acciones de cuenta ("Salir", "No soy…", "Ver tutorial") son botones con borde de línea de barra.

**The One Red Button Rule.** Como máximo una acción primaria roja por grupo de acciones; las demás son secundarias (blanco con borde tinta) o peligrosas (blanco con texto carbónico profundo).

**The Glued Currency Rule.** "G." y la cifra van unidos por un espacio duro (`Money` y `money()` en app.js): el importe nunca se parte en dos líneas.

## Typography

**Display Font:** Archivo (con Segoe UI, system-ui)
**Body Font:** Archivo (con Segoe UI, system-ui)
**Label/Mono Font:** Barlow Condensed 700 (con Archivo) para números, marcas y sellos

**Character:** Archivo, grotesca sobria y ancha, lleva la interfaz; Barlow Condensed es la tipografía de imprenta del talonario: numeración, totales y sellos. Ambas autoalojadas en `web/static/fonts`.

### Hierarchy
- **Display** (700, clamp(2.5rem, 5vw, 3.75rem), 1.02): solo el titular de bienvenida de la pantalla de ingreso.
- **Headline** (700, 2rem, 1.15): h1 de página, nombre del local en la cabecera de recepción y en la recepción activa. Baja a 1.625rem bajo 700px.
- **Title** (700, 1.25rem, 1.3): h2 de secciones y tarjetas; h3 de comanda a 1.125rem.
- **Body** (400, 1rem, 1.5): texto corriente; párrafos de bienvenida acotados a 26rem.
- **Label** (600, 0.75rem, 0.06em, mayúscula): encabezados de tabla, cabecera de la lista de artículos y etiquetas de la tira de totales. Las etiquetas de formulario son 600 a 0.875rem en caja normal.
- **Numeral** (Barlow Condensed 700, 1.875rem, tabular): cifras de la tira de totales; 2rem para el total adeudado personal, 1.75rem para el total en vivo del editor, 1.25rem para totales de comanda.
- **Mark** (Barlow Condensed 700, 1.125rem, 0.04em): numeración "N.º 012" en rojo carbónico.
- **Stamp** (Barlow Condensed 700, 0.9375rem, 0.08em, mayúscula): texto de los sellos.

### Named Rules
**The Tabular Ledger Rule.** Toda cifra (montos en G., cantidades, fechas, paginación) usa números tabulares; los totales destacados van en Barlow Condensed. Una columna de montos que baila es un defecto.

**The Three-Digit Mark Rule.** La numeración de comandas y recepciones siempre se escribe "N.º " más el ID con tres dígitos (`%03d`). Las recepciones llevan delante su nombre: "Recepción N.º 001".

## Layout

Una retícula de dos columnas: barra fija de 15.5rem y una hoja de trabajo de hasta 80rem con margen lateral `clamp(1rem, 3vw, 3rem)` (respetando safe-area). El talonario es una grilla `auto-fill` de comandas de mínimo 18.5rem con huecos de 1.75rem vertical por 1.25rem horizontal. Las cabeceras de página y sección son filas flex con `space-between` que envuelven. Ritmo vertical en pasos de 4px: tarjetas separadas por 24px, secciones internas a 16px, encabezado de página a 28px.

Responsivo:
- **Bajo 900px** la barra se vuelve barra superior pegajosa con la marca a la izquierda y un botón "Menú" que abre la navegación como popover flotante azul tinta (radio overlay, sombra profunda, fondo velado). La cuenta pasa al pie del popover. La tira de totales pasa a 2×2, las grillas de acciones a una columna y la ilustración de bienvenida se oculta. El script mide la barra en `--rail-h` para el scroll-margin de los anclajes.
- **Bajo 700px** las pestañas de sección siguen en una sola fila sobre la regla tinta, con texto que puede partirse en dos renglones dentro de cada pestaña; si no entran, la fila se desplaza y la pestaña actual queda a la vista; el talonario y la tira de cobranzas pasan a una columna; las filas de artículos se reacomodan en grilla (foto, detalle con precio debajo, cantidad a la derecha); la barra de guardado del editor reparte sus botones a lo ancho; la tarjeta del tutorial se ancla abajo.

## Elevation & Depth

Profundidad de papel apilado: sombras cortas, frías, teñidas de tinta (rgb 30 42 74), que sugieren hojas apoyadas sobre la mesa, nunca tarjetas flotantes. La barra es plana; los bloques incrustados (formulario de pago, observación) son planos con borde discontinuo. Solo las superposiciones (menú móvil, tutorial, vista de foto) levantan una sombra profunda sobre un velo azul noche.

### Shadow Vocabulary
- **Hoja apoyada** (`0 1px 1px rgb(30 42 74 / .04), 0 8px 18px -14px rgb(30 42 74 / .35)`): tarjetas.
- **Comanda apoyada** (`0 1px 1px rgb(30 42 74 / .05), 0 10px 18px -14px rgb(30 42 74 / .4)`): comandas del talonario.
- **Canto de tecla** (`inset 0 -2px 0`, tinta al 16%, negro al 28% en el primario): el borde inferior de los botones, que desaparece al pulsar.
- **Superposición** (`0 18px 40px -12px rgb(14 20 38 / .6)` y `0 24px 48px -16px rgb(14 20 38 / .55)`): menú móvil y tarjeta del tutorial.

### Named Rules
**The Paper Stack Rule.** Una hoja apenas despega del papel; si una sombra se lee antes que el contenido, está mal. Las sombras grandes son solo para lo que se superpone a la página.

## Shapes

Esquinas apenas suavizadas (4px sellos y botones, 6px campos, 8px hojas, 10px superposiciones). La silueta propia es el **troquel**: el borde superior de comandas, hojas de recepción y tarjeta del tutorial es una fila de semicírculos recortados (radio 4–4.5px cada 14–16px) dibujada con un gradiente radial (más marcada en la hoja de recepción: radio 6px cada 18px), con las esquinas superiores rectas y solo las inferiores redondeadas. Los bordes discontinuos (1px dashed) marcan subdivisiones de una misma hoja: líneas de comanda, columnas de la tira de totales, bloques incrustados. Las reglas gruesas de 2px tinta cierran encabezados de tabla, la cabecera de artículos y la base de las pestañas.

## Components

### Buttons
Teclas de caja registradora: compactas y con canto.
- **Shape:** radio 4px, borde de 1px, peso 600 a 0.875rem, 8px 14px (unos 32px de alto); canto inferior interno de 2px.
- **Primary:** fondo rojo carbónico con borde carbónico profundo, texto blanco, canto oscuro; hover a carbónico profundo.
- **Secondary:** papel claro (#fffdf8) con borde y texto azul tinta; hover a papel.
- **Danger:** papel claro, borde carbónico al 55%, texto carbónico profundo, canto rosado; hover rosa pálido.
- **Link:** sin caja, texto azul bolígrafo subrayado (offset 3px).
- **Compact:** 5px 10px a 0.8125rem (unos 26px), para las acciones de cada comanda, paginación, tutorial y menú.
- **Hover / Focus / Active:** transición de 120ms; al pulsar baja 1px y pierde el canto; foco global con contorno de 3px azul bolígrafo a 2px de distancia.
- **Celular:** todo botón mide al menos 40px de alto; los de una ventana modal, 44px a 0.9375rem.
- **Disabled:** papel apagado (#ece8de), borde #d4cdbd, texto grafito, sin canto.

### Chips (sellos de estado)
- **Style:** Barlow Condensed 700 mayúscula, borde de 2px del color actual, radio 4px, fondo blanco al 60%, rotado -3deg.
- **State:** PENDIENTE y PARCIAL en carbónico (solo deuda); PAGADO en verde sello; CERRADA y COMPLETO en tinta; ABIERTA/RECEPCIÓN ACTIVA y A DEVOLVER en bolígrafo; CANCELADO en grafito tachado, junto al sello del saldo si quedó algo por devolver. En la entrega, lo que falta recibir va en grafito ("Sin recibir", "Faltan N"), nunca en carbónico.
- **Motion:** al entrar se estampa (escala 1.7 a 0.94 a 1, rotación -9 a -3deg, 360ms).

### Cards / Containers
- **Corner Style:** 8px.
- **Background:** hoja blanca sobre papel.
- **Shadow Strategy:** Hoja apoyada (ver Elevation & Depth).
- **Border:** 1px regla.
- **Internal Padding:** 24px; 18px bajo 700px.
- **Variante hoja troquelada** (`.sheet`): sin borde superior, troquel arriba, número N.º arriba a la derecha; se usa en la recepción activa del inicio. En las cabeceras de recepción el N.º va al final de la línea de datos, nunca encima del título.
- **Variante observación:** papel tibio (#fbf9f3), borde discontinuo regla marcada, sin sombra.

### Inputs / Fields
- **Style:** blanco, borde 1px regla marcada, radio 6px, 10px 12px; la etiqueta (600, 0.875rem) va arriba y envuelve el campo.
- **Focus:** borde azul bolígrafo más contorno de 3px halo bolígrafo.
- **Cantidades:** campo numérico centrado, azul bolígrafo 700, tabular; la fila con cantidad se tiñe (#f6f7fe) y el nombre del artículo pasa a bolígrafo.
- **Select:** sin apariencia nativa, chevron en tinta.
- **Checkbox:** acento tinta (el rojo queda para deuda y acción principal).
- **Error:** aviso con fondo #fbecee, borde #edb9c1, texto #8d0a20. Éxito: #e9f3ec / #a9d0b6 / #1f5a38, y se estampa al aparecer.

### Navigation
- **Rail:** azul tinta, ítems a 500 en texto de barra (rail-text) con radio 6px; hover tinta suave; el activo es una lengüeta blanca con texto tinta 700. Un enlace "Ir al contenido" aparece arriba solo al recibir el foco con el teclado. Marca arriba (logo de comanda y "MeriendaX" en Barlow Condensed 1.75rem); cuenta y "Ver tutorial" abajo tras una regla #36446b.
- **Pestañas de sección:** fila sobre una regla de 2px tinta; inactivas en tinta apagada; la activa es una lengüeta azul tinta con texto blanco y radio solo arriba. Bajo 700px usan la forma corta ("Pedidos", "Resumen") en una sola línea.
- **Móvil:** ver Layout.

### Comanda (signature)
Hoja troquelada con el número "N.º 012" arriba a la derecha, nombre de la persona como h3, líneas separadas por una regla discontinua (cantidad en bolígrafo, precio tabular a la derecha), y al pie una tira de tres totales (Total, Pagado, Saldo, este último en carbónico) más el sello. Cancelada: fondo #f7f5f0 y texto apagado. Entra bajando (-14px, -1.2deg, 420ms) con un escalonado de 40ms que se corta en 200ms; la comanda recién guardada cae desde más alto (720ms), queda con aro halo bolígrafo y su sello se estampa a los 520ms. En tablas, la fila recién guardada se ilumina en azul pálido y se desvanece en 1.6s.

### Tira de totales (signature)
Una sola hoja dividida en 4 columnas (3 en cobranzas) por reglas discontinuas; etiqueta Label arriba, cifra Numeral abajo; el saldo en carbónico. 2×2 bajo 900px; una columna en cobranzas bajo 700px.

### Resumen para el local (PDF)
Una comanda en hoja A5: fondo papel y, centrada, una hoja blanca de 300pt con el borde superior troquelado (semicírculos recortados cada 7pt sobre una regla), bordes en regla y esquinas inferiores redondeadas. Adentro, el nombre del local en Archivo 700, una regla discontinua y las líneas "2 × Artículo" con la cantidad en bolígrafo 700 alineada a la derecha en su columna. Sin precios, totales ni datos de la recepción; "1 / 2" al pie solo si hay más de una página. Las fuentes TTF están en `reports/fonts`.

### Barra de guardado del editor
Pegada al pie de la hoja, sobre una regla de 2px tinta, con el total en vivo en Barlow Condensed bolígrafo 1.75rem que late al cambiar (escala 1.12 y destello carbónico, 220ms). Junto al total, un sello discontinuo en bolígrafo "SIN GUARDAR" mientras hay cambios sin guardar. "Observaciones" es una píldora en la barra que despliega el campo a todo el ancho (abierta si ya hay observaciones). En celular ocupa una sola franja: "N artículos" despliega la lista elegida y, debajo, "Observaciones"; el total a 1.375rem y el botón a la derecha. Con los muñecos visibles, la barra se apoya sobre su franja.

### Selector de artículos
Todos los artículos del local en una sola página, agrupados por categoría (campo del catálogo). Las categorías son píldoras en una fila pegajosa bajo la barra; cada grupo lleva su nombre en Barlow Condensed mayúscula con una regla discontinua. Sin categoría: "Otros", al final. La píldora de la categoría a la vista se marca en tinta (`aria-current`) y se desplaza para quedar visible. Las variantes de un mismo sabor (nombre "Base - Tamaño") forman una sola tarjeta a todo el ancho: foto de 11rem a la izquierda, el sabor como título y una fila por tamaño (tamaño, precio, contador; con cuatro tamaños van de a dos); en celular la foto va arriba a 8rem de alto. Las tarjetas simples de una fila se estiran a la misma altura. El buscador (sin etiqueta visible) y las píldoras de categoría forman una franja pegajosa compacta, así la primera pantalla muestra artículos. En celular la cabecera de la recepción se achica en el editor (sin "Cerrar recepción" ni el título "Mi pedido", que ya dice la pestaña) para que los artículos aparezcan antes. El "−" de un artículo en cero queda deshabilitado y se ve apagado. Si la persona no tiene pedido y tiene uno anterior en el mismo local, arriba aparece "Repetir mi último pedido · G. X" con su detalle.

### Tira de totales única
Siempre en el mismo orden: Total, Pagado, A cobrar, A devolver (esta última solo si hay). Las cobranzas de una recepción viven en su pestaña, con la cabecera de la recepción.

### Entrega
Sin sello mientras no se recibió nada de un artículo; "Faltan N" cuando la entrega es parcial y COMPLETO en verde al terminar. La franja de progreso dice "N de M recibidas". "Cerrar recepción" está arriba a la derecha en todas las pestañas de la recepción mientras está abierta; al cerrar, la app lleva a Entrega con el aviso "Recepción cerrada. Ya podés recibir la entrega."

### Avisos
Los avisos de éxito flotan: abajo a la derecha en escritorio y arriba, bajo la barra, en celular (26rem máx.), sin empujar el contenido ni tapar la tira de totales. Los errores quedan en la página, pegajosos arriba. Las notas informativas que no son resultado de una acción (pedido anterior cancelado) usan el aviso neutro en hoja con regla, nunca el verde de éxito.

### Listas desplegables
Ningún `<select>` ni lista de sugerencias (`<input list>`) se ve con el estilo del navegador: `app.js` los reemplaza por la lista propia (`.picker`) y el control original queda en el formulario con el valor elegido. El campo cerrado se ve como cualquier campo (borde regla, blanco, flecha tinta que gira y pasa a bolígrafo al abrir). La lista abierta es una hoja blanca con borde tinta de 1px y radio 6px, sombra corta y opciones de 40px (44px en celular); la opción marcada con el teclado lleva fondo papel y un filete bolígrafo a la izquierda, y la elegida va en 600 con un tilde carbónico. Se abre hacia arriba si no entra abajo. Teclado: flechas, Inicio/Fin, Enter, Escape y letras para saltar; en las sugerencias, escribir filtra sin distinguir acentos.

### Ventanas modales
Todo formulario secundario (registrar o corregir un pago, cambiar nombre, poner contraseña nueva, configurar o agregar un local) se abre en un `<dialog class="modal">`, nunca desplegado dentro de la página. El botón que lo abre es secundario compacto. La hoja tiene 30rem como máximo, un encabezado con el título ("Registrar pago · Ana") sobre una regla de 2px tinta y un botón de cierre (✕) de 44px; abajo, "Cancelar" (secundario) y la acción (primaria) sobre una regla discontinua. Los pagos muestran arriba Total, Pagado y Saldo en papel. En celular la hoja sube desde abajo, a todo el ancho, con botones de igual ancho. Se cierra con Escape, con ✕, con Cancelar o tocando el fondo.

### Formulario de pago
Dentro de la ventana "Cobrar a …": "Recibí (G.)" con separadores de miles al salir del campo, forma de pago y el resultado (vuelto o saldo) calculado al escribir. "Corregir lo cobrado" es otra ventana, solo si ya hay pagos, y pide confirmación.

### Tutorial de primera visita
Velo azul noche al 55%; un aro con radio 10px y borde blanco de 3px recorta el elemento señalado y se desliza entre pasos (320ms). La tarjeta (24rem máx.) es una hoja troquelada con sombra de superposición; el contador de pasos va en Barlow Condensed carbónico; acciones "Saltar" (link), "Anterior" (secundario compacto) y "Siguiente" (primario compacto). Bajo 700px la tarjeta se ancla abajo, o arriba si el objetivo queda abajo.

### Movimiento
Transiciones de vista entre páginas (salida 120ms, entrada 260ms subiendo 10px, la barra queda fija), comandas que bajan, sellos que se estampan, total que late, diálogos que entran como hojas. Curva de asentamiento `cubic-bezier(.16, 1, .3, 1)`; curva de sello `cubic-bezier(.2, .9, .25, 1)`. Todo dentro de `prefers-reduced-motion: no-preference`: el estado final es siempre el estado visible.

### Listas de trabajo (administración)

- **Barra de lista** (`.list-toolbar`): título de la lista con su conteo en gris a la izquierda y, a la derecha, el **buscador compacto** (`quick-search`: campo con lupa, busca mientras se escribe, sin botón visible) y la acción secundaria de la lista. Reemplaza las tarjetas de búsqueda con etiqueta y botón "Buscar".
- **Pestañas de filtro** (`.segmented`): grupo de enlaces sobre fondo de papel oscurecido; la opción activa es una pastilla blanca. Se usa para "Con saldo pendiente / Todos", para el estado en Historial (Todas / Abiertas / Cerradas / Canceladas, junto al buscador compacto) y para elegir el local del catálogo, en lugar de desplegables con botón "Aplicar".
- **Libro de cobranzas** (`.ledger`): una hoja por recepción con cabecera "N.º 012 Local · fecha" y su sello; una fila por persona con artículos en línea, Total / Pagado / Saldo en cifras condensadas, el sello del estado y, a la derecha, "Cobrar G. X" (marca el saldo exacto en un toque) más "Otro importe" que despliega el formulario de pago.
- **Lista de catálogo** (`.catalog-list`): todos los artículos del local en una página, con las mismas píldoras de categoría que el selector para saltar entre grupos. "Configurar el local" va junto al nombre del local y "Agregar local" junto a las pestañas de locales; arriba quedan solo "Importar artículos" y "Agregar artículo". Filas con nombre y descripción como enlace a la edición, precio en cifras condensadas, sello INACTIVO solo cuando corresponde y miniatura solo si hay foto. Eliminar un artículo vive en su pantalla de edición (zona de peligro), no en la lista. "Importar artículos" abre una ventana con la planilla CSV, "Descargar planilla" (los artículos actuales, que sirven de modelo) e "Importar"; el resultado es un aviso con cuántos se agregaron y actualizaron, o las filas a revisar.
- **Lista de verificación de entrega** (`.check-list`): una fila por artículo con "recibido de pedido" (el recibido en bolígrafo), su sello y un campo numérico compacto con "Guardar cantidad" y "Marcar todo recibido" como botones secundarios.
- **Lista de equipo** (`.team-list`): secciones Pendientes de aprobación, Personas y Administradores; cada fila muestra nombre y cantidad de pedidos y un solo botón "Editar", que abre una ventana con secciones Nombre, Contraseña ("Volver a la contraseña inicial" para el equipo, "Poner contraseña nueva" para administradores), Rol y Eliminar (borra sus pedidos, huellas y personaje; las recepciones que organizó o controló pasan a quien elimina); las acciones de contraseña, rol y eliminar piden confirmación; la misma lista muestra las huellas en Contraseña y huella, con "Quitar"; "contraseña inicial" en gris junto a quien todavía no la cambió).

### Muñecos del equipo

- **Franja de muñecos** (`#munecos`, `munecos.js`): fija al pie, a la derecha de la barra lateral (todo el ancho en celulares), con `hx-preserve` para que sigan caminando entre pantallas. Reserva su alto con `padding-bottom` en `main` (no en el cuerpo, así la barra lateral llega hasta abajo), así nunca tapa botones; el aviso de éxito sube por encima. Cada persona: color y accesorio derivados del nombre (sin repetir color), etiqueta con el nombre bajo los pies (la propia, rellena), diez etapas de gordura según las unidades de artículos pedidas en el mes. Animación por resortes en JavaScript; con movimiento reducido quedan quietos. Se pueden agarrar con el mouse o el dedo (fuera del editor) y arrastrar por la pantalla: colgados patalean, levantan los brazos y el peso los estira; los más gordos siguen al cursor con más pereza. Al soltarlos caen con el impulso del tiro y cuanto más pesan, más exagerada la caída: los flacos rebotan, los medianos se aplastan, los gordos hacen temblar la franja y quedan mareados, y los planetas largan una onda que hace volar a los más livianos. Los golpes fuertes sacuden la página: lo cercano al impacto salta (tarjetas, botones, títulos, sellos, enlaces) con un retraso según la distancia, como una onda; con un planeta, la página tiembla y botones, sellos y enlaces salen volando girando y vuelven a caer en su lugar. Son animaciones pasajeras: nada cambia de lugar ni de estado. Un toque sin arrastre sigue haciéndolos hablar. **Corral de la vergüenza** (`.munecos-corral`): a la izquierda de la franja, una cerca de madera delante de quienes deben algo de una recepción cerrada, con un cartel en el poste («Corral de la vergüenza» y debajo «(no pagaron)» en rojo); crece con la cantidad y el tamaño de los encerrados y desaparece si nadie debe. Adentro sacuden la cerca, ruegan, lloran, cavan o intentan trepar, con frases de deudor. Cada tanto alguien de afuera les tira un tomate en arco: si acierta les deja una mancha roja en la cara o la panza (se acumulan hasta seis y se limpian al pagar); si erra, se burla de su puntería. Soltado del lado equivocado de la cerca, cada uno vuelve caminando a su lado. **Zoom** (sin botones): la ruedita del mouse (o el pellizco del touchpad) con el cursor en cualquier parte de la franja cambia el tamaño de la franja y de los muñecos (de 0,6 a 2,2 veces, sin pasar del 45 % del alto de la pantalla); en celular, un pellizco con un dedo sobre un muñeco. El tamaño queda guardado en cada dispositivo (`--munecos-z`). **Vista de cerca** (`.muneco-closeup`): doble clic o doble toque sobre un muñeco abre una tarjeta con el muñeco grande y su nombre, que sigue el mismo dibujo en vivo y repite lo que dice; tocarlo lo hace reaccionar y se cierra con ×, Escape o tocando afuera.
- **Juegos de la franja** (`munecos.js`): césped al pie y un paisaje suave de lomas, árboles y nubes detrás (`.munecos-ground`, `.munecos-scenery`), que siguen el tamaño de los muñecos con `--mk`. A los del corral, además de tomates, les tiran huevos (resbalan), recibos «DEBE» que quedan pegados y la cuenta entera, que los envuelve un rato. Cada tanto alguien libre se acerca con un megáfono a reclamar. Adentro cavan túneles y a veces salen del otro lado, dejando hoyos en el pasto que se tapan solos al rato; levantan cartelitos con excusas y se lamentan entre ellos. Si un deudor queda afuera (por el túnel, porque lo soltaron ahí o porque pasó a deber), los más cercanos lo atrapan, lo arrastran hasta la cerca (o, entre dos o más, lo llevan en andas acostado sobre las cabezas) y lo tiran adentro; si paga en el camino, lo sueltan. Al pagar: baldazo de agua que borra las manchas, se abre la puerta y sale corriendo entre confeti y aplausos. Para todos: tocar a un muñeco le tira algo de la merienda y engorda un rato; dos que se cruzan de frente chocan los cinco; al sumar un pedido saltan de alegría; sin actividad durante un minuto se duermen («z») y cualquier movimiento los despierta. Reaccionan una vez a lo que acaba de pasar (`Moment` en la sesión, `#moment` en la página): al guardar un pedido le cae algo de comer a quien pidió; al quedar alguien al día festeja, los cercanos aplauden y quien cobró agradece; al cerrar la recepción saltan y comentan la espera; al completar la entrega le llueve merienda a quien está al día y los del corral piden con hambre. Si la franja está oculta, la cabecita propia se asoma. Los estados vacíos (pedidos de una recepción, cobranzas sin saldo, historial) muestran el muñeco propio quieto, sin texto: detrás de una mesa con un plato vacío, saltando entre destellos o solo. Todo respeta «movimiento reducido».
- **Lo que pasa en MeriendaX, en la franja** (`munecos.js`, datos extra de `/equipo/munecos`): el primero del ranking del mes lleva corona; los primeros días del mes los tres primeros del mes anterior suben a un podio (`.munecos-podium`, una vez por navegador). Con una recepción abierta aparece una mesita (`.munecos-table`): quien no pidió hace fila a la izquierda, quien ya pidió espera sentado a la derecha, y quien la organiza lleva gorro de cocinero y bandeja. La deuda vieja se nota en el corral (telarañas desde 3 días, barba desde 7, manta desde 14) y se sacude con el baldazo al pagar. Un amigo puede pasarle algo al de adentro por la cerca (y salir corriendo si lo ven), y un deudor puede intentar sobornar al cobrador con la medialuna.
- **Juegos con el mouse o el dedo** (`munecos.js`): el pasto (`.munecos-ground`) recibe toques mientras la franja está visible. Doble clic tira una pelota (`.munecos-ball`) y aparecen dos arcos (`.munecos-goal`): los libres juegan en dos equipos hasta cinco goles o un minuto; si la pelota cae en el corral, el de adentro se la queda. Un toque largo hace sonar un silbato y todos se amontonan ahí. Pasar el mouse de un lado a otro sobre un muñeco le hace cosquillas. Según la hora: a la hora de la merienda se ponen ansiosos, los viernes bailan y de tarde bostezan.
- **Altura del muñeco** (Equipo → Editar → pestaña Muñeco, `.height-form`, tabla `character_heights`): control deslizante de 80 % a 400 % en pasos de 10 con vista previa en un marco fijo (`.height-preview`) que muestra el cambio al moverlo. `geo(s, ht)` alarga las piernas y estira un poco el cuerpo; la cabeza no cambia, y globitos, carteles y podio toman la altura de cada uno (`tw(w)`). El muñeco propio en el editor de personaje usa la misma altura. Los de más de 200 % no achican al resto: sobresalen por arriba de la franja.
- **Puente** (`.munecos-bridge`, `placeBridge` y `climb` en `munecos.js`): un segundo piso de madera a lo largo de la franja, con baranda, pilares y una escalera en cada punta, para repartir a la gente en dos alturas. Hasta la mitad de los que no deben camina arriba: suben al pie de una escalera y, al llegar a una punta, a veces bajan; los de abajo pasan por debajo y quedan delante. Para jugar, hacer fila o cualquier otra cosa, el de arriba salta abajo; si lo sueltan sobre el tablero, aterriza arriba. Con el puente, los muñecos tienen el doble de ancho disponible. No aparece si la franja queda angosta (corral grande) ni con «movimiento reducido».
- **Puente roto** (`breakBridge`, `callHelp`, estados `crash`, `upside`, `rightup` y `help`): un gordo (de la mitad de los tamaños para arriba) que sube al puente casi siempre lo rompe (85 %): cruje, el tablero se parte (`.munecos-bridge-hole`, se arregla solo a los 25 s) y cae dándose vuelta hasta quedar patas arriba en el pasto, pataleando. Los dos o tres más cercanos que estén libres vienen a darlo vuelta y, cuando están todos, lo levantan juntos; si nadie viene, vuelve a pedir ayuda y al final se para solo. Quien estaba parado en ese tramo también se cae.
- **Fútbol con confusión**: durante un partido, un jugador puede confundir a un gordo con la pelota, ir a patearlo y mandarlo a volar; después pide perdón y el pateado protesta.
- **Botón de muñecos** (`.munecos-toggle`): la cabeza del muñeco propio (copete en su color), escondida en la esquina inferior derecha con solo el copete a la vista. Se asoma unos segundos al cargar, de vez en cuando y al pasar el mouse o enfocarla, mirando a los costados y parpadeando; después vuelve a esconderse. Los muñecos empiezan ocultos hasta tocarla; `aria-pressed` y "Mostrar muñecos" / "Ocultar muñecos". Sobre la barra de guardado del editor (cuando está abajo y a la vista) se asoma desde atrás de la barra, sin taparla. En celular, sobre esa barra, se asoma del lado izquierdo, lejos de "Guardar pedido" y de los "+". En pantallas táctiles queda más cabeza a la vista para poder tocarla. En el editor solo acompaña el muñeco propio, en una franja más baja, y no recibe toques; en celular solo se ve la etiqueta propia. En todas las pantallas los clics los recibe el dibujo, no la caja del muñeco, y en el piso la etiqueta se corre para no meterse debajo de la cabecita, sin alejarse más de medio nombre de su muñeco. La etiqueta del muñeco propio va sobre su color oscurecido para que el nombre se lea; los nombres largos se recortan con puntos suspensivos y la etiqueta se corre hacia adentro en los bordes. Al mostrar entran caminando desde los costados; al ocultar salen corriendo (los más gordos, rodando) y recién entonces se libera el espacio.
- **Editor de personaje** (`.appearance-editor`, `character-editor.js`): vista previa fija (`.appearance-stage`, pegada arriba al desplazarse) con los dos colores como fichas redondas; al lado, grillas de miniaturas de cabeza y hombros. Un toque en un peinado lo usa; un toque en un accesorio lo pone o lo saca (marca con tilde azul lapicera y aparece su color debajo). Sin botones por tarjeta ni modo de prueba aparte: la vista previa ya es la prueba. Guardar y Descartar quedan deshabilitados hasta que haya un cambio; lo bloqueado muestra candado y los pedidos que faltan.
- **Pestañas de página** (`tabs.html` con los parciales `tab` y `panel`, componente Alpine `tabs` en `app.js`, `.page-tablist`): toda pantalla con regiones independientes las separa en pestañas con el aspecto de las de Historial: Mi cuenta (Datos, Contraseña, Mi personaje, Huella si el dispositivo la admite), Configuración (Tamaños, Peinados, Accesorios, Otorgar elementos), Equipo (Personas y Administradores, con la cantidad) y Datos (Exportar, Importar). La ventana de edición de una persona también (Usuario, Datos, Contraseña, Rol, Eliminar) con `data-tabs-local`, que no toca la dirección. La pestaña queda en la dirección (`#peinados`) y, al enviar un formulario, la página vuelve a la misma; en celular las pestañas pasan a una segunda fila. Los paneles se ocultan con el atributo `hidden` y no con `x-show`, porque htmx restaura el `style` de los elementos con el mismo `id` al cambiar de página. Inicio y las pantallas de pedidos no llevan pestañas: sus tarjetas son pasos de un mismo trabajo. Si hay que cambiar la contraseña o completar los datos, Mi cuenta sigue sin pestañas.
- **Creador de estilos** (Configuración, `character-item.html`, `shape-editor.html`, `shape-editor.js` con Alpine): lista de estilos con miniatura de cabeza, nombre y meta («Libre» si es cero), y una fila punteada «Nuevo…» al final; cada fila abre su formulario. Con «Dibujo propio» aparece el editor: lienzo cuadrado con grilla de puntos, ampliado sobre el lugar elegido en «Va en» (Cabeza, Pecho, Cintura o Pies; primera fila del editor, debajo de Nombre y Forma; las miniaturas encuadran ese mismo lugar), con recuadro a tamaño real en la esquina; la forma elegida lleva contorno punteado azul lapicera, manija redonda blanca para el tamaño y manija azul para girar. Herramientas de forma como íconos, lista de formas como fichas, acciones como botones de ícono (deshacer, duplicar, adelante, atrás, quitar) y opciones en controles segmentados; lo poco usado (posición exacta, inclinación, espejado) queda en «Más ajustes». Con una forma base, solo se ve la vista previa. El botón **Subir imagen** (debajo de las formas) sube una imagen con su transparencia: el navegador la achica a 256 px por lado y la guarda en WebP o PNG, el que pese menos; el servidor la vuelve a validar (hasta 512 px y 200 KB, 8 por dibujo), pasa a paleta los PNG de 256 colores o menos sin perder píxeles y saca de los WebP perfiles, EXIF, XMP y animación. Para una imagen no se muestran Relleno ni Borde.

**The No Duplicate Path Rule.** Cada destino tiene una sola entrada visible por pantalla: si existe la pestaña o el ítem de la barra lateral, no se repite como botón "Volver…" ni en la cabecera.

## Do's and Don'ts

### Do:
- **Do** usar las tres tintas solo por significado: carbónico para deuda y acción principal, verde sello para saldado, bolígrafo para lo que carga la persona.
- **Do** marcar estados con el sello rotado (-3deg, borde 2px, Barlow Condensed mayúscula), no con pastillas de fondo lleno.
- **Do** numerar comandas y recepciones como "N.º 012" en carbónico con tres dígitos.
- **Do** poner números tabulares en todo monto, cantidad y fecha, y Barlow Condensed en los totales destacados.
- **Do** dar a las hojas nuevas del talonario el borde troquelado y la sombra de papel apoyado.
- **Do** escribir la animación de modo que el estado final sea el estado sin animación, y dejarla dentro de `prefers-reduced-motion: no-preference`.
- **Do** escribir en voseo y conservar etiquetas de acciones y mensajes de validación o error.

### Don't:
- **Don't** armar paneles de tarjetas iguales con métricas gigantes; los totales van en la tira dividida.
- **Don't** agregar leyendas informativas sobre detalles técnicos o explicaciones del uso evidente; la única excepción es el tutorial de primera visita.
- **Don't** usar verde para acciones ni rojo para montos saldados.
- **Don't** poner más de un botón primario rojo por grupo de acciones.
- **Don't** usar sombras grandes en hojas apoyadas; quedan para menú móvil, tutorial y vista de foto.
- **Don't** usar scripts ni estilos en línea: la CSP solo admite archivos propios (`'unsafe-eval'` está permitido únicamente para las expresiones de Alpine; el SVG del talonario va como parcial de plantilla).
