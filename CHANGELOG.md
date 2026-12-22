# Cambios

## 1.0.1
- Primera versión publicable: se instala en otro equipo con `scripts\instalar.ps1`.
- Base del sistema en PostgreSQL (esquema `data`) con importación única desde la versión anterior (SQLite).
- Biblioteca de imágenes y widget «Imagen».
- Actualización compartida: el servidor lee una vez por periodo (1 a 60 min, fijado por panel) y todos ven lo mismo; cada panel muestra la hora de su próxima actualización. Sin botón manual.
- Acceso desde la red (`-AccesoRed`, `-Https`) y arranque con el encendido del PC (`-InicioConElPc`).
- Rejilla y textos que se adaptan al tamaño disponible.
- Arranque automático con Windows (tarea programada) y reinicio si el servidor se cae.
