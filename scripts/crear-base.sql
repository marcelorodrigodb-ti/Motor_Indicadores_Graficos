-- Crea el usuario y la base de Motor Gráfico en PostgreSQL. Se ejecuta UNA vez, con un usuario administrador de PostgreSQL:
--   psql -h 127.0.0.1 -U postgres -v clave="LA_CLAVE_DEL_.ENV" -f scripts/crear-base.sql
-- (scripts\instalar.ps1 genera la clave, la deja en .env y te muestra este comando ya armado.)

-- Un usuario común: sin superusuario, sin crear bases ni usuarios, con tope de conexiones.
CREATE ROLE motor_grafico LOGIN PASSWORD :'clave' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 30;
CREATE DATABASE motor_grafico OWNER motor_grafico ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C';

\connect motor_grafico
-- Las tablas viven en el esquema «data»; el sistema no usa «public».
CREATE SCHEMA data AUTHORIZATION motor_grafico;
