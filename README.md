# FitTracker

Aplicación web de seguimiento de entrenamiento con tres experiencias separadas:

- **Entrenador (escritorio):** panel para gestionar alumnos, armar y versionar planes, revisar molestias y aprobar sugerencias de carga.
- **Alumno (móvil):** rutina del día, reporte de molestias, modo gimnasio con series, RPE y temporizador, historial y progreso.
- **Administrador:** alta y listado de entrenadores.

El frontend del alumno está pensado para usarse desde el teléfono, pero no es una app nativa: es una web responsive que se abre en el navegador.

## Índice

- [Funcionalidades](#funcionalidades)
- [Stack](#stack)
- [Requisitos](#requisitos)
- [Puesta en marcha](#puesta-en-marcha)
- [Variables de entorno](#variables-de-entorno)
- [Despliegue en Aiven + Render + Netlify](#despliegue-en-aiven--render--netlify)
- [Primer arranque en producción](#primer-arranque-en-producción)
- [Usuarios demo](#usuarios-demo)
- [Recorrido sugerido](#recorrido-sugerido)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Endpoints principales](#endpoints-principales)
- [Flujos y decisiones técnicas](#flujos-y-decisiones-técnicas)
- [Tests y build](#tests-y-build)
- [Solución de problemas](#solución-de-problemas)
- [Alcance y limitaciones](#alcance-y-limitaciones)

## Funcionalidades

### Entrenador

- **Planificador** con selector de alumnos, editor de plan y resumen del alumno en la misma pantalla.
- **Planes por alumno:** crear desde cero, ver en modo lectura, editar y activar.
- **Edición segura:** modificar un plan guarda una **copia** en lugar de pisar el original. Si el original estaba activo, la copia se activa automáticamente; si estaba inactivo, la copia queda inactiva y se puede asignar después.
- **Advertencias de molestias:** al elegir un ejercicio que es el reportado o que afecta una zona con molestia, el editor lo marca con ⚑/⚠ y el backend devuelve una advertencia. Nunca bloquea la creación del plan.
- **Bandeja de molestias** agrupada por alumno: ordena primero a quienes tienen reportes sin leer o mayor dolor actual, permite buscar, filtrar y marcar como leída. Cada molestia muestra su **evolución** en un gráfico de líneas.
- **Resumen del alumno:** asistencias, plan activo, molestias, cargas por ejercicio, récords, volumen semanal y últimas sesiones.
- **Sugerencias de carga:** la progresión propone subir, mantener o reducir; el entrenador aprueba o rechaza.
- **Alumnos y vínculos:** listado con plan activo y alertas de molestias; vinculación por DNI.
- **Catálogo de ejercicios:** búsqueda, filtros y alta de ejercicios nuevos.

### Alumno

- **Hoy:** registra la asistencia y muestra la rutina del día agrupada en movilidad, zona media y musculación.
- **Reporte de molestias:** por ejercicio, con zona del cuerpo, nivel de dolor de **1 a 10** y observación de hasta 140 caracteres.
- **Seguimiento obligatorio:** al terminar la última serie de un ejercicio con una molestia previa, aparece un modal para registrar cómo sigue el dolor. No se puede cerrar la sesión hasta completar esos seguimientos.
- **Modo gimnasio:** carga y repeticiones precargadas desde el plan, **RPE obligatorio de 6 a 10**, edición de series ya registradas, temporizador de descanso y cambio rápido de ejercicio.
- **Cierre de sesión:** resumen con las sugerencias de progresión para la próxima vez.
- **Historial:** evolución por ejercicio, series de cada sesión y récord personal.
- **Progreso:** carga máxima por sesión, volumen semanal por grupo muscular y asistencias (7 días, 30 días y total).

### Administrador

- Crea entrenadores con nombre, apellido, DNI, teléfono, email y contraseña inicial.
- Lista los entrenadores activos del gimnasio.

### Seguimiento de molestias (transversal)

1. El alumno reporta una molestia con zona, nivel (1–10) y observación.
2. El entrenador la ve en su bandeja, ordenada por urgencia, y puede marcar que ya la leyó.
3. Cuando el alumno vuelve a entrenar, al completar la última serie de ese ejercicio debe registrar un **seguimiento** con el nivel de dolor actual.
4. En cada sesión se guarda como máximo un seguimiento por molestia. Una molestia reportada en la sesión actual se evalúa recién en la próxima.
5. El entrenador ve la evolución (nivel inicial + seguimientos) en un gráfico y en el resumen del alumno.
6. Las molestias generan advertencias al armar planes, pero la decisión final siempre es del entrenador.

Escala visual del dolor: 1–4 amarillo (leve), 5–7 naranja (moderada), 8–10 rojo (severa).

## Stack

| Capa | Tecnologías |
|---|---|
| Backend | NestJS 10, TypeORM 0.3, MySQL, JWT, `class-validator`, Jest |
| Frontend | React 18, Vite 5, TypeScript, Zod 4, CSS propio y gráficos SVG |
| Base de datos | MySQL local o MySQL gestionado en Aiven |
| Deploy | Backend en Render, frontend en Netlify |

El frontend no usa router ni librería de estado: la navegación se resuelve con estado de React y el cliente HTTP vive en `frontend/src/api/cliente.ts`.

## Requisitos

- Node.js 20 o superior.
- Yarn (`npm install -g yarn` o `corepack enable`).
- MySQL 8 para desarrollo local (o una base MySQL accesible).
- Visual Studio Code (recomendado).

## Puesta en marcha

Abrí **dos terminales**.

```bash
# Terminal 1 · API
cd backend
yarn install
# Copiar .env.example a .env y completar la conexión MySQL
yarn start:dev            # http://localhost:3000

# Terminal 2 · Web
cd frontend
yarn install
yarn dev                  # http://localhost:5173
```

En Windows, si no tenés `cp`, desde la raíz del repositorio podés crear el `.env` con:

```powershell
Copy-Item backend\.env.example backend\.env
```

Abrí http://localhost:5173.

El frontend toma la URL de la API de `.env.development` al ejecutar Vite y de `.env.production` al compilar para producción. En desarrollo `VITE_API_URL=/api` usa el proxy de Vite, que reescribe `/api` a `http://localhost:3000`. En producción debe ser la URL base del backend, sin `/api` ni barra final.

En el celular: usá la IP de tu PC con el puerto `5173`, en la misma red WiFi. Vite reenvía las peticiones `/api` al backend local. Si no carga, revisá el firewall de Windows.

En desarrollo, la primera vez que arranca la API con una base MySQL vacía se cargan datos demo (usuarios, ejercicios, un plan, una sesión y molestias). Ver [Usuarios demo](#usuarios-demo). No uses esos usuarios de demostración en producción.

### Solo frontend, sin MySQL ni backend

El repositorio incluye una API simulada para ver las pantallas del entrenador sin base de datos:

```bash
# Terminal 1
cd frontend
yarn mock:api             # http://localhost:3000

# Terminal 2
cd frontend
yarn dev
```

Ingresá en http://localhost:5173 con `nicolas.romero@email.com` / `1234`. El mock devuelve datos de ejemplo para Planificador, Alumnos, Molestias, Sugerencias, Catálogo y Planes. **No** simula las pantallas del alumno ni reemplaza al backend real. No lo levantes junto con el backend: ambos usan el puerto `3000` por defecto.

## Variables de entorno

### Backend (`backend/.env`)

El archivo va en `backend/`, junto al `package.json`, codificado en **UTF-8**, con el formato `CLAVE=valor` (sin espacios alrededor del `=`). No se sube a Git: el repositorio incluye `backend/.env.example` como plantilla (`cp .env.example .env`). Al cambiar el `.env` hay que reiniciar `yarn start:dev`, porque el modo watch no lo relee.

| Variable | Obligatoria | Descripción |
|---|---|---|
| `NODE_ENV` | no | `development` (por defecto) o `production`. En producción se exige SSL y `CORS_ORIGIN`. |
| `PORT` | no | Puerto de la API (3000 por defecto). En Render **no se define**: lo asigna la plataforma. |
| `CORS_ORIGIN` | en producción | Orígenes permitidos separados por coma, sin barra final. |
| `DB_TYPE` | no | Solo `mysql`. |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` | sí | Conexión MySQL. |
| `DB_SYNCHRONIZE` | no | `true` crea/actualiza las tablas. Solo para el primer arranque; después debe quedar en `false`. |
| `DB_SSL` | no | `true` habilita TLS (obligatorio en producción). |
| `DB_SSL_CA` | si `DB_SSL=true` | **Contenido** del certificado CA en una sola línea, con `\n` literales (no la ruta del archivo). |
| `JWT_SECRET` | sí | Mínimo 32 caracteres aleatorios. |
| `JWT_EXPIRATION_ACCESS` | no | Duración del token (`7d` por defecto). |
| `SEED_DEMO_DATA` | no | `false` evita cargar los datos demo en desarrollo. |
| `INITIAL_ADMIN_*` | no | Ver [Primer arranque en producción](#primer-arranque-en-producción). |

Ejemplo para desarrollo local:

```env
NODE_ENV=development
PORT=3000
CORS_ORIGIN=http://localhost:5173

DB_TYPE=mysql
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=tu_password
DB_DATABASE=fittracker
DB_SYNCHRONIZE=true
DB_SSL=false

JWT_SECRET=una_clave_larga_de_al_menos_32_caracteres
JWT_EXPIRATION_ACCESS=7d
```

Para generar un `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Para convertir el certificado de Aiven al formato de `DB_SSL_CA` (una sola línea):

```powershell
# PowerShell
(Get-Content "ruta\al\ca.pem" -Raw).Trim() -replace "`r?`n", '\n'
```

```bash
# Linux / macOS / Git Bash
awk 'NF {sub(/\r/, ""); printf "%s\\n", $0}' ca.pem
```

### Frontend

`VITE_API_URL` es la única variable. Vite la incorpora **al compilar**, así que cambiarla en Netlify exige un nuevo deploy.

| Variable | Obligatoria | Descripción |
|---|---|---|
| `VITE_API_URL` | sí | URL base del backend. En desarrollo `/api` (proxy de Vite); en producción `https://tu-backend.onrender.com`, sin `/api` ni barra final. |

Si falta, la app corta con `Falta configurar VITE_API_URL para este entorno`.

- `frontend/.env.development` → `VITE_API_URL="/api"`.
- `frontend/.env.production` → valor de ejemplo `https://your-backend.onrender.com`; cambialo o definí la variable real en Netlify.

## Despliegue en Aiven + Render + Netlify

El orden recomendado es base de datos, backend y frontend.

### 1. Base de datos (Aiven)

1. Creá un servicio **MySQL**.
2. En *Overview* copiá host, puerto, usuario, contraseña y nombre de la base (suele ser `avnadmin` y `defaultdb`). El puerto **no** es `3306`.
3. Descargá el **CA certificate** (`ca.pem`).
4. En *Allowed IP addresses* dejá `0.0.0.0/0`: Render usa IPs variables.

### 2. Backend (Render)

Creá un Web Service con `backend/` como *Root Directory*:

| Campo | Valor |
|---|---|
| Build Command | `yarn install --frozen-lockfile --production=false && yarn build` |
| Start Command | `yarn start:prod` |

`--production=false` es necesario porque Render define `NODE_ENV=production` y yarn omitiría las devDependencies, donde están el CLI de Nest y TypeScript. `start:prod` ejecuta `node dist/main.js`; si el build deja el archivo en otra ruta (por ejemplo `dist/src/main.js`), ajustá el script.

Variables en Render (no subas secretos al repositorio):

```env
NODE_ENV=production
DB_TYPE=mysql
DB_HOST=...            # host de Aiven
DB_PORT=...            # puerto de Aiven
DB_USERNAME=avnadmin
DB_PASSWORD=...
DB_DATABASE=defaultdb
DB_SSL=true
DB_SSL_CA=-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----
DB_SYNCHRONIZE=true    # solo el primer inicio; después, false
JWT_SECRET=...         # mínimo 32 caracteres aleatorios
JWT_EXPIRATION_ACCESS=7d
CORS_ORIGIN=https://mi-fittracker.netlify.app
```

- No definas `PORT`.
- `DB_SYNCHRONIZE=true` solo para crear las tablas en el primer inicio. Después de confirmar que arrancó (en los logs aparece `API de FitTracker escuchando en el puerto ...`), cambialo a `false`: los cambios futuros del esquema deben aplicarse mediante migraciones.
- El plan gratuito de Render duerme el servicio tras unos 15 minutos sin uso; la primera petición posterior puede tardar entre 30 y 60 segundos.

### 3. Frontend (Netlify)

Configurá el sitio con `frontend` como *Base directory*. El archivo `frontend/netlify.toml` ya define:

```toml
[build]
  command = "yarn build"
  publish = "dist"
```

Además, definí en *Site configuration → Environment variables*:

```env
VITE_API_URL=https://mi-backend.onrender.com
```

Esa variable prevalece sobre el valor de ejemplo de `frontend/.env.production`. Después de crearla o cambiarla, usá *Deploys → Trigger deploy → Clear cache and deploy site*.

En Render, `CORS_ORIGIN` debe coincidir exactamente con el dominio de Netlify (sin barra final). Si usás un dominio propio, agregalo separado por coma.

## Primer arranque en producción

En producción **no se cargan** los usuarios demo ni el catálogo. Hay que preparar cuatro cosas.

### 1. Tablas

Con `DB_SYNCHRONIZE=true` en el primer inicio, TypeORM las crea. Si más adelante `yarn seed:biblioteca` informa `Faltan columnas en ejercicio (...)`, repetí este paso para que se agreguen y volvé a ponerlo en `false`.

### 2. Administrador

Opción A: configurá juntas, en Render, las cinco variables:

```env
INITIAL_ADMIN_EMAIL=admin@ejemplo.com
INITIAL_ADMIN_PASSWORD=...        # mínimo 12 caracteres
INITIAL_ADMIN_NOMBRE=...
INITIAL_ADMIN_APELLIDO=...
INITIAL_ADMIN_DNI=...
```

Se crea una sola vez, al arrancar. El email **no** puede pertenecer a un usuario existente que no sea administrador (la API no arranca y lo informa). Si falta alguna de las cinco variables, tampoco arranca.

Opción B: registrá una cuenta desde la app y promovela por SQL:

```sql
UPDATE usuario SET rol = 'admin' WHERE email = 'tu-email';
```

Cerrá sesión y volvé a entrar para que el token tome el rol nuevo.

### 3. Entrenadores

El administrador los crea desde la app (*Administrador → Crear entrenador*). Si necesitás crear usuarios directamente en la base, generá el hash con bcrypt:

```bash
cd backend
node -e "console.log(require('bcryptjs').hashSync('TuClave', 10))"
```

e insertalo en la columna `passwordHash`. Al pegar el hash tené cuidado con los espacios o saltos de línea que se cuelan, y no lo uses dentro de comillas dobles en PowerShell (los `$` se interpretan como variables). Un hash válido mide **60 caracteres**:

```sql
SELECT email, LENGTH(passwordHash) FROM usuario;
```

### 4. Biblioteca de ejercicios

Los archivos de `backend/seeds/biblioteca/*.sql` tienen sintaxis tipo PostgreSQL (`DO $$ ... RAISE NOTICE`) y **no se pueden ejecutar** directamente en MySQL ni en Workbench. Los importa `yarn seed:biblioteca`, que los parsea y los inserta en la tabla `ejercicio` (1000 ejercicios).

Para verificar los archivos sin tocar ninguna base:

```bash
yarn seed:biblioteca --check
```

Para cargar la base de Aiven desde tu PC, definí la conexión **solo en esa terminal** (dotenv no pisa variables ya definidas, así que el `.env` local no se modifica ni la contraseña queda guardada en un archivo). Desde `backend/`:

```powershell
# PowerShell
$env:DB_HOST="host-de-aiven"
$env:DB_PORT="puerto-de-aiven"
$env:DB_USERNAME="avnadmin"
$env:DB_PASSWORD="password-de-aiven"
$env:DB_DATABASE="defaultdb"
$env:DB_SSL="true"
$env:DB_SSL_CA = (Get-Content "ruta\al\ca.pem" -Raw).Trim() -replace "`r?`n", '\n'

yarn seed:biblioteca
```

```bash
# bash
export DB_HOST=host-de-aiven DB_PORT=puerto-de-aiven DB_USERNAME=avnadmin \
       DB_PASSWORD=password-de-aiven DB_DATABASE=defaultdb DB_SSL=true
export DB_SSL_CA="$(awk 'NF {sub(/\r/, ""); printf "%s\\n", $0}' ca.pem)"

yarn seed:biblioteca
```

Notas:

- Tarda unos minutos y no muestra progreso: inserta los ejercicios de a uno, dentro de una única transacción. Hasta que termina, la tabla se ve vacía. Al final imprime `Biblioteca cargada: N nuevos; M ya existían.`
- Usa `INSERT IGNORE`, por lo que solo evita duplicados si existe un índice único sobre `ejercicio.nombre`. Verificalo con `SHOW INDEX FROM ejercicio;` y, si falta, agregalo antes de cargar: `ALTER TABLE ejercicio ADD UNIQUE KEY uq_ejercicio_nombre (nombre);`
- Hay 16 nombres repetidos entre los archivos; se cargan una sola vez.
- Cerrá la terminal al terminar para que desaparezcan las variables. Si la contraseña de Aiven apareció en capturas, chats o commits, rotala desde el panel de Aiven y actualizala en Render.

## Usuarios demo

Solo existen en **desarrollo** (no se cargan en producción), únicamente si la tabla `usuario` está vacía al arrancar y `SEED_DEMO_DATA` no es `false`. Todas las contraseñas son `1234`.

| Rol | Email | Notas |
|---|---|---|
| Alumno | `lucas.fernandez@email.com` | Vinculado a Nicolás. Tiene plan, sesiones, series, asistencias y molestias. |
| Alumno | `martina.gomez@email.com` | DNI `41222333`. Sirve para probar la vinculación por DNI. |
| Entrenador | `nicolas.romero@email.com` | Tiene alumnos, planes y molestias. |
| Administrador | `admin@fittracker.com` | Crea entrenadores. |

Si la base ya tenía usuarios, el seed no vuelve a correr. Para reiniciar los datos demo, vaciá las tablas (o usá una base nueva) y arrancá la API de nuevo.

## Recorrido sugerido

### Entrenador

1. Ingresá con `nicolas.romero@email.com` / `1234`.
2. **Planificador**: elegí un alumno en las fichas de arriba.
3. En la columna derecha vas a ver asistencias, plan activo, **molestias sin leer**, cargas, récords y volumen semanal.
4. Si el alumno ya tiene un plan activo, elegí **Modificar plan actual** (se abre una copia editable) o **Crear desde 0**.
5. En el editor: poné nombre al plan, agregá días y sumá ejercicios desde la biblioteca. La biblioteca marca con ⚑ los ejercicios que tienen molestias pendientes; también se advierte si el ejercicio afecta una zona con molestia.
6. Ajustá bloque, series, reps, carga y descanso por ejercicio. Reordená con ↑/↓ o quitá con ✕.
7. **Guardar**: si estabas editando un plan activo, se crea una copia con el sufijo `· copia por molestia` y se activa; el plan anterior queda inactivo y el historial se conserva. Si editabas un plan inactivo, la copia queda inactiva y podés activarla con **Asignar**.
8. **Molestias**: la bandeja agrupa por alumno, prioriza los reportes sin leer y muestra la evolución del dolor. Marcá como leída y, si hace falta, entrá al planificador del alumno.
9. **Sugerencias**: aprobá o rechazá las propuestas de progresión.
10. **Alumnos** permite vincular por DNI y entrar directo al planificador. **Catálogo** permite sumar ejercicios nuevos a la biblioteca.

### Alumno

1. Ingresá con `lucas.fernandez@email.com` / `1234`.
2. **Hoy**: registrá asistencia y revisá la rutina del día agrupada por movilidad, zona media y musculación.
3. Podés reportar una molestia por ejercicio: zona, nivel de dolor de 1 a 10 y observación de hasta 140 caracteres. El aviso le llega al entrenador; la app no recomienda alternativas automáticamente.
4. Marcá movilidad y zona media como hechas si corresponde.
5. **Empezar musculación** abre el modo gimnasio: carga y reps precargadas, **RPE obligatorio de 6 a 10**, edición de series, temporizador de descanso y cambio rápido de ejercicio.
6. Al terminar la última serie de un ejercicio con molestia previa, completá el seguimiento de dolor. Si no lo hacés, no vas a poder cerrar la sesión.
7. Al cerrar la sesión aparece el resumen con las sugerencias de progresión para la próxima vez.
8. **Historial**: evolución por ejercicio, series de cada sesión y récord personal.
9. **Progreso**: gráfico de carga máxima por sesión, volumen semanal por grupo muscular y asistencias (7/30 días/total).

### Administrador

1. Ingresá con `admin@fittracker.com` / `1234`.
2. Creá entrenadores con nombre, apellido, DNI, teléfono, email y contraseña inicial.
3. El listado muestra los entrenadores activos.

## Estructura del proyecto

```text
fittracker/
├── backend/              # API NestJS
│   ├── scripts/          # importador de la biblioteca de ejercicios
│   ├── seeds/            # archivos SQL de la biblioteca
│   └── src/
├── frontend/             # SPA React + Vite
│   ├── scripts/          # API simulada para desarrollo
│   ├── netlify.toml
│   └── src/
└── README.md
```

### Backend

Cada módulo separa entidades, DTOs, consultas (`queries/`) y casos de uso (`use-cases/`). Los controladores solo reciben la petición y delegan.

```text
backend/src/
├── auth/                 # login, registro, alta/listado de entrenadores
│   ├── dto/
│   ├── mappers/
│   ├── queries/
│   └── use-cases/
├── usuarios/             # vínculos, alumnos, resumen del alumno
│   ├── dto/
│   ├── entities/
│   ├── queries/
│   └── use-cases/
├── catalogo/             # ejercicios y biblioteca
│   ├── dto/
│   ├── entities/
│   ├── queries/
│   └── use-cases/
├── planes/               # plan, día y ejercicio prescripto
│   ├── dominio/          # advertencias por molestias + tests
│   ├── dto/
│   ├── entities/
│   ├── queries/
│   └── use-cases/        # crear/asignar + tests
├── entrenamiento/        # asistencia, sesión, series, historial, estadísticas, sugerencias
│   ├── controllers/
│   ├── dto/
│   ├── entities/
│   ├── queries/
│   └── use-cases/
├── molestias/            # reportes y seguimientos de dolor
│   ├── dto/
│   ├── entities/
│   ├── queries/
│   └── use-cases/
├── progresion/           # motor puro de doble progresión + tests
├── common/               # guards, decoradores, entidades, fechas, zonas, vínculos
├── config/               # validación del entorno y conexión a MySQL
└── database/             # seed demo y administrador inicial
```

### Frontend

```text
frontend/src/
├── api/cliente.ts        # cliente fetch + mensajes de error
├── auth.tsx              # contexto de sesión (localStorage)
├── config/api-config.ts  # lectura de VITE_API_URL
├── dominio/
│   ├── modelos.ts        # tipos de la API y borradores del editor
│   ├── magnitud.ts       # escala y colores del dolor
│   └── lesiones.ts       # zonas afectadas por ejercicio
├── esquemas/             # validación con Zod: auth, plan, molestia, ejercicio
├── utils/formato.ts      # fechas en es-AR
├── estilos.css           # sistema visual completo (desktop + móvil)
├── App.tsx               # deriva al layout según el rol
└── paginas/
    ├── Login.tsx
    ├── admin/
    │   └── AdminApp.tsx
    ├── entrenador/
    │   ├── EntrenadorApp.tsx          # shell con barra lateral
    │   ├── PlanificadorPage.tsx       # alumno + editor + resumen
    │   ├── AlumnosPage.tsx
    │   ├── MolestiasPage.tsx
    │   ├── CatalogoPage.tsx
    │   ├── SugerenciasPage.tsx
    │   ├── hooks/usePlanificador.ts
    │   └── componentes/
    │       ├── EditorPlan.tsx
    │       ├── VisorPlan.tsx
    │       ├── ListaPlanesAlumno.tsx
    │       ├── EleccionPlanActivo.tsx
    │       ├── ResumenAlumno.tsx
    │       ├── SelectorAlumnos.tsx
    │       ├── SelectorEjercicios.tsx
    │       ├── GraficoMolestia.tsx
    │       └── editor-plan/           # días, filas y hook del editor
    └── alumno/
        ├── AlumnoApp.tsx              # shell móvil + navegación inferior
        ├── Hoy.tsx
        ├── Gym.tsx
        ├── Historial.tsx
        ├── Progreso.tsx
        ├── ResumenSesion.tsx
        ├── hooks/useGym.ts
        └── componentes/
            ├── ModalMolestia.tsx
            ├── ModalNivelMolestia.tsx
            ├── SelectorNivelDolor.tsx
            ├── TarjetaEjercicioHoy.tsx
            ├── SugerenciasAlumno.tsx
            └── progreso/              # tarjetas, sparkline y volumen
```

## Endpoints principales

La API no tiene prefijo global: las rutas se montan directo sobre la URL base. El frontend las llama a través de `VITE_API_URL`. Todas las rutas requieren JWT salvo las marcadas como públicas; el rol se valida con el guard global.

| Método y ruta | Quién | Uso |
|---|---|---|
| `POST /auth/registro` | público | Registro de alumno |
| `POST /auth/login` | público | Inicio de sesión |
| `GET /auth/yo` | autenticado | Usuario de la sesión |
| `POST /auth/entrenadores`, `GET /auth/entrenadores` | admin | Alta y listado de entrenadores |
| `POST /vinculos` `{ dni }` | entrenador | Vincular alumno por DNI |
| `GET /alumnos` | entrenador | Listado de alumnos vinculados |
| `GET /alumnos/:id/resumen` | entrenador | Resumen con molestias, cargas, récords y sesiones |
| `GET /ejercicios` | autenticado | Catálogo, con filtros de búsqueda |
| `POST /ejercicios` | entrenador | Alta de ejercicio |
| `GET /planes` | entrenador | Planes creados |
| `GET /planes/:id` | entrenador | Detalle de un plan |
| `POST /planes` | entrenador | Crear plan (devuelve advertencias) |
| `POST /planes/:id/asignar` | entrenador | Activar plan para un alumno |
| `GET /planes/activo` | alumno | Plan y día actual |
| `GET /asistencias/hoy` | alumno | Si ya registró asistencia hoy |
| `POST /asistencias` | alumno | Registrar asistencia |
| `GET /sesiones/actual` | alumno | Sesión abierta, si existe |
| `POST /sesiones/iniciar` | alumno | Iniciar sesión (devuelve la abierta si ya hay una) |
| `POST /sesiones/:id/series` | alumno | Registrar serie |
| `POST /sesiones/:id/cerrar` | alumno | Cerrar sesión y generar sugerencias |
| `PATCH /series/:id` | alumno | Editar una serie mientras la sesión está abierta |
| `GET /sugerencias` | alumno | Sugerencias propias |
| `GET /sugerencias/pendientes` | entrenador | Propuestas pendientes de sus alumnos |
| `PATCH /sugerencias/:id` | entrenador | Aprobar o rechazar una sugerencia |
| `GET /historial` | alumno | Historial agrupado por ejercicio |
| `GET /historial/:ejercicioId` | alumno | Historial y récord de un ejercicio |
| `GET /estadisticas` | alumno | Carga, volumen semanal y asistencias |
| `POST /molestias` | alumno | Reportar molestia |
| `POST /molestias/:id/seguimiento` `{ nivel, sesionId }` | alumno | Registrar evolución del dolor |
| `GET /molestias/mias` | alumno | Molestias propias |
| `GET /molestias` | entrenador | Bandeja de molestias de sus alumnos |
| `PATCH /molestias/:id/leida` | entrenador | Marcar molestia como leída |

> `GET /planes/activo` está declarado antes de `GET /planes/:id` para que `activo` no se interprete como un ID.

## Flujos y decisiones técnicas

- **Autenticación y roles:** JWT con `admin`, `entrenador` y `alumno`. Un guard global protege todas las rutas; `@Publica()` abre login y registro, y `@Roles()` restringe por rol.
- **Validación en dos capas:** el backend usa `ValidationPipe` global con `whitelist` y `transform`, además de DTOs con `class-validator`. El frontend valida formularios con Zod antes de enviar.
- **Navegación sin router:** la app deriva el layout según el rol y cambia de pantalla con estado. Esto simplifica el deploy estático en Netlify.
- **Snapshot del plan en la sesión:** al iniciar una sesión se copia lo prescripto en `Sesion.prescripto`. Editar o reemplazar el plan después no altera el historial.
- **Un solo plan activo por alumno:** asignar uno nuevo desactiva el anterior. Editar un plan genera una copia; el original y su historial se conservan.
- **Rotación de días:** el día de la sesión se elige según la cantidad de sesiones cerradas de ese plan, módulo la cantidad de días. Si el plan tiene 2 días, alterna A/B.
- **Una sesión abierta por alumno:** `POST /sesiones/iniciar` devuelve la sesión existente si ya hay una abierta. Al cerrar, la sesión es permanente y sus series ya no se pueden editar.
- **Progresión:** el motor puro (`backend/src/progresion/engine.ts`) propone subir, mantener o reducir según carga, repeticiones y RPE. Las sugerencias quedan pendientes de aprobación del entrenador. Si hay una molestia reciente, no propone subir carga.
- **Molestias:** el nivel es obligatorio (1–10) y la observación tiene un máximo de 140 caracteres. El seguimiento es obligatorio al completar la última serie de un ejercicio afectado y se guarda uno por molestia y sesión. Una molestia reportada en la sesión actual se evalúa en la siguiente.
- **Advertencias de plan:** se avisa tanto si se elige el mismo ejercicio reportado como si se elige otro que afecta la misma zona. La advertencia no impide guardar: el entrenador decide.
- **Datos demo y producción:** en desarrollo se cargan datos de prueba solo si la tabla `usuario` está vacía. En producción nunca se cargan usuarios demo; opcionalmente se crea un administrador inicial con las variables `INITIAL_ADMIN_*`.
- **Base de datos:** MySQL en desarrollo y producción. `synchronize` se activa explícitamente con `DB_SYNCHRONIZE=true` y debe desactivarse después de la creación inicial. Los cambios futuros del esquema deben aplicarse mediante migraciones.

## Tests y build

```bash
cd backend
yarn test                  # unitarias
yarn test:int              # integración contra MySQL (backend/.env.test)
yarn test:int:perf         # rendimiento con 10.000 series
yarn test:cov              # cobertura de unitarias
yarn build
yarn lint

cd ../frontend
yarn test                  # Jest + React Testing Library
yarn test:coverage
yarn build
yarn lint
```

Las pruebas de integración usan `backend/test/jest-int.json`, limpian la base `fittracker_test` con `synchronize(true)` y requieren MySQL en el puerto configurado en `backend/.env.test` (el `docker-compose` local usa `3307`). Los tests marcados `[DEFECTO TC-xx]` fallan a propósito: cada uno documenta una diferencia entre la especificación y la implementación.

El detalle de casos, defectos y cobertura está en `INFORME_PRUEBAS.txt`. La colección manual de la API está en `postman/FitTracker.postman_collection.json` (con su environment).

El backend incluye, entre otros, tests de:

- `backend/src/progresion/engine.spec.ts`: tabla de casos del motor de doble progresión.
- `backend/src/planes/dominio/advertencias.spec.ts`: advertencias por ejercicio y por zona.
- `backend/src/planes/use-cases/asignar-plan.use-case.spec.ts`: activación de planes.
- `backend/src/planes/use-cases/crear-plan.use-case.spec.ts`: creación y advertencias.
- `backend/test/integration/*.int-spec.ts`: auth, flujo completo de entrenamiento, errores/permisos y rendimiento.

El build del frontend corre `tsc -b` y Vite. Para probar el build de producción localmente:

```bash
cd frontend
yarn build
yarn preview
```

## Solución de problemas

| Síntoma | Causa y solución |
|---|---|
| `DB_HOST es obligatorio` al arrancar | La API no ve el `.env`. Verificá que esté en `backend/` (junto al `package.json`), que no se llame `.env.txt`, que esté en UTF-8 (no UTF-16) y que el nombre de la variable coincida exactamente. Probá `node -e "require('dotenv').config(); console.log(process.env.DB_HOST)"` y reiniciá `yarn start:dev`. |
| `self-signed certificate in certificate chain` | Hay `DB_SSL=true` apuntando a una base que no es Aiven (por ejemplo `localhost`) o `DB_SSL_CA` es incorrecto. En local usá `DB_SSL=false`. Para Aiven, `DB_SSL_CA` debe ser el **contenido** del certificado en una sola línea con `\n`. |
| `DB_SSL=true es obligatorio en producción` | Falta `DB_SSL=true` en Render. |
| `DB_SSL_CA es obligatorio cuando DB_SSL=true` | La variable está vacía o no se definió. |
| `JWT_SECRET debe tener al menos 32 caracteres` | Generá uno nuevo con el comando de arriba. |
| `Falta configurar VITE_API_URL para este entorno` | No existe `.env.development`/`.env.production` o la variable está vacía. En Netlify, definila y hacé un deploy con caché limpia. |
| Login con `401` en producción | Los usuarios demo no existen en producción. Creá el administrador (ver arriba). Si lo insertaste por SQL, comprobá que el hash mida 60 caracteres. |
| Error de CORS en el navegador | `CORS_ORIGIN` no coincide exactamente con el dominio de Netlify (sin barra final). |
| El sitio llama a una URL equivocada | `VITE_API_URL` mal definida o sin redeploy. Se aplica al compilar: hacé *Clear cache and deploy site*. |
| `Cannot find module .../dist/main.js` | El build compila a otra ruta. Revisá qué hay en `dist/` y ajustá `start:prod`. |
| `Faltan columnas en ejercicio (...)` | La tabla es de una versión anterior. Activá `DB_SYNCHRONIZE=true` un inicio, volvé a `false` y repetí `yarn seed:biblioteca`. |
| `yarn seed` → `Command "seed" not found` | El script se llama `yarn seed:biblioteca`. |
| La primera petición tarda casi un minuto | El plan gratuito de Render duerme el servicio por inactividad. |
| No aparecen los datos demo | La tabla `usuario` ya tenía datos, `SEED_DEMO_DATA=false` o estás en producción. Usá una base vacía o reiniciá los datos. |
| No aparece el alumno al vincular por DNI | El alumno tiene que estar registrado previamente con rol `alumno` y el DNI debe coincidir exactamente. |
| `No tenés un plan activo` al iniciar sesión | El entrenador todavía no asignó un plan. Asignalo desde el Planificador. |
| `Registrá tu asistencia para empezar` | Primero hay que registrar la asistencia del día en **Hoy**. |
| `Antes de cerrar, registrá el nivel de molestia de ...` | Completaste la última serie de un ejercicio con molestia previa y falta el seguimiento. El modal se abre automáticamente o podés completarlo desde el aviso. |
| `Esta molestia se reportó en esta sesión: se evaluará en la próxima` | El seguimiento solo aplica a molestias previas al inicio de la sesión actual. |
| Al editar un plan se crea otro | Es intencional: la edición guarda una copia (`· copia por molestia`) para no perder el plan original ni su historial. |
| `yarn mock:api` no responde | El puerto 3000 ya está ocupado por el backend real. Levantá uno u otro; el mock no reemplaza a la API. |

## Alcance y limitaciones

- No hay migraciones automáticas: el esquema se sincroniza con `DB_SYNCHRONIZE=true` y luego se recomienda pasar a migraciones.
- La API simulada (`yarn mock:api`) cubre solo las pantallas del entrenador; el flujo del alumno necesita el backend real.
- La progresión es una recomendación, no una automatización: el entrenador siempre aprueba o rechaza.
- Las molestias no bloquean la creación de planes ni generan alternativas automáticas; el sistema muestra advertencias y el entrenador decide.
- El frontend no usa router: si en el futuro se necesitan URLs compartibles o deep links, habría que incorporarlo.
