# CONTROL BAR

Aplicación PWA móvil para inventario, pedidos, eventos, tareas y actividad del equipo. Los datos se sincronizan con Firestore en tiempo real; los cambios de existencias y los consumos de eventos se guardan mediante transacciones.

## Publicación en GitHub Pages

El workflow `.github/workflows/deploy.yml` compila y publica `main` en Pages. En el repositorio, selecciona **Settings → Pages → Build and deployment → Source → GitHub Actions**. La aplicación usa `/gestion-bar/` como ruta base.

## Configuración de Firebase

1. En Firebase Authentication, activa los proveedores **Google** y **Email/Password**.
2. Añade `laloma381-cmyk.github.io` a **Authentication → Settings → Authorized domains**.
3. Aplica `firestore.rules` a la base de datos identificada en `firebase.json`. Las reglas exigen correo verificado y limitan el rol `responsable` a `juanangelgarciajimenez4@gmail.com`.

La configuración pública del cliente se encuentra en `firebase-applet-config.json`. Para desarrollo local:

```sh
npm install
npm run dev
```

Para compilar la ruta de GitHub Pages:

```sh
VITE_BASE_PATH=/gestion-bar/ npm run build
```
