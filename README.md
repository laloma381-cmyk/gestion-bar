# GESTIÓN RESTAURANTE

Aplicación PWA móvil para inventario, catálogo de bebidas, escáner de códigos, pedidos, eventos, tareas y actividad del equipo. El escáner consulta el catálogo público de Open Food Facts por código de barras y utiliza reconocimiento visual cuando se analiza una fotografía.

## Abrir e instalar en Android

1. Abre https://laloma381-cmyk.github.io/gestion-bar/ en Google Chrome.
2. Inicia sesión con una cuenta cuyo correo esté verificado.
3. Abre el menú de Chrome (⋮) y pulsa **Instalar aplicación** o **Añadir a pantalla de inicio**.
4. Confirma la instalación. GESTIÓN RESTAURANTE aparecerá como aplicación en el Xiaomi.

## Publicación en GitHub Pages

El workflow `.github/workflows/deploy.yml` compila y publica `main` en Pages. En el repositorio, selecciona **Configuración → Páginas → Compilación e implementación → Origen → GitHub Actions**. La aplicación usa `/gestion-bar/` como ruta base.

## Configuración de Firebase

1. En Firebase Authentication, activa los proveedores **Google** y **Correo electrónico/contraseña**.
2. Añade `laloma381-cmyk.github.io` a **Authentication → Settings → Authorized domains**.
3. Aplica `firestore.rules` a la base de datos identificada en `firebase.json`.
4. Para automatizar la publicación de reglas, configura en GitHub el secreto de repositorio `FIREBASE_SERVICE_ACCOUNT` con el contenido JSON completo de una clave de cuenta de servicio de Google Cloud que tenga permisos para publicar reglas de Firestore. El identificador numérico de la cuenta no sustituye al archivo JSON.

La configuración pública del cliente se encuentra en `firebase-applet-config.json`. La clave web de Firebase forma parte de la configuración del cliente; la seguridad de los datos depende de Authentication y de las reglas de Firestore, nunca de ocultar esa clave.

## Desarrollo y compilación

```sh
npm ci
npm run dev
```

Para compilar la ruta de GitHub Pages:

```sh
VITE_BASE_PATH=/gestion-bar/ npm run build
```

## Estado de migración de infraestructura

La rama `feat/gestion-restaurante-cloudflare` prepara el reconocimiento de bebidas en Cloudflare y el esquema inicial de Cloudflare D1. **La aplicación principal todavía utiliza Firebase Authentication y Firestore para usuarios y operaciones**, por lo que esta rama no debe considerarse aún la versión final independiente de Firebase. La migración de autenticación y datos debe completarse y probarse antes de publicar como versión definitiva.
