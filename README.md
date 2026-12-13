# CONTROL RESTAURANTE

Aplicación PWA móvil para gestionar almacén, inventario, movimientos, pedidos, equipo, eventos, tareas y mensajes.

## Arquitectura

- **Frontend:** React + TypeScript + Vite.
- **Autenticación y API:** Cloudflare Workers.
- **Base de datos:** Cloudflare D1.
- **Escáner:** servicio independiente de reconocimiento de códigos y fotografías en `control-bar-vision.laloma729.workers.dev`.
- **Publicación:** GitHub Pages en `https://laloma381-cmyk.github.io/gestion-bar/`.

La aplicación principal ya no utiliza el SDK ni la configuración de Firebase. El adaptador de compatibilidad de datos mantiene las operaciones que necesita la interfaz y las envía a la API de Cloudflare. Las actualizaciones de datos se consultan periódicamente para mantener sincronizados los teléfonos.

## Desarrollo

```sh
npm ci
npm run dev
npm run build
```

## Backend

El Worker `cloudflare/worker.js` utiliza el binding D1 `DB`. La estructura inicial está en `cloudflare/migrations/0001_initial_schema.sql`.

La API requiere sesión para las operaciones privadas. Las contraseñas se almacenan con PBKDF2 y las respuestas del directorio de empleados excluyen los hashes de contraseña.

## Despliegue

El workflow `.github/workflows/deploy.yml` publica la PWA en GitHub Pages. El workflow `.github/workflows/validate.yml` comprueba TypeScript y compila el frontend.
