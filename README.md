# PP1 2026 — Sistema de Gestión de Pedidos de Almuerzo

**Grupo 2**

**Integrantes**:
- Juan Ignacio Fernandez Vergara
- Gema Lila Firpo
- Francisco Cayetano Pagliano
- Mariano Augusto Lopez
- Agustin Sebastian Solari

---

## Descripción

Sistema web para que los empleados de una empresa elijan su vianda semanal y para que la administración
publique el menú y obtenga el consolidado diario para la cocina.

- **Empleado**: se registra, configura los días de asistencia presencial, consulta el menú, arma, modifica,
  confirma o cancela su pedido, y recibe notificaciones (apertura y cierre de la ventana de pedidos).
- **Administrador**: administra el menú y los platos (con imagen), el calendario de feriados, la ventana de
  pedidos semanal, los usuarios (rol y estado) y genera/envía el consolidado diario.

## Tecnologías

| Capa | Tecnología |
|------|-----------|
| Frontend | HTML, CSS y JavaScript (sin framework) |
| Backend | Java 17, Spring Boot 3.3.5 (Web, Data JPA, Validation), BCrypt |
| Base de datos | MySQL (base `pp1_pedidos`) |

## Estructura del repositorio

```
├── backend/                 → API REST (Spring Boot, Maven)
│   ├── bd/                  → Scripts SQL (esquema, datos de demo, migraciones)
│   ├── src/main/java/ar/edu/pp1/pedidos/
│   │   ├── controlador/     → Endpoints REST
│   │   ├── servicio/        → Reglas de negocio
│   │   ├── repositorio/     → Acceso a datos (Spring Data JPA)
│   │   ├── entidad/         → Entidades (una por tabla)
│   │   ├── dto/             → Objetos que viajan por la red
│   │   ├── seguridad/       → Token de sesión, interceptor y @SoloAdmin
│   │   └── config/          → CORS, WebConfig, BCrypt
│   └── src/main/resources/application.properties
├── frontend/                → Pantallas 1 a 14 (HTML/CSS/JS) e INTEGRACION-SPRINGBOOT.md
├── docs/                    → Entregas 1 y 2 (análisis, rúbrica, wireframes)
└── uploads/                 → Imágenes subidas por el administrador (en ejecución)
```

## Cómo ejecutarlo

Requisitos: Java 17+, Maven y MySQL (por ejemplo XAMPP).

1. Iniciar MySQL y ejecutar `backend/bd/sgp_aromasligth.sql` (crea la base `pp1_pedidos`).
2. Opcional: cargar datos de demostración con `backend/bd/datos_demo.sql` (o `datos_demo_expo.sql`).
   Si la base ya existía de antes, aplicar `backend/bd/migracion_notificaciones_y_ventana.sql`.
3. Definir la variable de entorno `DB_PASSWORD` con la clave de MySQL. Si no se define queda vacía
   (el `root` de XAMPP no tiene clave).
4. Desde `backend/` ejecutar:
   ```bash
   mvn spring-boot:run
   ```
5. Abrir **http://localhost:8080**, que redirige al login.

Spring sirve el frontend desde `../frontend`, por lo que front y API comparten origen. También se puede usar
Live Server (puerto 5500); `CorsConfig` lo autoriza.

Usuarios de prueba (clave `cambiar123`): `laura.gimenez@empresa.com.ar` (administradora) y
`martin.sosa@empresa.com.ar` (empleado).

Más detalle en [`frontend/INTEGRACION-SPRINGBOOT.md`](frontend/INTEGRACION-SPRINGBOOT.md).

## API REST (resumen)

| Ruta base | Uso |
|-----------|-----|
| `/api/auth` | login, registro, recuperar contraseña, logout |
| `/api/usuarios` | perfil propio, gestión de usuarios (rol y estado) |
| `/api/asistencia` | días de asistencia presencial |
| `/api/menu`, `/api/platos` | menú semanal y catálogo de platos |
| `/api/pedidos` | pedidos del empleado (crear, modificar, confirmar, cancelar) |
| `/api/consolidado` | consolidado diario y envío a cocina |
| `/api/feriados` | días no laborables e impacto en pedidos |
| `/api/ventana` | ventana de pedidos semanal |
| `/api/notificaciones` | avisos al usuario |

## Pantallas

| N° | Pantalla | N° | Pantalla |
|----|----------|----|----------|
| 1 | Login | 8 | Calendario de feriados |
| 2 | Configurar asistencia | 9 | Registro de usuario |
| 3 | Registrar pedido | 10 | Recuperar contraseña |
| 4 | Resumen del pedido | 11 | Panel de administración |
| 5 | Generar consolidado | 12 | Gestión de usuarios |
| 6 | Perfil | 13 | Mis pedidos |
| 7 | Administrar menú | 14 | Ventana de pedidos |

## Entregas

| Entrega | Contenido | Fecha límite |
|---------|-----------|-------------|
| 1 — Análisis del sistema | [`docs/1er-entrega/`](docs/1er-entrega/) | 30/04/2026 |
| 2 — Diseño de interfaces | [`docs/2da-entrega/README.md`](docs/2da-entrega/README.md) | 25/06/2026 |
| 3 — Frontend codificado | [`frontend/`](frontend/) | 03/09/2026 |
| 4 — Backend funcional | [`backend/`](backend/) | 15/10/2026 |

## Convenciones

Commits con [Conventional Commits](https://www.conventionalcommits.org/): `docs:`, `feat:`, `fix:`,
`style:`, `refactor:`.

Ramas: `main` es siempre la versión estable y entregable. El código se trabaja en ramas
`feature/nombre-descriptivo` y se integra a `main` mediante merge.
