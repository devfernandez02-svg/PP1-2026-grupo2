# Integración del frontend con Spring Boot

Todas las pantallas piden y guardan datos **solo** a través de `assets/JS/api.js`, que
llama a la API REST del backend (`backend/`). Ya no hay modo demo ni archivos `data/*.json`:
los datos salen de la base MySQL `pp1_pedidos`.

## 1. Cómo levantarlo

1. Iniciar MySQL (XAMPP) y ejecutar `backend/bd/sgp_aromasligth.sql` (crea la base `pp1_pedidos`).
2. Requisitos: Java 17+ y Maven.
3. Desde `backend/`: `mvn spring-boot:run`. El usuario de la base es `root` y la clave se lee de la
   variable de entorno `DB_PASSWORD` (si no existe, usa `cambiar` y falla con *Access denied*).
   Con XAMPP, que trae `root` sin clave, hay que definir `DB_PASSWORD` vacía.
4. Abrir **http://localhost:8080** → redirige al login.

Spring sirve el frontend desde `../frontend` (ver `app.frontend-dir`), así front y API
comparten origen y no hay problemas de CORS. Live Server (puerto 5500) también funciona:
`CorsConfig` autoriza `http://127.0.0.1:5500` y `http://localhost:5500`.

Usuarios de prueba (del `.sql`), todos con la clave `cambiar123`:
`laura.gimenez@empresa.com.ar` (administradora) y `martin.sosa@empresa.com.ar` (empleado).
La primera vez que cada uno entra, su clave se guarda hasheada con BCrypt.

## 2. Arquitectura del backend

```
controlador/  recibe HTTP, valida el DTO y delega        (AuthController, PedidoController...)
servicio/     reglas de negocio y transacciones           (PedidoService, MenuService...)
repositorio/  acceso a datos con Spring Data JPA
entidad/      una clase por tabla de pp1_pedidos
dto/          lo que viaja por la red (la única entidad que se expone tal cual es Plato, en /api/platos)
seguridad/    token de sesión + interceptor + @SoloAdmin
config/       CorsConfig, WebConfig (sirve el front e instala el interceptor), SeguridadConfig (BCrypt)
```

Todo está en el paquete `ar.edu.pp1.pedidos`, debajo de `PedidosApplication`.

Los DTO traducen entre los nombres de la base y los que ya usaba el front:

| Base de datos | Front |
|---|---|
| `usuario.nombre` + `apellido` | `nombre` (nombre completo) |
| `usuario.correo` | `email` |
| rol `ADMINISTRADOR` | rol `ADMIN` |
| `menu_plato.id_menu_plato` | `plato.id` (como texto) |
| `plato.nombre` | `plato.nombre` / `item.nombre` (misma clave que el modelo) |
| `menu_plato.stock_disponible` | `plato.stock` |
| `menu_dia.fecha` | `plato.dia` (`lunes`…`sabado`) |
| filas de `asistencia` por fecha | `{ dias: ['lunes', ...] }` |
| `dia_no_laborable` | feriados |

## 3. Endpoints

Todos menos `/api/auth/*` requieren `Authorization: Bearer <token>`.

| Método | Ruta | Cuerpo | Respuesta | Rol |
|---|---|---|---|---|
| POST | `/api/auth/login` | `{ email, password }` | `{ token, usuario }` | — |
| POST | `/api/auth/registro` | `{ nombre, email, telefono, password }` | `usuario` (201) | — |
| POST | `/api/auth/recuperar` | `{ email }` | 204 | — |
| POST | `/api/auth/logout` | — | 204 | — |
| GET | `/api/usuarios/me` | — | `usuario` | todos |
| PUT | `/api/usuarios/me` | `{ nombre, email, telefono }` | `usuario` | todos |
| GET | `/api/usuarios` | — | `usuario[]` | ADMIN |
| PATCH | `/api/usuarios/{id}/rol` | `{ rol }` | `usuario` | ADMIN |
| PATCH | `/api/usuarios/{id}/estado` | `{ activo }` | `usuario` | ADMIN |
| GET | `/api/platos` | — | `Plato[]` (catálogo, entidad tal cual) | todos |
| GET | `/api/platos/{id}` | — | `Plato` o 404 | todos |
| GET | `/api/asistencia` | — | `{ dias }` | todos |
| PUT | `/api/asistencia` | `{ dias }` | `{ dias }` | todos |
| GET | `/api/menu?publicado=true` | — | `plato[]` | todos |
| GET | `/api/menu` | — | `plato[]` (con borradores) | ADMIN |
| PUT | `/api/menu/publicar` | `plato[]` | `plato[]` | ADMIN |
| GET | `/api/menu/platos-con-pedidos` | — | `['12', ...]` | ADMIN |
| GET | `/api/pedidos/mios` | — | `pedido[]` | todos |
| GET | `/api/pedidos/{id}` | — | `pedido` | dueño |
| POST | `/api/pedidos` | `{ semana, items: [{ dia, fecha, platoId }] }` | `pedido` BORRADOR (201) | todos |
| PUT | `/api/pedidos/{id}` | igual que POST | `pedido` BORRADOR | dueño |
| POST | `/api/pedidos/{id}/confirmar` | `{ comentarios: { lunes: '...' } }` | `pedido` CONFIRMADO | dueño |
| DELETE | `/api/pedidos/{id}` | — | 204 (queda CANCELADO) | dueño |
| GET | `/api/consolidado?fecha=AAAA-MM-DD` | — | `{ fecha, filas, totales, totalEmpleados }` | ADMIN |
| POST | `/api/consolidado/enviar` | `{ fecha }` | `{ fecha, enviadoEn }` | ADMIN |
| GET | `/api/feriados` | — | `[{ fecha, motivo }]` | todos |
| PUT | `/api/feriados/{fecha}` | `{ motivo }` | `{ fecha, motivo }` | ADMIN |
| DELETE | `/api/feriados/{fecha}` | — | 204 | ADMIN |
| GET | `/api/notificaciones` | — | `{ noLeidas, notificaciones: [{ id, asunto, mensaje, fechaEnvio, leida }] }` (las 30 más nuevas) | todos (las propias) |
| PATCH | `/api/notificaciones/{id}/leida` | — | 204 | dueño |
| PATCH | `/api/notificaciones/leidas` | — | 204 (todas las propias) | todos |
| GET | `/api/ventana` | — | `{ configurada, diaApertura, horaApertura, diaCierre, horaCierre, abierta, apertura, cierre }` | todos |
| PUT | `/api/ventana` | `{ diaApertura, horaApertura: 'HH:mm', diaCierre, horaCierre: 'HH:mm' }` | igual que GET | ADMIN |

`/api/menu` y `/api/menu/*` aceptan `?semana=AAAA-MM-DD`; sin ese parámetro usan la
semana de pedido (el próximo lunes a sábado).

## 4. Reglas de negocio que aplica el backend

- El stock se descuenta al **confirmar** (UPDATE atómico: nadie se lleva la última porción dos veces)
  y vuelve si el pedido confirmado se modifica o se cancela.
- Un pedido vigente por empleado y por semana; solo para días futuros, con menú publicado y que no sean feriado.
- No se puede marcar feriado un día que ya tiene pedidos confirmados; al marcarlo se despublica su menú.
- El envío del consolidado queda registrado en la tabla `notificacion`.
- Notificaciones (dentro del sistema, sin mails): cada fila de `notificacion` es un aviso para un usuario,
  que lo ve en la campana del encabezado de las pantallas con sesión (`sesion.js`, se actualiza cada minuto).
  Cuando un pedido pasa a **CONFIRMADO**, cada administrador activo recibe "Nuevo pedido confirmado"
  con el empleado, la semana y los platos. Guardar un borrador o volver a confirmar solo para cambiar
  comentarios no avisa.
- Ventana de pedidos (tabla `ventana_pedido`, Pantalla 14 para el admin): un día y hora de apertura y otro
  de cierre que se repiten todas las semanas, dentro de la misma semana (de lunes a domingo).
  Sin ventana configurada no hay restricción. Con la ventana cerrada no se puede crear, modificar,
  confirmar ni cancelar pedidos (409). Cada minuto (`app.ventana-revision-ms`) el backend revisa:
  - al abrir, avisa "Se abrió la ventana de pedidos" a todos los empleados activos;
  - 1 hora antes del cierre, avisa "Falta 1 hora para el cierre de pedidos" solo a los empleados activos
    que no tienen un pedido **CONFIRMADO** para la semana de pedido.
  Cada aviso sale una vez por apertura / cierre (lo registran `apertura_notificada` y
  `recordatorio_notificado`); si el servidor estaba apagado, avisa al arrancar mientras siga abierta.
  La Pantalla 3 muestra hasta cuándo se puede pedir y, si está cerrada, desactiva "Guardar pedido".

## 5. Errores

Siempre `{ "mensaje": "Texto para el usuario" }` con el código HTTP correspondiente
(400 datos inválidos, 401 sin sesión, 403 sin permiso, 404 no existe, 409 conflicto).
Un `401` fuera de `/api/auth/*` hace que el front cierre la sesión y vuelva al login.

## 6. Limitaciones conocidas

- La tabla `usuario` no tiene `dni`, `fechaNacimiento`, `comentarios`, `foto` ni nombre de usuario:
  el perfil y el registro los muestran pero **no se guardan**. Para guardarlos hay que agregar las columnas.
- Las sesiones viven en memoria: al reiniciar el servidor hay que volver a iniciar sesión.
- "Recuperar contraseña" no envía mails (no hay servidor de correo); solo deja registro en el log.
