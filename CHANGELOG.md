# Cambios

## 1.0.72
- Tablas: el widget ahora respeta «Tamaño de letra» (Mínima a Gigante); antes lo ignoraba y siempre se veía igual.

## 1.0.71
- Barras con números dentro: el número solo se escribe si cabe en la barra; si el texto es más ancho que la barra se oculta y aparece cuando la barra tiene espacio (por ejemplo, al agrandar el widget). Antes se veía encimado en las barras cortas.

## 1.0.70
- Paneles: un widget se puede descargar como archivo JSON (botón ⭳ de la tarjeta, en modo edición) y subir a otro panel con «+ Agregar → Importar widget (JSON)…». El archivo no lleva claves ni direcciones; el origen se reconoce por nombre y tipo.

## 1.0.69
- Widget de texto: la letra se adapta al tamaño del widget. «Automático» y «Gigante» llenan el ancho y el alto disponibles; Muy grande, Grande, Normal, Chica y Mínima son proporciones de ese tamaño. Se reajusta sola al cambiar el tamaño del widget o el texto.

## 1.0.68
- Reloj: el texto se adapta al ancho y alto del widget. «Gigante» llena el espacio disponible, y el resto de tamaños son proporciones de él; sin elegir, ocupa cerca de las tres cuartas partes. Vale para la hora, la fecha y la semana.

## 1.0.67
- Paneles: se puede copiar un widget (botón ⎘ de la tarjeta, en modo edición) y pegarlo en otro panel o pestaña con el botón «Pegar» de la barra de edición. La copia lleva toda su configuración.

## 1.0.66
- Presentaciones públicas: las pantallas abiertas se actualizan solas (en unos 20 s) cuando cambia la presentación (paneles nuevos, orden, tiempos, nombre) y se recargan completas cuando el sistema se actualiza de versión. Nuevo «Recargar las pantallas» en el menú ⋯ de cada presentación para forzar la recarga.

## 1.0.65
- Reloj: el color del texto del widget ahora sí se aplica; además hay color propio para la hora y para la fecha/semana, tamaño propio para la hora, la fecha y la semana, y formato de fecha a elegir (larga, sin día, abreviada, dd/mm/aaaa, dd-mm-aaaa, aaaa-mm-dd, mm/dd/aaaa).

## 1.0.64
- Presentaciones: corregido el error «Un panel no tiene pestañas» al guardar paneles antiguos que solo tienen la pestaña «Principal» implícita.

## 1.0.63
- Presentaciones públicas: en el modo oscuro, «activa» y «pantallas conectadas» usan un verde claro y se distinguen bien (el tema claro conserva el verde profundo).

## 1.0.62
- Presentaciones públicas: la etiqueta «activa» lleva un círculo verde, igual que el de pantallas conectadas.

## 1.0.61
- Presentaciones públicas: el estado «activa» se ve en verde y cada tarjeta indica cuántas pantallas la tienen abierta ahora (cada pantalla avisa cada 30 s; se cuenta si avisó en el último minuto y medio). La lista se actualiza sola cada 20 s.

## 1.0.60
- Presentaciones públicas: tarjetas más limpias. Solo quedan «Abrir» y «Copiar enlace» a la vista, con una sola dirección (la de la red si existe); Editar, Ocultar/Activar, Renovar y Eliminar pasan al menú ⋯.

## 1.0.59
- Selector de fecha: ya no se ve como un recuadro alto; tiene la altura de un campo normal.

## 1.0.58
- Editor de presentaciones: ventana más ancha y cada diapositiva en una sola fila ordenada (número, panel, pestaña, segundos y botones), con encabezados de columna.

## 1.0.57
- Presentaciones públicas: ahora son una lista ordenada de diapositivas. Cada una es un panel con la pestaña que elijas (si el panel tiene una sola, queda esa) y, si quieres, su propio tiempo. El mismo panel se puede agregar varias veces con pestañas distintas. Las presentaciones anteriores se convierten solas: una diapositiva por cada pestaña.

## 1.0.56
- Presentaciones públicas: cada panel puede tener sus propios segundos (los paneles importantes se quedan más tiempo) y, si el panel tiene varias pestañas, se eligen cuáles se muestran. Lo que no se indica usa el tiempo general y todas las pestañas. Nueva migración de base (columna `detalle`).

## 1.0.55
- Actualizador: la comprobación de la versión en marcha usa curl.exe; en equipos con HTTPS propio daba «sin respuesta» aunque el servidor ya estuviera con la versión nueva.

## 1.0.54
- Corrección: en las pantallas públicas el botón de volver quedó vacío (se ocultaba también el logo); ahora muestra el icono del sistema.

## 1.0.53
- Pantallas públicas: el botón de volver a Presentaciones muestra solo el icono del sistema (con la descripción al pasar el mouse).

## 1.0.52
- Instalación limpia más robusta (INSTALAR.bat), pensada para un PC que ya tiene otros sistemas:
  - Valida lo que ya hay (Node.js, Git, PostgreSQL y su puerto) y solo instala lo que falta; un Node de la carpeta de un usuario no sirve para el arranque con el PC y se instala el global.
  - Revisa el espacio en C: y deja un registro en `data\instalacion.log`.
  - Si el puerto 3502 ya lo usa otro programa, elige el siguiente libre. Si PostgreSQL escucha en otro puerto, lo detecta; si estaba en inicio manual, lo deja automático.
  - La base se crea de forma repetible (no falla si ya existe el usuario o la base y no toca otras bases).
  - Por defecto queda abierto a otras VLAN con HTTPS; el firewall usa todos los perfiles de red.
  - El arranque con el PC corre como servicio del sistema: sin iniciar sesión y sin pedir contraseñas; se vuelve a levantar solo si falla (reintentos y un vigilante cada 5 minutos).
  - `.env` y `certs` quedan legibles solo para el sistema y los administradores.

## 1.0.51
- Configuración del panel: nueva opción «Filtros e historial en tamaño completo» (barra a todo el ancho con controles más grandes).

## 1.0.50
- Corrección: «Fondo transparente» no se veía en el estilo corporativo (la tarjeta seguía blanca); ahora es transparente en todos los estilos.

## 1.0.49
- Widgets: nuevas opciones «Color del texto», «Color del título» y «Color de fondo» (junto a «Fondo transparente»), con botón para volver al automático.

## 1.0.48
- Menú lateral reducido: el nombre de cada opción aparece hacia la derecha del icono (antes salía hacia arriba y se cortaba).

## 1.0.47
- Cabecera del panel: el icono de salir queda a la izquierda del título, al mismo nivel que los iconos de la derecha.

## 1.0.46
- Cabecera del panel: «← Paneles» pasa a ser un icono de salir, y Configuración, Pantalla completa y Editar quedan solo con icono (con su descripción al pasar el mouse).

## 1.0.45
- Panel con varias pestañas: selector «Rotación» (apagada, 10, 20 o 30 s). En pantalla completa el panel cambia solo de pestaña; cada panel recuerda su intervalo en el navegador.

## 1.0.44
- Panel: botón «Pantalla completa» junto a Editar. Oculta el menú y la barra superior y deja solo el panel; se sale con el mismo botón o con Esc.

## 1.0.43
- Widgets: nueva opción «Ocultar el título del widget». En la vista normal no se ve la cabecera (el botón de ampliar aparece al pasar el mouse); al editar el panel el título sigue visible para poder moverlo.

## 1.0.42
- Diseño del panel: se quitan las líneas horizontales de fondo del modo edición; los widgets siguen encajando en la rejilla fina.

## 1.0.41
- Reloj: nueva opción «Incluir número de semana» (semana ISO, según la zona horaria elegida).

## 1.0.40
- Gráficos cartesianos: se puede inclinar los números del eje y los nombres de las categorías (horizontal, 30°, 45°, 60° o vertical). Los números del eje que se encimaban ahora se ocultan solos.

## 1.0.39
- Los números del eje se ven completos (70.000) en vez de abreviados (70 k). Quien prefiera la forma corta activa «Abreviar los números del eje» en las opciones del gráfico.

## 1.0.38
- Barras con números dentro (apiladas o no): los segmentos muy chicos ya no escriben su número encima de los demás. Nueva opción «Ocultar números de segmentos chicos (% del eje)», 6 % por defecto; el número sigue saliendo al pasar el mouse.

## 1.0.37
- Medidor: nuevo estilo «Anillo con zonas de color por fuera» (arco fino con los umbrales y, por dentro, el relleno hasta el valor, con el mínimo y el máximo en los extremos), como en Grafana.

## 1.0.36
- **Letra de cada widget:** nueva opción «Fuente del texto» (moderna, Apple, redondeada, técnica, editorial o compacta) y «Tamaño de letra» ampliado (mínima a gigante). El tamaño también agranda el título de la tarjeta.
- **Medidor:** nuevo «Estilo del medidor» (relleno de color hasta el valor, o aguja estilo velocímetro con zonas de color) y «Números de la escala» (sin números, solo mínimo y máximo, o completa). Por defecto ya no muestra los números de 10 en 10.

## 1.0.35
- **Rejilla fina en el diseño de los paneles:** ahora hay 48 columnas y filas de 14 px (antes 12 columnas y filas de 70 px), así que un widget se puede agrandar o achicar de a poco y moverlo con más precisión. En el editor, Ancho (de 48) y Alto (unidades de 14 px) son números, con medidas rápidas.
- Los tableros guardados se convierten solos al arrancar, sin cambiar cómo se ven; antes de convertir se deja una copia en la carpeta de datos (`respaldo-paneles-antes-rejilla-fina-….json`). Los archivos exportados con la rejilla anterior se convierten al importarlos.

## 1.0.34
- Login en tema claro con los colores vivos del módulo Paneles: fondo celeste y violeta suave, tarjeta blanca con franja azul, botón azul degradado, mini gráficas con colores vivos y base continua en azul.

## 1.0.33
- Login con paleta nueva: índigo oscuro con violeta y rosa suave en todo (fondo, tarjeta, icono, botón y mini gráficas).
- Las barras de abajo pasan a ser un solo cuerpo continuo, de un solo color, que ondula despacio.

## 1.0.32
- Login: colores suaves en las barras del fondo (turquesa, azul, violeta, ámbar, coral y menta) y en las mini gráficas laterales.

## 1.0.31
- Login: cuatro mini gráficas decorativas (líneas, anillo, barras y medidor) que flotan a los lados de la tarjeta.

## 1.0.30
- Login: los tonos negro y verde pasan a azul navy y azul turquesa (fondo, tarjeta, barras, icono y botón).

## 1.0.29
- Login: se vuelve al aspecto de la 1.0.27 (barras suaves y tarjeta sin los retoques de la 1.0.28).

## 1.0.28
- Login más cuidado: brillo verde suave detrás de la tarjeta, borde y sombra refinados, campos y botones redondeados, y el fondo con barras finas y redondeadas con un punto luminoso arriba.

## 1.0.27
- Login: las barras del fondo son más tenues, más bajas y se mueven despacio (ya no parecen un medidor de volumen).

## 1.0.26
- Login: fondo negro, tarjeta de acceso al centro y barras verdes que laten como el volumen de un ecualizador (reaccionan al mouse). Se quitaron las ondas y las demás gráficas.

## 1.0.25
- Login: el fondo ahora tiene varias gráficas en movimiento: barras que suben y bajan, una gráfica de líneas «en vivo», un anillo con porciones que cambian y las ondas con puntos.

## 1.0.24
- Login: el fondo de puntos se cambió por ondas que fluyen como una gráfica de líneas, con puntos de datos, y que se levantan donde pasa el mouse.

## 1.0.23
- Login: colores más cercanos a la referencia (violeta arriba a la izquierda, azul intenso y celeste abajo a la derecha), mejor contraste en el recuadro de descripción y todo centrado en la altura.
- Los puntos del fondo se acercan al mouse y se unen a él con líneas.

## 1.0.22
- Login rediseñado en dos mitades: a la izquierda el título y las secciones del sistema (Paneles, Presentaciones, Orígenes, Alertas, que cambian solas), a la derecha la tarjeta de acceso con icono de usuario.
- Fondo azul fijo con puntos unidos por líneas en movimiento (constelación), igual de día y de noche.

## 1.0.21
- Login: se quitó el icono flotante de pantallas públicas (queda el botón «Ver pantallas públicas» del cuadro central) y el cuadriculado del fondo.

## 1.0.20
- Lista pública: tarjetas más completas (banda con degradado, icono, estado «En vivo», cantidad de paneles y botón «Abrir»).
- El botón de volver usa el logo del sistema.

## 1.0.19
- Pantallas públicas: al abrir una presentación hay un botón «Presentaciones» para volver a la lista.
- Las tarjetas de la lista pública usan el mismo estilo que las de Paneles (franja de color, icono y «Abrir»).

## 1.0.18
- **Tipos de gráfico nuevos:** barras apiladas, barras y línea (segundo eje), cascada, burbujas, velas, flujo (Sankey), velocímetro, tarjeta con tendencia y **Ranking / Podio** (1.º, 2.º y 3.º con color propio, el resto en lista, orden de más alto a más bajo o al revés).
- **Números en las barras:** nueva opción «Dónde van los números»: fuera de la barra, dentro de ella o solo al pasar el mouse. Los ceros ya no se escriben (antes se amontonaban al final de la barra).
- Las tarjetas con pestañas guardan su nombre con claves propias (`tarjeta_grupo`, `tarjeta_pestana`) para no chocar con la columna «Agrupar por» de dispersión y mapa de árbol. Las tarjetas con pestañas creadas en 1.0.8–1.0.17 hay que volver a agruparlas.

## 1.0.17
- **Widget Reloj** (menú «Agregar > Reloj»): hora y fecha con la zona horaria que elijas, formato 24 o 12 horas, segundos y fecha opcionales y una etiqueta.

## 1.0.16
- 16 iconos nuevos para los paneles, del mundo agroindustrial: cereza, naranja, manzana, uva, cajas, pallet, avión, barco, campo, contenedor, frío, riego, clima, planta, peso y cosecha.

## 1.0.15
- Paneles: se quitaron las vistas «Con vista previa» y «Lista»; queda solo la de tarjetas.

## 1.0.14
- Tarjetas de Paneles: la franja de color sigue la curva del borde, todas las de una fila tienen la misma altura y las etiquetas usan el color del panel con tonos más suaves.

## 1.0.13
- Cada panel puede tener **color, icono y etiquetas** propios (Configuración > General). Se ven en su tarjeta de la lista de Paneles.
- La portada de Paneles es más pequeña.

## 1.0.12
- **Paneles rediseñado:** portada con saludo, buscador, filtros (Todos, Favoritos, Públicos, Privados, Puedo editar), grupos, tarjetas con franja de color, estrella de favorito y «Abrir →». Tres formas de verlos: tarjetas, con vista previa y lista. Las acciones (Configuración, Mover a un grupo, Duplicar, Exportar, Eliminar) están en el menú «⋯». Los favoritos se guardan en cada navegador.

## 1.0.11
- **Grupos de paneles:** la lista de Paneles tiene una fila de pestañas («Todos», cada grupo y «Sin grupo»). Cada panel se mueve a un grupo con el botón «Grupo» de su tarjeta o desde Configuración > General. Se sugieren Producción, Stock, Calidad, Personal y Otros. «Todos» siempre muestra todos los paneles.

## 1.0.10
- Al editar un tablero, cada tarjeta tiene el botón **«+ Pestaña»**: la convierte en tarjeta con pestañas y abre el editor para el gráfico de la pestaña nueva. Las tarjetas con pestañas muestran una etiqueta con su nombre.

## 1.0.9
- Tarjetas con pestañas: basta un gráfico para tener su pestaña, cada pestaña tiene nombre propio y el editor sugiere las tarjetas ya creadas.

## 1.0.8
- **Estilo «Corporativo»** (Apariencia > Estilo de las tarjetas): tarjetas planas con franja de color en el título, números grandes, tablas con encabezado en mayúsculas y cabecera de presentación con botones redondos. Para pantallas de sala: `/p/<token>?estilo=corporativo&tema=claro`.
- **Gráficos por pestañas:** en el editor, el campo «Grupo de pestañas» une varios widgets con el mismo nombre en una sola tarjeta, con una pestaña por gráfico (al editar siguen separados).

## 1.0.7
- **Gráficos de torta, anillo, embudo, mapa de árbol y mapa de calor sin marco oscuro:** las porciones se separan con el color de la tarjeta, así se ven limpias.
- Colores de la paleta clásica más suaves (menos saturados) y anillos más finos.

## 1.0.6
- **El programa ya no queda en Descargas.** El instalador y el actualizador, si se ejecutan desde una carpeta de usuario (Descargas, Escritorio…), copian el programa a una carpeta fija (`C:\MotorGrafico`) y siguen desde ahí. Una instalación ya hecha en Descargas se **migra sola** con `ACTUALIZAR.bat`: se detiene el servidor, se copian el programa, el `.env`, los datos y los certificados, y la tarea de arranque pasa a apuntar a la carpeta nueva. Después la carpeta descargada se puede borrar.
- Los `.bat` ya no dejan la carpeta de Descargas «en uso» (no se quedan posicionados en ella).

## 1.0.5
- **Actualizar más seguro:** `ACTUALIZAR.bat` baja primero la última versión del programa de actualización (así un error en un actualizador viejo ya no impide actualizar), deja un registro en `data\actualizacion.log`, vuelve a registrar la tarea de arranque si apuntaba a otra carpeta, y al terminar comprueba que el servidor en marcha responde con la versión nueva (avisa en rojo si no). Si los archivos ya estaban al día pero el servidor usa otra versión, lo reinicia.

## 1.0.4
- **Paneles** más pulido: cabecera con icono, barra de búsqueda en una caja, tarjetas con franja de color según estén compartidas o privadas, miniaturas con brillo suave, datos del tablero (widgets, pestañas, filtros) como etiquetas de color y botones con su propio color.
- **Iconos de color neón suave** en el menú lateral (cada sección tiene el suyo, con brillo al pasar el mouse o estar activa); en el tema claro se usan tonos más oscuros y sin brillo.

## 1.0.3
- **Fuentes de datos** rediseñada: a la izquierda los orígenes (con su estado y sus consultas guardadas) y a la derecha los datos de la tabla o consulta elegida, con chips de campos por tipo, encabezados fijos, «Ver 100 filas más», «Consultar con SQL» y **Crear tablero** con un clic.
- **Presentaciones públicas** en tarjetas: paneles, rotación, acceso y vistas a la vista, con la dirección en este equipo y la dirección para otros equipos de la red, listas para copiar.
- El nombre del sistema con su **versión** aparece en el login y en la barra superior.

## 1.0.2
- Presentaciones públicas: botón **Copiar enlace externo**, que arma el enlace con la dirección IP de este equipo (no «localhost») para compartirlo con otros PC de la red. Si hay varias direcciones deja elegir y avisa cuando el servidor solo acepta conexiones locales.
- `ACTUALIZAR.bat` funciona como administrador y también en instalaciones hechas desde el `.zip` (sin Git): descarga la última versión y la copia encima sin tocar `.env`, `data` ni `certs`.

## 1.0.1
- Primera versión publicable: se instala en otro equipo con un archivo `.bat` (`instalar-desde-github.bat` o `INSTALAR.bat`), que instala Node.js y PostgreSQL si faltan; también `scripts\instalar.ps1`. `ACTUALIZAR.bat` y `ADMINISTRAR.bat` para el día a día.
- Base del sistema en PostgreSQL (esquema `data`) con importación única desde la versión anterior (SQLite).
- Biblioteca de imágenes y widget «Imagen».
- Actualización compartida: el servidor lee una vez por periodo (1 a 60 min, fijado por panel) y todos ven lo mismo; cada panel muestra la hora de su próxima actualización. Sin botón manual.
- Acceso desde la red (`-AccesoRed`, `-Https`) y arranque con el encendido del PC (`-InicioConElPc`).
- Rejilla y textos que se adaptan al tamaño disponible.
- Arranque automático con Windows (tarea programada) y reinicio si el servidor se cae.
