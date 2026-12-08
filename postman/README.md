# Colección Postman — FitTracker API

Colección manual complementaria en formato estándar **Postman v2.1** (`36` requests que cubren los `33` endpoints reales del backend NestJS).

## Archivos incluidos

- `FitTracker.postman_collection.json`: colección v2.1 con aserciones `pm.test(...)` y captura encadenada de tokens e IDs.
- `FitTracker.postman_environment.json`: entorno local (`FitTracker local`) apuntando a `http://localhost:3000` con las credenciales demo del seed.

## Requisitos previos

1. Base MySQL corriendo y backend iniciado desde `backend/`:
   ```powershell
   yarn start:dev
   ```
   En desarrollo, el primer arranque con base vacía carga usuarios, catálogo, plan, sesión cerrada y molestias de ejemplo (contraseña: `1234`).

## Cómo importar y ejecutar

1. En Postman, seleccioná **Import** y cargá ambos archivos JSON (`FitTracker.postman_collection.json` y `FitTracker.postman_environment.json`).
2. Elegí el environment **FitTracker local** arriba a la derecha.
3. Ejecutá las requests en orden (o corré la colección completa con **Collection Runner**):
   `Auth` → `Vínculos y alumnos` → `Catálogo` → `Molestias` → `Planes` → `Entrenamiento` → `Historial y estadísticas` → `Sugerencias`.

*(También podés correrla por CLI con Newman usando la colección y el environment.)*

## Notas de funcionamiento

- **Idempotencia:** si corrés la colección más de una vez sobre la misma base, `Registro alumno`, `Crear entrenador (admin)`, `Vincular alumno por DNI`, `Crear ejercicio` y `Registrar asistencia` aceptan `201` o `409`. Si `Crear ejercicio` devuelve `409`, la colección conserva el `ejercicioId` obtenido previamente en `Listar ejercicios`.
- **Seguimiento de molestia:** el backend exige sesión abierta y una molestia reportada **antes** de crear la sesión (`molestia.creada < sesion.creada`). Por eso la carpeta `Molestias` precede a `Planes` y `Entrenamiento`, y `Seguimiento de molestia` corre antes de `Cerrar sesión`.
- **Aprobar / rechazar sugerencia (US 28):** `PATCH /sugerencias/:id` acepta `"aprobada"` o `"rechazada"`. Si la base todavía no tiene sugerencias pendientes generadas por la lógica de progresión, `Pendientes del entrenador` devuelve `[]` y `Aprobar sugerencia` contempla `404`.
- **Pruebas automatizadas e integración:** las `37` pruebas de integración contra MySQL real (`fittracker_test`) y la medición de rendimiento (`TC-53` / métrica **M7**, percentil `p95` con 10.000 series) se ejecutan de forma automatizada con **Jest + Supertest** desde `backend/` (`yarn test:int`).
