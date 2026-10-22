# Integración del frontend con Spring Boot

El frontend ya está preparado para hablar con una API REST. Todas las pantallas
piden y guardan datos **solo** a través de `assets/JS/api.js`, así que conectar el
backend no requiere tocar ninguna pantalla.

## 1. Modo demo vs. backend real

En `assets/JS/api.js`:

```js
const CONFIG = {
  USAR_MOCK: true,                          // false = usar el backend real
  BASE_URL: 'http://localhost:8080/api',
  ...
};
```

- `USAR_MOCK: true` → los datos salen de `data/*.json` y los cambios se guardan en el
  `localStorage` del navegador. Para volver a los datos iniciales:
  `Api.reiniciarDatosDemo()` en la consola y recargar.
- `USAR_MOCK: false` → cada servicio llama al endpoint indicado abajo, con el token
  en `Authorization: Bearer <token>`.

Usuarios de demo: `carlosperez@gmail.com` / `empleado123` (empleado) y
`admin@aromaslight.com` / `admin1234` (administrador).

## 2. Servir el frontend desde Spring Boot

Copiar el contenido de `frontend/` a `src/main/resources/static/`. Todas las rutas
son relativas, así que `http://localhost:8080/` abre `index.html` y redirige al login.
Si el frontend se sirve desde otro origen (ej. Live Server), habilitar CORS para ese origen.

## 3. Endpoints esperados

| Método | Ruta | Cuerpo | Respuesta | Pantalla |
|---|---|---|---|---|
| POST | `/api/auth/login` | `{ email, password }` | `{ token, usuario }` | 1 |
| POST | `/api/auth/registro` | `{ nombre, fechaNacimiento, email, telefono, usuario, password }` | `usuario` | 9 |
| POST | `/api/auth/recuperar` | `{ email }` | 204 | 10 |
| POST | `/api/auth/logout` | — | 204 | todas |
| GET | `/api/usuarios/me` | — | `usuario` | 6 |
| PUT | `/api/usuarios/me` | `{ nombre, fechaNacimiento, email, dni, telefono, comentarios, foto }` | `usuario` | 6 |
| GET | `/api/usuarios` | — | `usuario[]` | 11, 12 (ADMIN) |
| PATCH | `/api/usuarios/{id}/rol` | `{ rol }` | `usuario` | 12 (ADMIN) |
| PATCH | `/api/usuarios/{id}/estado` | `{ activo }` | `usuario` | 12 (ADMIN) |
| GET | `/api/asistencia` | — | `{ dias: ['lunes', ...] }` | 2 |
| PUT | `/api/asistencia` | `{ dias }` | `{ dias }` | 2 |
| GET | `/api/menu?publicado=true` | — | `plato[]` | 3 |
| GET | `/api/menu` | — | `plato[]` (incluye borradores) | 4, 7, 11, 13 |
| PUT | `/api/menu/publicar` | `plato[]` | `plato[]` | 7 (ADMIN) |
| GET | `/api/menu/platos-con-pedidos` | — | `['lun-01', ...]` | 7 (ADMIN) |
| GET | `/api/pedidos/mios` | — | `pedido[]` | 13 |
| GET | `/api/pedidos/{id}` | — | `pedido` | 3, 4 |
| POST | `/api/pedidos` | `{ semana, items: [{ dia, fecha, platoId }] }` | `pedido` (BORRADOR) | 3 |
| PUT | `/api/pedidos/{id}` | igual que POST | `pedido` (vuelve a BORRADOR) | 3 |
| POST | `/api/pedidos/{id}/confirmar` | `{ comentarios: { lunes: '...' } }` | `pedido` (CONFIRMADO) | 4 |
| DELETE | `/api/pedidos/{id}` | — | 204 | 4, 13 |
| GET | `/api/consolidado?fecha=AAAA-MM-DD` | — | `{ fecha, filas, totales, totalEmpleados }` | 5, 11 (ADMIN) |
| POST | `/api/consolidado/enviar` | `{ fecha }` | `{ fecha, enviadoEn }` | 5 (ADMIN) |
| GET | `/api/feriados` | — | `[{ fecha, motivo }]` | 3, 8, 11 |
| PUT | `/api/feriados/{fecha}` | `{ motivo }` | `{ fecha, motivo }` | 8 (ADMIN) |
| DELETE | `/api/feriados/{fecha}` | — | 204 | 8 (ADMIN) |

## 4. Formas de los datos (DTO)

```jsonc
// usuario (nunca incluir la contraseña en las respuestas)
{ "id": 1, "nombre": "Carlos Perez", "usuario": "carlosperez", "email": "...", "rol": "EMPLEADO" | "ADMIN",
  "activo": true, "fechaNacimiento": "06/04/1996", "dni": "11200300", "telefono": "3422222222",
  "comentarios": "", "foto": null }

// plato
{ "id": "lun-01", "dia": "lunes", "titulo": "Guiso de Arroz", "descripcion": "...",
  "imagen": "assets/img/guizo.jfif", "alt": "...", "stock": 25, "publicado": true }

// pedido
{ "id": 1, "usuarioId": 1, "empleado": "Carlos Perez", "estado": "BORRADOR" | "CONFIRMADO",
  "semana": "2026-10-26",
  "items": [{ "dia": "lunes", "fecha": "2026-10-26", "platoId": "lun-01", "titulo": "Guiso de Arroz", "comentario": "" }] }
```

- Días válidos: `lunes, martes, miercoles, jueves, viernes, sabado` (sin tildes).
- Fechas de la API en formato ISO `AAAA-MM-DD`; la fecha de nacimiento viaja como `dd/mm/aaaa`.
- Las imágenes nuevas (plato y foto de perfil) se envían como *data URL* (base64). Si se
  prefiere subida multipart, solo cambia el `FileReader` de `admin-menu.js` / `perfil.js`.

## 5. Errores

Ante un error, responder con el código HTTP correspondiente y un JSON
`{ "mensaje": "Texto para el usuario" }` (también se acepta `message`, el formato
por defecto de Spring). El frontend muestra ese texto tal cual.

- `401` en cualquier ruta que no sea `/api/auth/*` → el frontend cierra la sesión y vuelve al login.
- `409` para conflictos (email repetido, plato agotado, etc.).

## 6. Seguridad por rol

Las pantallas declaran el rol que requieren en `<body data-roles="...">` y `sesion.js`
redirige si no corresponde. **Esto es solo de interfaz**: el backend debe validar el rol
en cada endpoint marcado como ADMIN (por ejemplo con `@PreAuthorize("hasRole('ADMIN')")`).
