# Cambios

## 1.0.1
- Primera versión publicable: se instala en otro equipo con un archivo `.bat` (`instalar-desde-github.bat` o `INSTALAR.bat`), que instala Node.js y PostgreSQL si faltan; también `scripts\instalar.ps1`. `ACTUALIZAR.bat` y `ADMINISTRAR.bat` para el día a día.
- Base del sistema en PostgreSQL (esquema `data`) con importación única desde la versión anterior (SQLite).
- Biblioteca de imágenes y widget «Imagen».
- Actualización compartida: el servidor lee una vez por periodo (1 a 60 min, fijado por panel) y todos ven lo mismo; cada panel muestra la hora de su próxima actualización. Sin botón manual.
- Acceso desde la red (`-AccesoRed`, `-Https`) y arranque con el encendido del PC (`-InicioConElPc`).
- Rejilla y textos que se adaptan al tamaño disponible.
- Arranque automático con Windows (tarea programada) y reinicio si el servidor se cae.
