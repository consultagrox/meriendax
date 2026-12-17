# MeriendaX

Pedidos de merienda del equipo y cuentas claras. Una recepción abierta a la vez: cada persona elige su merienda, el organizador entrega al local un resumen y registra quién pagó.

- **Personas del equipo:** ingresan con su nombre y contraseña. La contraseña inicial es su nombre seguido de 123 (Ana → `Ana123`) y se cambia en el primer ingreso, donde también se puede agregar la huella para ingresar sin contraseña. Cada persona edita solo su pedido; ve los pedidos, montos y cobranzas del equipo, sin registrar pagos.
- **Administradores:** organizan las recepciones, cobran, controlan la entrega y mantienen el catálogo y el equipo.
- **Organizadores:** personas con el permiso **Permitir organizar recepciones** (en **Equipo → Editar → Rol**). Abren recepciones y, en las suyas, cargan pedidos, controlan la entrega y cobran; no tocan catálogo, equipo ni recepciones de otros.
- **Muñecos:** cada persona tiene un muñeco que camina al pie de la pantalla y engorda con los artículos que pide en el mes (vuelve a flaco el día 1). Desde **Mi cuenta → Mi personaje** puede elegir colores de ropa, cabello y accesorio, peinado y anteojos, gorro, moño o vincha, con vista previa antes de guardar. La apariencia se conserva por usuario en todos sus dispositivos; el tamaño sigue calculándose por los pedidos. Quien debe algo de una recepción cerrada queda en el corral de la vergüenza, donde el resto le tira tomates, huevos y recibos hasta que paga; si alguien se escapa, entre todos lo devuelven arrastrándolo o en andas, y al pagar sale entre aplausos. Tocar a un muñeco le tira algo de comer; se saludan, saltan al hacer su pedido y duermen la siesta si nadie usa la pantalla. Empiezan ocultos: la cabecita que se asoma en la esquina inferior derecha los hace entrar o salir y la elección de mostrarlos queda guardada en cada dispositivo.
- **Muñecos y lo que pasa en MeriendaX:** el primero del ranking del mes lleva corona y, los primeros tres días de cada mes, el podio del mes anterior se festeja en la franja. Con una recepción abierta aparece una mesita donde hacen fila quienes no pidieron y esperan sentados quienes ya pidieron; quien la organiza anda con gorro y bandeja. En el corral, la deuda vieja deja telarañas, barba y manta. Doble clic en el pasto tira una pelota para un partido, un toque largo hace sonar un silbato y pasar el mouse sobre un muñeco le hace cosquillas.
- **Altura del muñeco:** en **Equipo → Editar → Muñeco**, un administrador elige la altura del muñeco de cada persona (de 80 % a 400 %, con vista previa); alarga o acorta piernas y cuerpo sin deformar la cara.
- **Ranking del mes:** en el inicio, además de los tres primeros, cada uno ve su propio puesto (o «–» si todavía no pidió nada en el mes).
- **Puente:** en la franja hay un puente con escaleras; la mitad de los muñecos camina arriba y la otra mitad abajo, así se ven mejor. Se los puede soltar sobre el puente. Si sube un gordo, casi siempre rompe el puente, cae patas arriba y los demás vienen a darlo vuelta. En los partidos, a veces alguien confunde a un gordo con la pelota.

Stack: Go (`net/http`, `html/template`), htmx, Alpine.js (creador de estilos), SQLite (`modernc.org/sqlite`, sin cgo), Tailwind CSS v4 y Typst para el PDF del local. Se instala como PWA.

## Poner en marcha con Docker

```sh
docker compose up -d --build
```

La aplicación queda en el puerto 80 (`MERIENDAX_PORT` lo cambia). Los datos viven en el volumen `meriendax-data` (`/data` dentro del contenedor).

El primer administrador se crea al arrancar con `MERIENDAX_ADMIN_NAME` y `MERIENDAX_ADMIN_PASSWORD` en el `.env` (ver `.env.example`), solo si la base no tiene ninguno. También se puede crear o promover a mano (la contraseña se lee de la variable, no de los argumentos):

```sh
docker compose exec -e MERIENDAX_PASSWORD='una-clave-segura' meriendax meriendax set-admin --name Carla
```

Después, desde **Equipo**, el administrador agrega a cada persona con su nombre. Con **Volver a la contraseña inicial** la cuenta vuelve a la contraseña inicial y se quitan sus huellas. **Eliminar** borra a la persona con sus pedidos, huellas y personaje; las recepciones que organizó pasan a quien la elimina.

Desde **Configuración → Tamaño según los artículos del mes**, los administradores ajustan los nueve límites de artículos del mes que determinan los diez tamaños de los muñecos. Cada nivel tiene una vista previa y sus límites desde/hasta; los límites deben ser positivos y crecientes. Se pueden restaurar los valores originales: 2, 5, 9, 14, 20, 27, 35, 42 y 50. La configuración se aplica a todo el equipo y a la vista previa de Mi cuenta.

### Avisos en el celular (Web Push)

Cada persona puede tocar **Activar avisos** en el menú. Se avisa cuando:

- se abre, se cierra o se cancela una recepción (a todo el equipo);
- se recibió toda la entrega (a quienes pidieron);
- se registra, se devuelve o se deshace un pago (a la persona del pedido).

Quien hace la acción no recibe su propio aviso. Solo se aceptan dispositivos de los servicios de avisos de los navegadores (Google, Apple, Mozilla y Microsoft). Los administradores activan o desactivan cada tipo en **Avisos** (`/ajustes/avisos`). Requisitos:

- **HTTPS**: los navegadores solo permiten avisos en un sitio seguro (o en `localhost`). Publicar MeriendaX detrás de un proxy con certificado, por ejemplo Caddy o un túnel.
- **iPhone y iPad** (iOS 16.4 o posterior): primero hay que instalar la app con *Compartir → Agregar a inicio* y activar los avisos desde ahí. En Android y en computadoras funciona también en el navegador.
- **Contacto VAPID**: `MERIENDAX_PUSH_CONTACT` (o `--push-contact`) con un `mailto:` o `https:` del responsable; Apple lo exige. Por defecto se usa `mailto:meriendax@localhost`.

Las claves VAPID se generan solas la primera vez y se guardan en la base (`app_settings`). Si se pierden, cada dispositivo tiene que volver a activar los avisos. El servidor necesita salida a Internet por HTTPS hacia los servicios de avisos (Google, Mozilla, Apple).

### Cargar artículos con una planilla

En **Catálogo → Importar artículos**, un administrador sube un CSV con el catálogo de un local. **Descargar planilla** baja los artículos actuales con las columnas `Nombre`, `Categoría`, `Descripción`, `Precio` y `Activo`; se edita en Excel y se vuelve a subir. Solo son obligatorias `Nombre` y `Precio`. Los artículos se reconocen por el nombre (sin importar mayúsculas ni acentos): los que ya existen se actualizan, los nuevos se agregan y los que no están en la planilla quedan como estaban. Si alguna fila tiene un error no se carga nada y se indica qué filas revisar. Acepta punto y coma, coma o tabulación, UTF-8 o el formato de Excel en Windows, y precios como `5000`, `5.000` o `Gs. 5.000`.

### Copia de los datos

En **Datos**, un administrador descarga una copia completa (equipo, catálogo con fotos, recepciones, pedidos, pagos y ajustes) o importa una copia descargada antes, por ejemplo para pasar los datos a otro servidor. Importar pide la contraseña, reemplaza todos los datos, guarda antes un respaldo en `backups/` (`…-antes-de-importar.sqlite`) y cierra todas las sesiones. Acepta copias de versiones anteriores (se ponen al día al importarlas) y rechaza las de versiones más nuevas, las dañadas y las que no tienen un administrador con contraseña. Tamaño máximo: 512 MB.

### Ingreso con huella

Usa llaves de acceso (WebAuthn): la huella, el rostro o el PIN del dispositivo. Como los avisos, necesita HTTPS (o `localhost`) y queda atada al dominio con el que se registró: si cambia la dirección del sitio, cada persona tiene que volver a agregar su huella.

### Instalar como aplicación (PWA)

Los navegadores solo permiten instalar una PWA servida por HTTPS o desde `localhost`. Para usarla instalada desde otros equipos de la red hay que publicar la aplicación con un certificado (por ejemplo, agregando Caddy al `compose.yaml`).

En Chrome, Edge y Android aparece el botón **Instalar app** en el menú cuando el navegador lo permite. En iPhone y iPad se instala desde Compartir → "Agregar a inicio".

### Dokploy

Dokploy ya ocupa los puertos 80 y 443 con su proxy, así que se usa `compose.dokploy.yaml`, que no publica puertos:

1. Crear un servicio **Docker Compose** desde este repositorio con *Compose Path* `./compose.dokploy.yaml`.
2. En **Domains**, agregar el dominio con *Container Port* `8080` y HTTPS (Let's Encrypt).
3. En **Environment**, cargar el primer administrador (ver `.env.example`):

   ```sh
   MERIENDAX_ADMIN_NAME=Carla
   MERIENDAX_ADMIN_PASSWORD=una-clave-segura
   ```

4. Desplegar. Al arrancar se crea la cuenta si la base no tiene ningún administrador; después las variables no cambian nada y se pueden borrar.

El proxy de Dokploy queda en una red privada, en la que MeriendaX confía por defecto: con el dominio en HTTPS funcionan la huella, los avisos y la instalación.

### Detrás de un proxy inverso con HTTPS

Funciona sin configurar nada si el proxy está en el mismo equipo o en la red local: por defecto se confía en las redes privadas (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` y sus equivalentes IPv6). Desde ahí se toman `X-Forwarded-Proto`, `X-Forwarded-For` y `X-Forwarded-Host`: las cookies se marcan seguras y el límite de intentos de ingreso usa la dirección real de cada persona. De direcciones públicas esos encabezados se ignoran. El proxy debe reenviar el host original (`Host` o `X-Forwarded-Host`).

Para restringirlo, `MERIENDAX_TRUSTED_PROXY` (o `--trusted-proxy`) acepta una o varias IP o redes CIDR separadas por comas; `none` no confía en ningún proxy.

## Respaldos

El servidor guarda solo una copia de la base por día en `/data/backups` (`meriendax-…-diario.sqlite`) y conserva las últimas 14. También se guarda una copia antes de cada migración. Para no perderlas junto con el disco, conviene copiar esa carpeta a otro equipo.

## Comandos

Se ejecutan con `docker compose exec meriendax meriendax <comando>`:

| Comando | Uso |
| --- | --- |
| `serve` | Servidor web (por defecto). |
| `healthcheck` | Verificación de salud para Docker. |
| `backup` | Copia consistente de la base en `/data/backups`. |
| `export-database --output ARCHIVO` | Copia verificada de la base, con su SHA-256. |
| `set-admin --name NOMBRE` | Crea o promueve un administrador. |
| `create-users` | Agrega personas del equipo con la contraseña inicial: `{"users":["Ana","Beto"]}` por stdin. |
| `reprice-round --round N --day AAAA-MM-DD [--apply]` | Recalcula precios de una recepción cerrada. |
| `check-db` | Integridad, versión de esquema y administradores. |

## Desarrollo

```sh
go test ./...
go run ./cmd/meriendax serve --data-dir ./data --listen 127.0.0.1:8080
```

Estilos: `web/tailwind.css` se compila con el CLI standalone de Tailwind a `web/static/app.css` (el `Dockerfile` lo hace en la imagen):

```sh
tailwindcss -i web/tailwind.css -o web/static/app.css --minify
```

El reporte PDF necesita el binario de Typst (`--typst` o `MERIENDAX_TYPST`).

## Estructura

| Ruta | Contenido |
| --- | --- |
| `cmd/meriendax` | Binario y subcomandos. |
| `internal/app` | Rutas, pantallas, acciones, sesiones y seguridad. |
| `internal/db` | SQLite, migraciones (`migrations/*.sql`) y funciones de búsqueda. |
| `internal/push` | Envío de avisos Web Push (VAPID y cifrado RFC 8291). |
| `web/templates`, `web/static` | Plantillas, estilos, scripts, fuentes, íconos y service worker. |
| `reports` | Plantilla Typst del reporte para el local y sus fuentes (Archivo y Barlow Condensed en TTF, licencia OFL). |
| `docs` | Convenciones del código. |

Diseño: `PRODUCT.md` (producto) y `.impeccable/surfaces/` (dirección visual).

La pestaña **Configuración** está reservada a administradores y separa en pestañas tamaños, peinados, accesorios y elementos otorgados. Los administradores crean elementos con nombre, forma (una base ya hecha o un dibujo propio) y meta de pedidos acumulados; pueden editarlos, descartar cambios, eliminarlos y otorgarlos manualmente sin cumplir la meta. El dibujo propio va en la cabeza, el pecho, la cintura (crece con la panza) o los pies (se repite en cada pie, espejado en el izquierdo, y acompaña el paso), y se arma con formas o imágenes subidas (con transparencia, comprimidas en WebP o PNG) sobre un lienzo ampliado de ese lugar: se mueven arrastrando, se agrandan con la manija de la esquina y se giran con la de arriba (Mayús mantiene la proporción o gira de a 15°), con deshacer (Ctrl+Z), duplicar (Ctrl+D), flechas para mover y Supr para quitar. La meta cuenta pedidos vigentes de cualquier mes, excluye recepciones canceladas y no suma unidades como pedidos separados. Una meta de cero libera el elemento para todos. Retirar una asignación vuelve a aplicar la meta. Los usuarios eligen los elementos desbloqueados en **Mi cuenta**, con vista previa y sus propios colores. Se incluyen bases de cola, trenzas, afro, corona, auriculares y estrella. La panza sigue dependiendo únicamente de los artículos del mes.

El editor de formas permite componer cabellos y accesorios con elipses, rectángulos, triángulos, rombos, estrellas, arcos y líneas. Cada diseño se ancla a la cabeza o al torso, delante o detrás; las formas se pueden arrastrar, redimensionar, rotar, inclinar, espejar, duplicar y ordenar. Las transformaciones del conjunto toman el anclaje como origen. Los rellenos y bordes pueden tener colores fijos o usar el color elegido por cada usuario.

En **Mi cuenta** se muestra el listado de cabellos y accesorios con miniaturas. Los elementos bloqueados se pueden probar sin equiparlos; mientras se prueba un elemento se desactiva Guardar. Se pueden equipar múltiples accesorios, incluso varias instancias, con color independiente y botón × para quitar cada uno. El servidor valida todos los desbloqueos y guarda el conjunto de forma atómica. La actualización conserva el accesorio anterior y las copias de datos incluyen los diseños y accesorios equipados.

Las cuentas separan el **nombre de usuario** para ingresar, el **apodo** visible en pedidos, cobranzas y personajes, y el **alias para recibir pagos** (texto: CI, teléfono, correo u otro alias). El alta desde Equipo requiere usuario y apodo; el alias es opcional. Cada usuario puede cambiar estos datos en Mi cuenta sin introducir su contraseña actual. El organizador muestra su alias en la recepción. Las cuentas de versiones anteriores conservan su acceso y deben completar su apodo antes de continuar; si tienen contraseña inicial, primero la cambian. Las cuentas creadas por consola completan el perfil al ingresar. Las contraseñas iniciales y los restablecimientos siguen usando el nombre de usuario seguido de 123.

**Pase de BatallaX** muestra las recompensas creadas en Configuración, ordenadas por meta de pedidos acumulados. Cada vista previa usa el personaje actual y conserva sus colores, accesorios y tamaño del mes. La barra avanza en azul oscuro según los pedidos válidos y cada recompensa obtenida, por meta o asignación manual, lleva un check verde. Se puede recorrer arrastrando y ampliar con la rueda, pellizco, botones o deslizador. El avance se actualiza al volver a la sección y cada minuto mientras está visible. Las vistas previas no modifican los elementos equipados.

En el catálogo de personajes, **Obtenible** vale Sí por defecto. Al marcar No, el elemento solo se desbloquea por asignación manual, no figura en el Pase de BatallaX y no se libera por cantidad de pedidos. Si no queda ninguna recompensa obtenible, se oculta el enlace al pase. Eliminar un elemento retira primero sus asignaciones y todas sus instancias equipadas; la operación completa se confirma de forma atómica.
