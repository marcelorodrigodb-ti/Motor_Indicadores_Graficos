# Motor Gráfico

Tableros en línea con gráficos alimentados por orígenes de datos: PostgreSQL, MySQL, MariaDB, SQL Server, Oracle, MongoDB y APIs HTTP/JSON (los archivos Excel/CSV vienen en la siguiente fase). Se sirve por el **puerto 3502**. Los datos del propio sistema (usuarios, permisos, tableros, textos, imágenes, alertas…) viven en **PostgreSQL**.

**Versión 1.0.29** · [Cambios](CHANGELOG.md)

## Instalación en otro equipo (Windows)

### Lo más fácil: un solo archivo

1. Descarga [`instalar-desde-github.bat`](https://raw.githubusercontent.com/marcelorodrigodb-ti/Motor_Indicadores_Graficos/main/instalar-desde-github.bat) (clic derecho → Guardar como).
2. Haz doble clic y acepta el aviso de administrador de Windows. Si SmartScreen avisa, elige «Más información → Ejecutar de todas formas».
3. Responde las dos preguntas (¿abrirlo a la red con HTTPS?, ¿encenderlo con el PC?). Al terminar se abre el navegador.

El archivo instala Git si falta, descarga el sistema en `C:\MotorGrafico` y ejecuta `INSTALAR.bat`, que con `winget` instala lo que falte (**Node.js, PostgreSQL 18**), crea el usuario y la base, genera el `.env` con claves al azar, construye la interfaz, programa el arranque automático y deja el servidor encendido. Las claves quedan en `data\claves-instalacion.txt` (guárdalas y borra el archivo). Antes de instalar algo revisa qué hay y en qué versión: si Node.js (22.13 o más nuevo), Git o PostgreSQL ya están, no los toca; tampoco repite las dependencias, la interfaz, la base, la tarea de arranque ni el servidor cuando ya están al día. Al final muestra un resumen de lo que instaló y de lo que omitió. El instalador crea el usuario de la base, el esquema `data` y todas las tablas con la clave de `postgres` (la que generó al instalar PostgreSQL o la que tú escribes). En el primer ingreso al sistema eliges tu propio **usuario y contraseña** (reemplazan a los provisionales). Si el equipo ya tiene PostgreSQL, el instalador pide la clave del usuario `postgres` solo para crear la base; no la guarda.

**Si «ACTUALIZAR.bat» falla (instalaciones de la 1.0.1 o 1.0.2):** descarga [`ACTUALIZAR.bat`](https://raw.githubusercontent.com/marcelorodrigodb-ti/Motor_Indicadores_Graficos/main/ACTUALIZAR.bat) (clic derecho → Guardar como), cópialo dentro de la carpeta de Motor Gráfico reemplazando el que hay y ejecútalo. Desde ahí se mantiene solo: cada vez baja la última versión del actualizador. Registro de cada actualización: `data\actualizacion.log`.

Otros archivos de la carpeta: `ACTUALIZAR.bat` (baja la última versión y reinicia, conservando datos y configuración) y `ADMINISTRAR.bat` (menú para ver el estado, iniciar, detener, reiniciar, actualizar o quitar el arranque automático).

### Con comandos (equivale a lo anterior, paso a paso)

Necesitas [Node.js](https://nodejs.org) 22.13 o más nuevo, [Git](https://git-scm.com) y [PostgreSQL](https://www.postgresql.org/download/) 15 o más nuevo (con `psql`).

```powershell
git clone https://github.com/marcelorodrigodb-ti/Motor_Indicadores_Graficos.git
cd Motor_Indicadores_Graficos
.\scripts\instalar.ps1 -CrearBase -InicioAutomatico
```

El script instala las dependencias, construye la interfaz, crea el `.env` con una clave de administrador y una de base de datos al azar y comprueba la conexión. Con `-CrearBase` crea el usuario y la base usando la clave de `postgres` (variable `PGPASSWORD`, o la pide `psql`); sin esa opción te muestra el comando exacto para hacerlo a mano con `scripts\crear-base.sql`. Con `-InicioAutomatico` el servidor queda encendido al iniciar sesión; con `-InicioConElPc`, desde que enciende el PC aunque nadie inicie sesión (ver más abajo). Entra a <http://127.0.0.1:3502> con el usuario `admin` y la clave que mostró el script (también está en `.env`); el sistema te pedirá cambiarla.

**Actualizar** un equipo a la última versión publicada (conserva `.env`, `data\` y la base):

```powershell
.\scripts\actualizar.ps1
```

**Publicar una versión nueva** (quien mantiene el proyecto): sube el número con `npm version patch --no-git-tag-version` (y lo mismo en `client`), anota el cambio en `CHANGELOG.md`, y haz `git commit` y `git push`. En Linux o macOS el paso a paso es el de abajo (`npm run instalar:dependencias`, `npm run build`, `.env`, `npm start`), sin los scripts `.ps1`.

## Puesta en marcha manual

Requiere Node.js 22.13 o posterior (probado con 24).

```powershell
npm run instalar:dependencias   # dependencias del servidor y del cliente
npm run build        # compila la interfaz en client/dist
copy .env.example .env   # y completa DATABASE_URL (ver «Base de datos del sistema»)
npm start            # http://127.0.0.1:3502
```

La primera vez que arranca con la base vacía se crea el usuario `admin`. Si `ADMIN_PASSWORD` está vacío en `.env`, la clave se genera al azar y se muestra **una sola vez** en la consola. Esa clave es **provisional**: en el primer ingreso la aplicación obliga a elegir una propia (lo mismo ocurre con cualquier usuario creado, o con la clave restablecida, por un administrador).

## Arranque automático con Windows

La tarea programada «MotorGrafico» enciende el servidor, espera a que PostgreSQL responda y, si el servidor se cae, lo vuelve a levantar en pocos segundos. Dos formas:

- **Al iniciar sesión** (`.\scripts\servidor.ps1 instalar`): no necesita administrador. Si cierras la sesión de Windows, se detiene; bloquear la pantalla o suspender no lo afecta.
- **Con el encendido del PC** (`.\scripts\servidor.ps1 instalar -ConElPc`, o `instalar.ps1 -InicioConElPc`): funciona aunque nadie inicie sesión, ideal para un servidor. Hay que abrir PowerShell **como administrador** y escribir la contraseña de Windows de tu usuario cuando Windows la pida (la usa solo para programar la tarea; no se guarda en el proyecto). Los comandos `reiniciar`, `detener`… se ejecutan también como administrador.

```powershell
.\scripts\servidor.ps1 instalar    # registra la tarea (ya hecho)
.\scripts\servidor.ps1 reiniciar   # úsalo después de cambiar código del servidor
.\scripts\servidor.ps1 detener | iniciar | estado
.\scripts\servidor.ps1 quitar      # elimina el arranque automático
```

Registros en `data\`: `supervisor.log` (arranques y caídas), `server.out.log` / `server.err.log` (la vuelta actual) y `server.historial.log` (las anteriores).

## Base de datos del sistema (PostgreSQL)

- **Dónde:** la base `motor_grafico` del PostgreSQL de este equipo, en el esquema **`data`** (todas las tablas están ahí; `public` no se usa). El esquema y las tablas se crean solos al arrancar, con migraciones numeradas (`server/esquema.js`, registro en `data.migraciones`).
- **Conexión:** en `.env`, `DATABASE_URL=postgresql://motor_grafico:CLAVE@127.0.0.1:5432/motor_grafico` (también sirven `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` y `PGPASSWORD`). Si falta, el servidor no arranca y dice qué agregar; si no logra conectarse, dice a qué servidor y con qué usuario lo intentó.
- **Usuario de la base:** `motor_grafico` no es superusuario, es dueño solo de su base y solo puede entrar **desde este mismo equipo** (reglas en `pg_hba.conf`: `127.0.0.1` y `::1` hacia su base; cualquier otra dirección o base se rechaza). Cámbiale la clave cuando quieras con `ALTER ROLE motor_grafico PASSWORD '…'` y actualiza `DATABASE_URL`.
- **Si el esquema `data` ya existía a nombre de otro usuario** (por ejemplo, creado con `postgres`), `motor_grafico` no puede usarlo y el servidor no arranca: lo dice y muestra el comando para arreglarlo, que ejecuta un administrador de PostgreSQL conectado a esa base: `ALTER SCHEMA data OWNER TO motor_grafico;`.
- **Venir de la versión con SQLite:** si la base nueva está vacía y en `data/` hay un `motor.db`, en el primer arranque se copian a PostgreSQL usuarios (con sus claves y roles), orígenes, tableros, presentaciones, consultas guardadas, alertas y su historial, auditoría y las sesiones vigentes. Se hace en **una sola transacción** (si algo falla no se copia nada y el servidor no arranca), el archivo `motor.db` se abre solo para lectura y **no se modifica** (queda como respaldo) y no se vuelve a importar (queda anotado en `data.sistema`). `data/app.secret` se sigue usando para descifrar las claves de los orígenes y de los avisos: no lo borres.
- **Copia de seguridad:** `pg_dump -h 127.0.0.1 -U motor_grafico -n data -Fc motor_grafico -f respaldo.dump` (y guarda `data/app.secret`). Se restaura con `pg_restore`.

Para desarrollar la interfaz con recarga en caliente: `npm run dev` en la raíz (servidor, con reinicio automático) y `npm run dev` dentro de `client/` (Vite en :5173, que reenvía `/api` al 3502).

## Cómo se usa

1. **Orígenes → Nuevo origen:** elige el tipo; el formulario muestra los campos de ese motor. «Probar conexión» comprueba el acceso. Usa siempre un usuario de **solo lectura**.
2. **Paneles → Nuevo panel → + Widget:** elige el origen, escribe la consulta (según el tipo, ver abajo), pulsa «Probar consulta» y elige las columnas.
3. **Acomoda el tablero (Editar):** arrastra cada widget por su título, cambia su tamaño desde la esquina inferior derecha (rejilla de 12 columnas; los demás se acomodan solos y no se solapan), duplícalo o quítalo. Un panel puede tener varias **pestañas** (doble clic para renombrar). Fuera de edición, el ícono ⤢ de cada widget lo amplía; en pantallas angostas los widgets se apilan.
4. **Guardar.** Cada panel guarda su versión: si alguien más lo cambió antes, se avisa en vez de pisar sus cambios.

Tipos de widget: **barras** (horizontales, apiladas), **líneas**, **área**, **anillo** (con el total al centro y el porcentaje de cada parte), **medidor**, **tabla** (orden por columna, paginación, fila de totales) y **número (KPI)** con cálculo (suma, promedio, mínimo, máximo, primera/última fila o cantidad de filas) y tendencia de fondo opcional.

### Alertas

En **Alertas** (administradores y editores) se definen reglas que vigilan **un número** sacado de una consulta, por ejemplo «la suma de `kilos` de los últimos 7 días es mayor que 1.000»:

- **Qué se vigila:** un origen y una consulta (puede usar `$__desde` y `$__hasta` con el rango que elijas, o partir de una consulta guardada del catálogo), y cómo sacar el número: último valor, primero, suma, promedio, mínimo, máximo o cantidad de filas.
- **Cuándo se dispara:** condición (`>`, `>=`, `<`, `<=`, `==`, `!=`) contra un umbral, cada 1 minuto a 1 día, y opcionalmente tras varias revisiones seguidas para no avisar por un pico aislado.
- **Estados:** normal, vigilando (cumple pero aún no las veces pedidas), disparada, sin datos (la consulta no devolvió filas) y con error (el origen o la consulta fallaron). El servidor las revisa solo (cada `ALERTAS_TICK_MS`, 30 s por defecto, mira cuáles ya tocan) y «Evaluar ahora» fuerza una revisión.
- **Avisos:** solo cuando cambia el estado (se dispara, se resuelve o falla; no se repite mientras sigue igual). Siempre quedan en el **historial** de la alerta (últimos 200 cambios) y en la **campana** de la barra superior, que ven todos los usuarios con la cantidad de alertas disparadas (sin consultas ni direcciones). Opcionalmente se envía un `POST` con JSON a una dirección web (Slack, Teams, n8n…) con los campos `text`, `alerta`, `estado`, `severidad`, `valor`, `umbral`, `operador`, `origen` y `ts`; hay un botón de aviso de prueba.
- **Seguridad:** la dirección del aviso se guarda cifrada (como las claves de los orígenes), nunca se devuelve al navegador (solo el nombre del servidor), debe ser `http(s)` sin usuario ni contraseña, no sigue redirecciones y espera 8 s como máximo. Como los orígenes de tipo HTTP, apunta a donde quien edita decida: dalo solo a gente de confianza.
- Un aviso que falla no impide que la alerta se dispare: queda anotado en el historial. Las alertas se evalúan en el servidor mientras esté encendido (no hay avisos por correo todavía).

### Galería de tableros

La pantalla **Paneles** es una galería: cada tablero tiene una miniatura (un esquema de su primera pestaña, con el lugar y el tipo de cada widget; no usa datos reales), cantidad de widgets, pestañas y filtros. Se puede buscar por nombre o descripción y ordenar por nombre, últimos modificados o cantidad de widgets. Quien edita puede además:

- **Duplicar** un tablero (crea «… (copia)» con los mismos orígenes, pestañas y filtros).
- **Exportar** a un archivo `.json`. Incluye widgets, consultas, pestañas, rango y variables; **no incluye claves, tokens ni direcciones de servidores**: de cada origen solo guarda su nombre y tipo.
- **Importar** un archivo: se elige, para cada origen del archivo, uno propio del mismo tipo (se propone el de igual nombre) o «sin conectar». El tablero se crea completo o no se crea. Las consultas del archivo se ejecutan, en solo lectura, contra los orígenes elegidos: revisa los archivos que no sean tuyos.

### Editor de widgets (como Grafana)

**+ Agregar → Visualización** (o el lápiz de un widget) abre un editor a pantalla completa: **vista previa arriba** (con vista de gráfico o de tabla y la hora de la última ejecución), **consulta y datos abajo** (se ejecuta al salir del cuadro o con Mayús+Entrar; el divisor se arrastra para cambiar el alto) y **opciones a la derecha**, con buscador de opciones, secciones plegables y un selector de visualización con iconos.

- **21 tipos:** serie de tiempo, líneas, área, barras, barras horizontales, dispersión, histograma · torta, dona, embudo, mapa de árbol · estadística (KPI), indicador con meta, panel de indicadores, medidor, medidor de barras, estado · tabla, mapa de calor, radar · texto (Markdown seguro) e imagen (de la biblioteca), que no usan consulta.
- **Opciones estándar:** unidad (pesos, dólares, kg, toneladas, %, tiempo, bytes, personalizada…), decimales, mínimo y máximo, texto si no hay valor, tamaño de letra, descripción (ⓘ) y fondo transparente.
- **Umbrales y colores:** colores por valor (con botón «Semáforo»), líneas de umbral, paleta por widget, un color por serie o un color fijo.
- **Leyenda y tooltip:** posición, y valores calculados en la leyenda (último, promedio, mínimo, máximo, suma).
- Los KPI pueden compararse con la fila anterior o la primera (▲/▼ en verde o rojo según si subir es bueno) y los indicadores muestran el avance contra una meta.

### Actualización de los datos de cada panel

El propietario del panel o un administrador elige cada cuánto se actualizan los datos en **Configuración → General → Actualización de los datos**: cada minuto (por defecto), 2, 5, 10, 15 o 30 minutos, o cada hora. **El servidor lee el origen una sola vez por periodo** (alineado al reloj: 10:00, 10:05, 10:10… con 5 minutos) y todas las personas, y las presentaciones públicas, ven esa misma lectura: nadie puede forzar otra, así la base de datos recibe una consulta por periodo sin importar cuánta gente mire. Cada panel muestra «Datos de las 10:05 · próxima actualización a las 10:10». Quien edita el panel no puede cambiar la frecuencia. Si alguien elige otro filtro (rango o variables), esa combinación se lee una vez y se comparte igual.

### Pantallas pequeñas

La rejilla de 12 columnas se adapta al ancho que tiene el panel: en ancho medio pasa a 2 columnas y en angosto a una. Los títulos, textos, tablas e indicadores ajustan su tamaño al de cada tarjeta. Si una pestaña quedó abierta con una versión anterior del sistema, se recarga sola al cambiar de pantalla.

### Imágenes

**Imágenes** (administradores y editores) es una biblioteca compartida de logos, planos y fotos. Se arrastran los archivos o se eligen con «Elegir archivos…»: **PNG, JPG, WebP o GIF**, de hasta `MAX_IMAGE_MB` cada uno (5 MB por defecto, hasta 25), con un máximo de 12 000 px por lado y 80 megapíxeles; la biblioteca admite 500 MB en total. Las imágenes se guardan **dentro de PostgreSQL** (no en carpetas del disco).

- Cada tarjeta muestra tamaño, peso, quién la subió y **en qué tableros se usa**. Se puede ver en grande, renombrar y eliminar (solo quien la subió o un administrador). Si algún tablero la usa no se deja eliminar y se explica cuál (a quien no puede ver ese tablero solo se le dice cuántos son).
- **En un tablero:** **+ Agregar → Imagen** abre el selector de la biblioteca (también permite subir una nueva ahí mismo; doble clic usa la imagen al instante). Opciones: ajuste (*contener* se ve completa, *cubrir* llena y recorta, *estirar* llena y deforma), título, descripción y texto alternativo. Se ve igual en el tablero, ampliada y en las **presentaciones públicas**; allí el visitante solo puede pedir las imágenes que usan los tableros de esa presentación.
- **Exportar / importar:** el archivo exportado guarda solo la referencia de la imagen, no la imagen: en el mismo sistema se ve igual, en otro el widget avisa que la imagen no está.
- **Seguridad:** el tipo se decide por el **contenido** del archivo (no por el nombre ni lo que diga el navegador); se rechazan los SVG (pueden llevar código), los archivos truncados o de dimensiones absurdas. Cada imagen tiene una dirección imposible de adivinar, solo se sirve con sesión (o dentro de una presentación pública que la use), con `X-Content-Type-Options: nosniff` y una CSP que anula cualquier contenido activo. Subir está limitado a 40 imágenes por minuto por persona y cada subida, cambio de nombre y eliminación queda en **Auditoría**.

### Apariencia

Menú lateral (se reduce a iconos), reloj con fecha y hora en la barra superior y, en cada widget, la hora de sus datos. El botón del pincel abre **Apariencia**: tema claro/oscuro, color de acento, paleta de los gráficos (clásica, fría, cálida, vívida, pastel, apta para daltonismo, un solo color), fuente (moderna, redondeada, técnica, editorial, compacta), tamaño de letra y densidad. Se guarda en cada navegador. Las fuentes usan las instaladas en el equipo (no se descarga nada de internet).

### Configuración de cada tablero (permisos por persona)

Cada tablero tiene un propietario (quien lo crea; los administradores ven todo). Los tableros nuevos son **privados**. El botón **Configuración** (engranaje, en la tarjeta de la galería y arriba dentro del tablero; solo para el propietario y los administradores) abre un cuadro con dos pestañas.

**Permisos**

- **Acceso general:** solo quienes yo elija · todos pueden verlo · todos lo ven y los editores lo editan.
- **Permisos por persona:** una tabla con todos los usuarios activos y dos interruptores, **Ver** y **Editar** (editar incluye ver). Debajo del nombre dice qué puede hacer hoy cada persona y por qué («Puede editar», «Lo ve por el acceso general», «Solo puede ver: se le quitó editar», «Sin acceso»). Arriba de la tabla se resume cuántos editan, cuántos solo ven y cuántos no tienen acceso; con más de 8 personas aparece un buscador.
- Quien creó el tablero y los administradores tienen siempre acceso total (sus interruptores están fijos). Un usuario de solo lectura no puede recibir «editar». Con acceso general «todos lo ven», el interruptor *Ver* queda fijo; con «los editores lo editan», apagar *Editar* a una persona la deja solo en lectura en ese tablero.
- Nada se aplica hasta pulsar **Guardar permisos**; si se cierra con cambios pendientes, pide confirmación. Los permisos de una persona desactivada se conservan (no aparece en la tabla y, si se reactiva, los recupera).

**General:** nombre y descripción del tablero (se guardan aparte, sin pisar lo que otra persona esté editando) y datos de solo lectura: propietario, contenido, fecha de creación y de la última modificación.

Niveles: **ver** (mira los gráficos; el servidor no le envía consultas ni orígenes) · **editar** (modifica, duplica y exporta) · **propietario** (además elimina y configura). Quien no tiene acceso recibe «no encontrado», sin saber que el tablero existe. Los tableros que ya existían antes de esta versión quedan editables por todos los editores, como antes. Las presentaciones públicas siguen siendo cosa del administrador. Cada cambio de permisos, nombre o descripción queda en **Auditoría**.

### Auditoría

Los administradores tienen la pantalla **Auditoría**: ingresos (también los fallidos), cambios de clave, altas, cambios y bajas de usuarios y orígenes, presentaciones y cuándo se configura, comparte, exporta, importa o elimina un tablero, con usuario, fecha y dirección. No guarda contraseñas ni consultas. Se conservan los últimos 20 000 registros.

### Catálogo de datos

En **Datos** (administradores y editores) hay dos pestañas:

- **Orígenes y tablas:** el estado de cada origen (en línea con su tiempo de respuesta, o el motivo por el que no responde; «Revisar conexiones» lo repite), sus tablas o colecciones con las columnas y tipos, y «Ver muestra» con hasta 100 filas. Desde una tabla se puede «Guardar consulta».
- **Consultas guardadas:** consultas con nombre, descripción y origen para reutilizar. Se crean, prueban, editan y borran ahí mismo. En el editor de un widget, «Consulta guardada…» la trae al widget (se copia: cambiar el widget no cambia la guardada) y «Guardar en el catálogo» guarda la que se está escribiendo. Al borrar un origen se borran sus consultas guardadas.

### Rango de tiempo y filtros (variables)

Arriba de cada tablero hay un selector de **rango de tiempo** (últimos 15 minutos … todo el historial, o desde/hasta) y un selector por cada **variable** que defina el tablero (en «Editar → Filtros…»). Lo que elige quien mira viaja en la dirección (`?f=…`), así que se puede compartir ese mismo corte; «Limpiar filtros» vuelve a los valores por defecto del tablero.

Los filtros llegan a las consultas con estas marcas, que valen en SQL, MongoDB y HTTP:

| Marca | Qué pone |
|---|---|
| `$__desde`, `$__hasta` | inicio y fin del rango, como fecha y hora del motor (hora local del servidor; en Oracle `TIMESTAMP '…'`) |
| `${nombre}` | los valores elegidos de la variable, listos para `IN (${nombre})` |

Ejemplo: `SELECT dia, SUM(kilos) AS kilos FROM recepciones WHERE fecha >= $__desde AND fecha < $__hasta AND servicio IN (${servicio}) GROUP BY dia`. En MongoDB se usan dentro de comillas (`"$gte": "$__desde"`, `"$in": ["${servicio}"]`); en HTTP van codificadas en la URL. Un widget cuya consulta no tiene marcas no cambia con los filtros. Cada variable saca sus opciones de una consulta (primera columna, hasta 500 valores) o de una lista escrita, puede permitir elegir varios y tener valores por defecto.

**Seguridad:** quien mira solo puede elegir valores que sean opciones de la variable (el servidor rechaza cualquier otro), los textos se escapan según el motor y se rechazan los que llevan barra invertida o caracteres de control. En las presentaciones públicas el visitante no cambia filtros: se usan siempre los valores por defecto. El rango relativo se calcula sobre el último minuto cerrado, así que sigue compartiendo la lectura por minuto.

Los datos de un panel se piden juntos y el servidor lee cada consulta **una sola vez por minuto**, comparta quien comparta la pantalla. La página se renueva sola al cerrar cada minuto.


### Constructor de consultas (sin escribir SQL)
En el editor de un widget, con un origen PostgreSQL, MySQL/MariaDB, SQL Server u Oracle, la pestaña **Consulta** tiene dos modos: **Constructor** y **Código**.

- **Constructor:** eliges la tabla (se ven como `esquema.tabla`) y el sistema muestra sus campos con su tipo. Armas **Campos** (con cálculo: contar, contar distintos, suma, promedio, mínimo, máximo, y un nombre para el resultado), **Filtrar** (igual, distinto, mayor, menor, contiene, en lista, vacío…), **Agrupar por**, **Ordenar** y el **límite de filas**. Si la tabla tiene un campo de fecha, puede filtrarse con el rango de tiempo del tablero. Debajo, «Ver el SQL generado» muestra la consulta real, que se ejecuta sola al cambiar algo.
- **Código:** escribes el SQL a mano. «Ver los campos de» muestra los campos de una tabla y, al hacer clic, se insertan ya entre comillas en la consulta.
- Al pasar de Código a Constructor se rearma la consulta y se reemplaza lo escrito a mano (pide confirmación). Al revés, la consulta queda tal cual.
- El valor de un filtro puede ser fijo o **un filtro del tablero** («Filtro: productor»), así el widget responde al selector de arriba.
- Lo elegido en el constructor se guarda con el widget (`config.editor`): al volver a abrirlo está como se dejó. Los valores escritos se escapan, no se pegan como código.

### Filtros del tablero (campos dinámicos)
En **Filtros…** cada variable es un selector arriba del tablero. Para crearla desde un campo de una tabla: elige el origen, la **tabla** y el **campo**; el sistema arma la consulta de opciones (valores distintos, hasta 500), el nombre y el título. Se puede elegir uno o varios valores y se usan en las consultas como `${nombre}`, o desde el constructor con «Filtro: …».


**Controles propios.** Ninguna ventana ni control es del navegador: los avisos y confirmaciones (eliminar, descartar, pedir un nombre), los desplegables, el calendario con hora, el selector de color, los globos de ayuda y el aviso de «completa este campo» son del propio sistema, con el mismo estilo en todas las pantallas. Se manejan con teclado (flechas, Enter, Esc) y funcionan igual en cualquier navegador. Lo único que sigue siendo del sistema operativo es la ventana para elegir un archivo al importar un tablero (no se puede reemplazar), que se abre desde un botón propio o arrastrando el archivo.

**Fuentes.** Inter va incluida en `client/public/fuentes` (licencia SIL OFL, 133 KB, sin conexión a internet). «Moderna» y «Apple (San Francisco)» la usan donde no existe San Francisco.

**Colores.** El tema oscuro tiene tres fondos (Apariencia → «Fondo del tema oscuro»): **Océano** (azul tenue, el de origen), **Zafiro** (azul algo más profundo) y **Medianoche** (casi negro). Son azules apagados, de poca saturación: el color queda para los acentos y los gráficos, que se aclaran solos para leerse bien sobre cada fondo.

**Pantalla de entrada.** El cielo cambia con la hora de ese equipo: claro de día y más oscuro de noche, pasando por el amanecer y el atardecer. Las dos olas del fondo son «Producción» y «Despacho», con su indicador de siempre, que ahora se mueve con el reloj sin escribir la hora: el de arriba recorre el día (de 0 a 24 h) y el de abajo la hora (de 0 a 60 min); lo ya transcurrido va más vivo. Al mover el ratón aparece la guía que lee ambas series. Para ver cómo luce a otra hora se agrega `?hora=22:30` a la dirección de `/login`.

## Usuarios y presentaciones públicas

- **Usuarios** (solo administradores): crear, cambiar rol (administrador / editor / solo lectura), desactivar, restablecer contraseña y eliminar. Siempre queda al menos un administrador activo. Desactivar o restablecer cierra las sesiones de esa persona. Cada usuario cambia su contraseña desde el menú de su nombre → «Mi cuenta» (mínimo 10 caracteres); eso cierra sus otras sesiones.
- **Presentaciones** (solo administradores): un enlace `/p/<código secreto>` que muestra uno o varios paneles en rotación, **sin iniciar sesión**. Opciones: orden de los paneles, segundos por panel, contraseña, fecha de vencimiento, desactivar y «Renovar enlace» (el anterior deja de servir). La vista pública tiene pantalla completa (F), pausa (espacio) y cambio de panel con las flechas; los controles se esconden solos.
- Lo que ve quien tiene el enlace: gráficos y datos de esos paneles. No recibe consultas, orígenes ni mensajes de error de las bases. Las contraseñas de presentaciones se bloquean tras 10 intentos fallidos (15 minutos) y no se indexan en buscadores.
- En la vista pública, si el panel tiene varias pestañas, se recorren una a una (cada una dura los segundos configurados) y luego se pasa al panel siguiente.
- **Lista pública (`/p`):** una presentación marcada «Mostrarla en la lista pública» aparece en esa página como una tarjeta cuadrada con su nombre y un esquema de cómo se distribuye (nunca datos ni títulos de los widgets; las que tienen contraseña solo muestran un candado y el nombre); cualquiera que abra la dirección puede entrar (las que tienen contraseña la piden). Por defecto ninguna se lista. El login muestra el acceso a esa lista solo si hay alguna.
- Para abrir el enlace desde otros equipos el servidor debe ser alcanzable (ver abajo); con `127.0.0.1` solo funciona en este computador.

## Tipos de origen y consultas

**PostgreSQL:** la conexión pide servidor, puerto, **base de datos**, usuario y contraseña. El **esquema es opcional**: vacío, el catálogo muestra las tablas de todos los esquemas como `esquema.tabla` y las consultas se escriben así (`select * from datalake.ventas`); con un esquema elegido, sus tablas se usan sin el prefijo (y `public` queda de respaldo).

| Tipo | Consulta del widget | Notas |
|---|---|---|
| PostgreSQL, MySQL, MariaDB, Oracle | `SELECT` / `WITH` | Transacción de solo lectura. Oracle: modo «thin», requiere 12.1+; el servicio va en «Base de datos». |
| SQL Server | `SELECT` / `WITH` (T-SQL) | El servidor admite `SERVIDOR\INSTANCIA`. SQL Server no tiene sesión de solo lectura: la protección es el usuario (`db_datareader`). |
| MongoDB | JSON: `{"coleccion": "ventas", "pipeline": [ … ]}` | Se rechazan `$out`, `$merge`, `$function`, `$where` y similares. Puerto vacío = `mongodb+srv`. |
| API HTTP / JSON | `GET /ruta?x=1` y, opcional, `datos: data.items` | Autenticación Bearer, cabecera, Basic o parámetro. `POST` solo si el origen lo permite (cuerpo JSON tras una línea vacía). |

El conector HTTP no sigue redirecciones, limita la respuesta a 10 MB y 20 s, no deja que la ruta salga de la dirección base y rechaza direcciones de enlace local (`169.254.x.x`, servicios de metadatos de la nube). Las direcciones privadas y `localhost` sí se permiten, porque suelen ser APIs internas: crear orígenes es una acción de administración/edición.

## Acceso desde la red (otros PC y otras VLAN)

Por defecto escucha solo en `127.0.0.1`. Para abrirlo a la red:

```powershell
.\scripts\instalar.ps1 -AccesoRed -Https
```

Pone `HOST=0.0.0.0`, crea un certificado propio (`certs\`, 5 años) y te muestra las direcciones para entrar desde otros equipos. Sin HTTPS la contraseña viaja sin cifrar; los navegadores avisarán que no conocen un certificado propio (usa uno de tu empresa con `TLS_PFX`, o `TLS_CERT` y `TLS_KEY`, para evitarlo). Para llegar desde otras VLAN hacen falta dos permisos de red que dependen de tu infraestructura:

1. **Firewall de Windows** de este equipo (PowerShell como administrador): `New-NetFirewallRule -DisplayName 'Motor Grafico' -Direction Inbound -Protocol TCP -LocalPort 3502 -Action Allow -Profile Domain,Private` (añade `-RemoteAddress 192.168.10.0/24,192.168.20.0/24` para limitarlo a ciertas redes).
2. **Enrutador o firewall de la red**: debe permitir el puerto 3502 de esas VLAN hacia este equipo.

Con una clave de administrador larga. Tras 10 intentos fallidos, esa dirección queda bloqueada 15 minutos.

## Estructura

```
server/
  index.js            arranque (HTTP/HTTPS en PORT, 3502 por defecto)
  app.js              Express: cabeceras de seguridad, API, archivos del cliente
  auth.js             usuarios (scrypt), sesiones por cookie, bloqueo, roles admin/editor/lector
  store.js            conexión a PostgreSQL (esquema data), transacciones y migraciones al arrancar
  esquema.js          migraciones numeradas: las tablas del sistema
  importar-sqlite.js  copia única y verificada de un data/motor.db antiguo hacia PostgreSQL
  imagenes.js         biblioteca de imágenes (bytea), validación por contenido, cuotas y uso por tablero
  cifrado.js          contraseñas de origen con AES-256-GCM
  origenes.js         validación y guardado de orígenes
  consultas.js        ejecución con caché por minuto
  sql-guard.js        revisión del SQL escrito por el usuario
  paneles.js          paneles, pestañas, widgets (tipo, posición en la rejilla), variables y sus datos
  alertas.js          alertas: reglas, evaluación periódica, historial y avisos
  intercambio.js      duplicar, exportar e importar tableros
  catalogo.js         consultas guardadas y estado de los orígenes
  macros.js           rango de tiempo y variables dentro de las consultas ($__desde, ${nombre})
  usuarios.js         administración de usuarios
  presentaciones.js   enlaces públicos con rotación, contraseña y vencimiento
  conectores/         un archivo por motor (postgres, mysql, sqlserver, oracle, mongodb, http) + comun.js
client/               React + Vite + ECharts (src/lib/rejilla.js: geometría de la rejilla; src/pages/Login.jsx: pantalla de entrada)
```

## Seguridad

- Las consultas SQL pasan una revisión (una sola sentencia, solo `SELECT`/`WITH`, sin funciones que lean archivos o cambien ajustes) y además se ejecutan en una transacción `READ ONLY` con límite de tiempo y de filas. La protección real es el usuario de solo lectura de la base.
- La contraseña de un origen nunca vuelve al navegador. Si cambias servidor, puerto o usuario hay que escribirla de nuevo.
- Las escrituras exigen JSON y el mismo origen; la cookie de sesión es `HttpOnly` y `SameSite=Lax`.
- Límites de uso: por dirección (1 500 peticiones por minuto en general, 240 en lo público, 30 intentos de ingreso) y por usuario en lo costoso (90 pruebas de consulta por minuto). Al pasarse responde 429 con el tiempo de espera.
- Cada origen recibe como máximo 4 consultas a la vez (el resto espera su turno), y los resultados en memoria tienen tope. Un tablero con muchos widgets no tumba una base.
- Los avisos (webhook) no pueden apuntar a direcciones de metadatos de la nube. Cabeceras: CSP, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy`. Los orígenes y sus tablas solo los ven quienes editan.
- Las respuestas se envían comprimidas (gzip) y las librerías pesadas (React, ECharts) van en archivos aparte que el navegador guarda.
- Los datos del sistema están en PostgreSQL (copia con `pg_dump`, ver arriba); `data/app.secret` y `.env` no se versionan: guárdalos también, porque sin `app.secret` no se pueden descifrar las claves de los orígenes.

## Estado

Fases 1, 2 y 4 de 5 (más usuarios y presentaciones públicas adelantados de la fase 5): servidor, login interactivo, constructor de tableros (rejilla arrastrable, pestañas, siete tipos de widget), rango de tiempo y variables, catálogo de datos con consultas guardadas, galería de tableros (miniaturas, duplicar, exportar e importar), editor de widgets estilo Grafana con 20 tipos de gráfico, apariencia configurable, alertas con avisos por webhook, tableros compartidos por usuario, auditoría, biblioteca de imágenes, datos del sistema en PostgreSQL y siete tipos de origen. PostgreSQL y el conector HTTP están probados de extremo a extremo; MySQL, MariaDB, SQL Server, Oracle y MongoDB están probados solo en validación de consultas y manejo de errores de conexión, **no contra un servidor real**. Pendiente: Excel/CSV, instalación como tarea de Windows.

## Licencia

Software libre bajo la **GNU Affero General Public License v3** (AGPL-3.0): puedes usarlo, estudiarlo, modificarlo y compartirlo; si publicas una versión modificada, incluso ofrecida como servicio por red, debes entregar su código fuente bajo la misma licencia. Texto completo en [LICENSE](LICENSE).

Copyright (C) 2026 marcelorodrigodb-ti. Las fuentes Inter de `client/public/fuentes` tienen su propia licencia (SIL OFL, ver `Inter-LICENSE.txt`).
