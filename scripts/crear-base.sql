-- Crea el usuario y la base de Motor Gráfico en PostgreSQL. Se ejecuta con un usuario administrador de PostgreSQL:
--   psql -h 127.0.0.1 -U postgres -v clave="LA_CLAVE_DEL_.ENV" -f scripts/crear-base.sql
-- (scripts\instalar.ps1 genera la clave, la deja en .env y te muestra este comando ya armado.)
-- Se puede repetir sin riesgo: lo que ya existe no se borra ni se recrea (solo se vuelve a fijar la clave del usuario motor_grafico).
-- No toca ninguna otra base ni usuario del servidor.

-- Un usuario común: sin superusuario, sin crear bases ni usuarios, con tope de conexiones.
SELECT format('CREATE ROLE motor_grafico LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 30', :'clave')
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'motor_grafico') \gexec
SELECT format('ALTER ROLE motor_grafico LOGIN PASSWORD %L', :'clave')
 WHERE EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'motor_grafico') \gexec

SELECT 'CREATE DATABASE motor_grafico OWNER motor_grafico ENCODING ''UTF8'' TEMPLATE template0 LC_COLLATE ''C'' LC_CTYPE ''C'''
 WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'motor_grafico') \gexec

\connect motor_grafico
-- Las tablas viven en el esquema «data»; el sistema no usa «public».
CREATE SCHEMA IF NOT EXISTS data AUTHORIZATION motor_grafico;
