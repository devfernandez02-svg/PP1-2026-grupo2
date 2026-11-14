-- =====================================================================
-- DATOS DE DEMOSTRACIÓN — Aromas Light (base pp1_pedidos)
--
-- Se corre DESPUÉS de sgp_aromasligth.sql (usa a Laura, Martín, Lucía,
-- Diego y Carolina, que crea ese script). Se puede volver a correr: lo
-- primero que hace es borrar lo que haya cargado una corrida anterior.
--
-- Qué deja listo para mostrar (hoy = jueves 12/11/2026):
--   · Catálogo con 8 platos nuevos, todos con su foto de assets/img.
--   · Semana en curso (lun 09/11 – vie 13/11): menú publicado y los 10
--     empleados con pedido CONFIRMADO → consolidado de cualquier día,
--     incluido HOY (10 viandas, la pizza agotada).
--   · Semana de pedido (lun 16/11 – sáb 21/11; el vie 20/11 es feriado):
--     menú publicado, 6 pedidos confirmados, 1 en borrador y 3 empleados
--     sin pedido (a ellos les llega el recordatorio de cierre).
--     La pizza del martes 17/11 quedó agotada.
--   · Semana del 23/11: menú en borrador (sin publicar) del mar 24 y mié 25.
--   · Feriados: 20/11 (ya estaba), 08/12 (ya estaba) y 25/12 (Navidad).
--   · Avisos al administrador por cada pedido confirmado (campana).
--   · 6 empleados nuevos (uno desactivado, para Gestión de usuarios).
--
-- Contraseña de todos los usuarios de prueba: cambiar123
-- (texto plano a propósito, igual que el script oficial: el primer login
-- la reemplaza por su hash BCrypt).
--
-- Cómo correrlo: phpMyAdmin > pp1_pedidos > SQL > pegar > Continuar.
-- =====================================================================
SET NAMES utf8mb4;
USE pp1_pedidos;

START TRANSACTION;

-- ---------------------------------------------------------------------
-- 0) LIMPIEZA de una corrida anterior (solo lo que carga este script)
-- ---------------------------------------------------------------------
DELETE FROM notificacion
 WHERE asunto = 'Nuevo pedido confirmado' AND fecha_envio >= '2026-11-03';

DELETE FROM pedido_dia WHERE fecha_entrega BETWEEN '2026-11-09' AND '2026-11-27';
DELETE p FROM pedido p
 WHERE p.fecha_pedido BETWEEN '2026-11-03' AND '2026-11-27'
   AND NOT EXISTS (SELECT 1 FROM pedido_dia pd WHERE pd.id_pedido = p.id_pedido);

DELETE mp FROM menu_plato mp
  JOIN menu_dia md ON md.id_menu_dia = mp.id_menu_dia
 WHERE md.fecha BETWEEN '2026-11-09' AND '2026-11-27';
DELETE FROM menu_dia   WHERE fecha BETWEEN '2026-11-09' AND '2026-11-27';
DELETE FROM asistencia WHERE fecha BETWEEN '2026-11-09' AND '2026-11-27';

DELETE n FROM notificacion n JOIN usuario u ON u.id_usuario = n.id_usuario
 WHERE u.correo IN ('sofia.acosta@empresa.com.ar', 'tomas.medina@empresa.com.ar',
                    'valentina.ruiz@empresa.com.ar', 'joaquin.herrera@empresa.com.ar',
                    'camila.ortiz@empresa.com.ar', 'facundo.molina@empresa.com.ar',
                    'gabriela.torres@empresa.com.ar');
DELETE FROM usuario
 WHERE correo IN ('sofia.acosta@empresa.com.ar', 'tomas.medina@empresa.com.ar',
                  'valentina.ruiz@empresa.com.ar', 'joaquin.herrera@empresa.com.ar',
                  'camila.ortiz@empresa.com.ar', 'facundo.molina@empresa.com.ar',
                  'gabriela.torres@empresa.com.ar');

DELETE FROM plato
 WHERE nombre IN ('Milanesa con papas fritas', 'Suprema de pollo con ensalada',
                  'Pollo grillado con puré', 'Pastel de papa', 'Spaghetti con salsa pomodoro',
                  'Arroz con carne y verduras', 'Tarta de jamón y queso',
                  'Pizza muzzarella con aceitunas');

DELETE FROM dia_no_laborable WHERE fecha = '2026-12-25';

-- ---------------------------------------------------------------------
-- 1) PLATOS: catálogo con fotos reales de frontend/assets/img
-- ---------------------------------------------------------------------
-- Los del script oficial apuntaban a fotos que no existen: se corrigen.
UPDATE plato SET imagen = 'assets/img/tarta-de-verduras.webp' WHERE nombre = 'Tarta de verdura';
UPDATE plato SET imagen = 'assets/img/foto_comida.png'
 WHERE nombre IN ('Milanesa con puré', 'Ensalada César', 'Pollo al horno con papas',
                  'Ñoquis con salsa fileto', 'Wok de vegetales');

INSERT INTO plato (nombre, descripcion, imagen, categoria) VALUES
  ('Milanesa con papas fritas',      'Milanesa de carne con papas fritas y una rodaja de limón.',         'assets/img/suprema.jfif',                'clásico'),
  ('Suprema de pollo con ensalada',  'Suprema empanada con ensalada de lechuga, tomate y cebolla.',       'assets/img/suprema.webp',                'clásico'),
  ('Pollo grillado con puré',        'Pechuga a la plancha con puré de papas y perejil.',                  'assets/img/Suprema.png',                 'liviano'),
  ('Pastel de papa',                 'Carne picada a la criolla con puré de papas gratinado.',             'assets/img/pastelpapa.jpg',              'clásico'),
  ('Spaghetti con salsa pomodoro',   'Spaghetti con salsa de tomate natural, albahaca y queso rallado.',   'assets/img/tallarines.jpg',              'pastas'),
  ('Arroz con carne y verduras',     'Arroz salteado con carne, morrón y zanahoria.',                      'assets/img/guizo.jfif',                  'clásico'),
  ('Tarta de jamón y queso',         'Porción de tarta casera de jamón y queso gratinada.',                'assets/img/tarta.jfif',                  'clásico'),
  ('Pizza muzzarella con aceitunas', 'Pizza de masa casera con muzzarella, salsa de tomate y aceitunas.',  'assets/img/n9YGrfD3a_2000x1500__1.jpg',  'clásico');

-- ---------------------------------------------------------------------
-- 2) USUARIOS: 6 empleados nuevos (Gabriela, desactivada)
-- ---------------------------------------------------------------------
INSERT INTO usuario (nombre, apellido, correo, contrasena, telefono, rol, activo) VALUES
  ('Sofía',     'Acosta',  'sofia.acosta@empresa.com.ar',     'cambiar123', '+5493415550101', 'EMPLEADO', TRUE),
  ('Tomás',     'Medina',  'tomas.medina@empresa.com.ar',     'cambiar123', '+5493425550102', 'EMPLEADO', TRUE),
  ('Valentina', 'Ruiz',    'valentina.ruiz@empresa.com.ar',   'cambiar123', '+5493435550103', 'EMPLEADO', TRUE),
  ('Joaquín',   'Herrera', 'joaquin.herrera@empresa.com.ar',  'cambiar123', '+5493415550104', 'EMPLEADO', TRUE),
  ('Camila',    'Ortiz',   'camila.ortiz@empresa.com.ar',     'cambiar123', '+5493415550105', 'EMPLEADO', TRUE),
  ('Facundo',   'Molina',  'facundo.molina@empresa.com.ar',   'cambiar123', '+5493415550106', 'EMPLEADO', TRUE),
  ('Gabriela',  'Torres',  'gabriela.torres@empresa.com.ar',  'cambiar123', '+5493415550107', 'EMPLEADO', FALSE);

-- ---------------------------------------------------------------------
-- 3) FERIADOS (20/11 y 08/12 ya vienen en el script oficial)
-- ---------------------------------------------------------------------
INSERT INTO dia_no_laborable (fecha, motivo) VALUES ('2026-12-25', 'Navidad');

-- ---------------------------------------------------------------------
-- 4) MENÚS (los crea Laura, id 1)
-- ---------------------------------------------------------------------
INSERT INTO menu_dia (fecha, descripcion, publicado, id_usuario_creador) VALUES
  -- Semana en curso
  ('2026-11-09', 'Menú del lunes',     TRUE, 1),
  ('2026-11-10', 'Menú del martes',    TRUE, 1),
  ('2026-11-11', 'Menú del miercoles', TRUE, 1),
  ('2026-11-12', 'Menú del jueves',    TRUE, 1),
  ('2026-11-13', 'Menú del viernes',   TRUE, 1),
  -- Semana de pedido (el viernes 20/11 es feriado: sin menú)
  ('2026-11-16', 'Menú del lunes',     TRUE, 1),
  ('2026-11-17', 'Menú del martes',    TRUE, 1),
  ('2026-11-18', 'Menú del miercoles', TRUE, 1),
  ('2026-11-19', 'Menú del jueves',    TRUE, 1),
  ('2026-11-21', 'Menú del sabado',    TRUE, 1),
  -- Semana siguiente: borrador sin publicar
  ('2026-11-24', 'Menú del martes',    FALSE, 1),
  ('2026-11-25', 'Menú del miercoles', FALSE, 1);

-- Opciones de cada día. El stock es el inicial; al final se le resta
-- lo ya confirmado (igual que hace el sistema al confirmar un pedido).
INSERT INTO menu_plato (id_menu_dia, id_plato, stock_disponible)
SELECT md.id_menu_dia, p.id_plato, x.stock
  FROM (
    SELECT '2026-11-09' AS f, 'Milanesa con papas fritas' AS n, 20 AS stock
    UNION ALL SELECT '2026-11-09', 'Tarta de verdura', 15
    UNION ALL SELECT '2026-11-09', 'Pollo grillado con puré', 12
    UNION ALL SELECT '2026-11-10', 'Spaghetti con salsa pomodoro', 20
    UNION ALL SELECT '2026-11-10', 'Tarta de jamón y queso', 15
    UNION ALL SELECT '2026-11-10', 'Suprema de pollo con ensalada', 12
    UNION ALL SELECT '2026-11-11', 'Pastel de papa', 20
    UNION ALL SELECT '2026-11-11', 'Arroz con carne y verduras', 15
    UNION ALL SELECT '2026-11-11', 'Ensalada César', 10
    UNION ALL SELECT '2026-11-12', 'Pizza muzzarella con aceitunas', 5      -- se agota hoy
    UNION ALL SELECT '2026-11-12', 'Milanesa con papas fritas', 15
    UNION ALL SELECT '2026-11-12', 'Tarta de verdura', 12
    UNION ALL SELECT '2026-11-13', 'Arroz con carne y verduras', 15
    UNION ALL SELECT '2026-11-13', 'Pollo grillado con puré', 15
    UNION ALL SELECT '2026-11-13', 'Spaghetti con salsa pomodoro', 15
    UNION ALL SELECT '2026-11-16', 'Suprema de pollo con ensalada', 15
    UNION ALL SELECT '2026-11-16', 'Pastel de papa', 15
    UNION ALL SELECT '2026-11-16', 'Tarta de verdura', 12
    UNION ALL SELECT '2026-11-17', 'Pizza muzzarella con aceitunas', 2      -- agotada para la demo
    UNION ALL SELECT '2026-11-17', 'Pollo grillado con puré', 15
    UNION ALL SELECT '2026-11-17', 'Tarta de jamón y queso', 12
    UNION ALL SELECT '2026-11-18', 'Milanesa con papas fritas', 20
    UNION ALL SELECT '2026-11-18', 'Spaghetti con salsa pomodoro', 15
    UNION ALL SELECT '2026-11-18', 'Ensalada César', 10
    UNION ALL SELECT '2026-11-19', 'Arroz con carne y verduras', 15
    UNION ALL SELECT '2026-11-19', 'Pastel de papa', 12
    UNION ALL SELECT '2026-11-19', 'Pollo grillado con puré', 15
    UNION ALL SELECT '2026-11-21', 'Tarta de jamón y queso', 12
    UNION ALL SELECT '2026-11-21', 'Spaghetti con salsa pomodoro', 15
    UNION ALL SELECT '2026-11-21', 'Suprema de pollo con ensalada', 15
    UNION ALL SELECT '2026-11-24', 'Milanesa con papas fritas', 20
    UNION ALL SELECT '2026-11-24', 'Tarta de verdura', 15
    UNION ALL SELECT '2026-11-25', 'Spaghetti con salsa pomodoro', 20
    UNION ALL SELECT '2026-11-25', 'Suprema de pollo con ensalada', 15
  ) x
  JOIN menu_dia md ON md.fecha = x.f
  JOIN plato p     ON p.nombre = x.n;

-- ---------------------------------------------------------------------
-- 5) PEDIDOS — cabeceras (un pedido por empleado y por semana)
-- ---------------------------------------------------------------------
INSERT INTO pedido (id_usuario, fecha_pedido, estado)
SELECT u.id_usuario, x.fp, x.estado
  FROM (
    -- Semana en curso: todos confirmaron la semana pasada
              SELECT 'martin.sosa@empresa.com.ar'      AS c, '2026-11-05' AS fp, 'CONFIRMADO' AS estado
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar',  '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'diego.romero@empresa.com.ar',     '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar',     '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'tomas.medina@empresa.com.ar',     '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar',   '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar',  '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar',     '2026-11-05', 'CONFIRMADO'
    UNION ALL SELECT 'facundo.molina@empresa.com.ar',   '2026-11-05', 'CONFIRMADO'
    -- Semana de pedido: 6 confirmados, 1 borrador; Carolina, Valentina y Facundo todavía no pidieron
    UNION ALL SELECT 'martin.sosa@empresa.com.ar',      '2026-11-10', 'CONFIRMADO'
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar',  '2026-11-10', 'CONFIRMADO'
    UNION ALL SELECT 'diego.romero@empresa.com.ar',     '2026-11-11', 'CONFIRMADO'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar',     '2026-11-11', 'CONFIRMADO'
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar',  '2026-11-12', 'CONFIRMADO'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar',     '2026-11-12', 'CONFIRMADO'
    UNION ALL SELECT 'tomas.medina@empresa.com.ar',     '2026-11-12', 'BORRADOR'
  ) x
  JOIN usuario u ON u.correo = x.c;

-- ---------------------------------------------------------------------
-- 6) PEDIDOS — una línea por día (el plato siempre es del menú de ese día)
-- ---------------------------------------------------------------------
INSERT INTO pedido_dia (id_pedido, id_menu_dia, id_plato, fecha_entrega, comentario)
SELECT pe.id_pedido, md.id_menu_dia, pl.id_plato, md.fecha, x.comentario
  FROM (
    -- ===== Semana en curso (pedido del 05/11) =====
              SELECT 'martin.sosa@empresa.com.ar' AS c, '2026-11-05' AS fp, '2026-11-09' AS f, 'Milanesa con papas fritas' AS n, 'Sin sal en las papas' AS comentario
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-05', '2026-11-10', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-05', '2026-11-11', 'Pastel de papa', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-05', '2026-11-12', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-05', '2026-11-13', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-11-05', '2026-11-09', 'Tarta de verdura', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-11-05', '2026-11-11', 'Ensalada César', 'Sin pollo, soy vegetariana'
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-11-05', '2026-11-12', 'Tarta de verdura', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-11-05', '2026-11-13', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-11-05', '2026-11-09', 'Pollo grillado con puré', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-11-05', '2026-11-10', 'Suprema de pollo con ensalada', 'Ensalada sin cebolla'
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-11-05', '2026-11-12', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-11-05', '2026-11-10', 'Tarta de jamón y queso', NULL
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-11-05', '2026-11-11', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-11-05', '2026-11-12', 'Pizza muzzarella con aceitunas', 'Sin aceitunas'
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-11-05', '2026-11-13', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-05', '2026-11-09', 'Tarta de verdura', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-05', '2026-11-10', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-05', '2026-11-11', 'Ensalada César', 'Aderezo aparte'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-05', '2026-11-12', 'Tarta de verdura', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-05', '2026-11-13', 'Pollo grillado con puré', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-11-05', '2026-11-09', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-11-05', '2026-11-11', 'Pastel de papa', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-11-05', '2026-11-12', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar', '2026-11-05', '2026-11-10', 'Suprema de pollo con ensalada', NULL
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar', '2026-11-05', '2026-11-12', 'Milanesa con papas fritas', 'Papas bien doradas'
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar', '2026-11-05', '2026-11-13', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-05', '2026-11-09', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-05', '2026-11-10', 'Suprema de pollo con ensalada', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-05', '2026-11-11', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-05', '2026-11-12', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-05', '2026-11-13', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-11-05', '2026-11-09', 'Pollo grillado con puré', NULL
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-11-05', '2026-11-11', 'Ensalada César', NULL
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-11-05', '2026-11-12', 'Tarta de verdura', 'Celíaca: sin masa si es posible'
    UNION ALL SELECT 'facundo.molina@empresa.com.ar', '2026-11-05', '2026-11-10', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'facundo.molina@empresa.com.ar', '2026-11-05', '2026-11-12', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'facundo.molina@empresa.com.ar', '2026-11-05', '2026-11-13', 'Pollo grillado con puré', NULL
    -- ===== Semana de pedido 16/11 – 19/11 =====
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-10', '2026-11-16', 'Suprema de pollo con ensalada', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-10', '2026-11-17', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-10', '2026-11-18', 'Milanesa con papas fritas', 'Sin sal en las papas'
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-11-10', '2026-11-19', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-11-10', '2026-11-16', 'Tarta de verdura', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-11-10', '2026-11-18', 'Ensalada César', 'Sin pollo, soy vegetariana'
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-11-10', '2026-11-19', 'Pastel de papa', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-11-11', '2026-11-16', 'Pastel de papa', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-11-11', '2026-11-18', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-11-11', '2026-11-19', 'Pollo grillado con puré', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-11', '2026-11-16', 'Tarta de verdura', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-11', '2026-11-17', 'Pollo grillado con puré', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-11', '2026-11-18', 'Ensalada César', 'Aderezo aparte'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-11-11', '2026-11-19', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-12', '2026-11-17', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-12', '2026-11-18', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-11-12', '2026-11-19', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-11-12', '2026-11-16', 'Suprema de pollo con ensalada', 'Celíaca: sin empanado si es posible'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-11-12', '2026-11-19', 'Pollo grillado con puré', NULL
    -- Borrador de Tomás (todavía no confirmó)
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-11-12', '2026-11-16', 'Pastel de papa', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-11-12', '2026-11-18', 'Milanesa con papas fritas', NULL
  ) x
  JOIN usuario  u  ON u.correo = x.c
  JOIN pedido   pe ON pe.id_usuario = u.id_usuario AND pe.fecha_pedido = x.fp
  JOIN menu_dia md ON md.fecha = x.f
  JOIN plato    pl ON pl.nombre = x.n;
-- ---------------------------------------------------------------------
-- 7) STOCK: se descuenta lo ya confirmado (como al confirmar en el sistema)
-- ---------------------------------------------------------------------
UPDATE menu_plato mp
  JOIN menu_dia md ON md.id_menu_dia = mp.id_menu_dia
   SET mp.stock_disponible = mp.stock_disponible - (
         SELECT COUNT(*) FROM pedido_dia pd
           JOIN pedido pe ON pe.id_pedido = pd.id_pedido
          WHERE pd.id_menu_dia = mp.id_menu_dia
            AND pd.id_plato = mp.id_plato
            AND pe.estado = 'CONFIRMADO')
 WHERE md.fecha BETWEEN '2026-11-09' AND '2026-11-27';

-- ---------------------------------------------------------------------
-- 8) ASISTENCIA: lunes a sábado de cada semana en la que el empleado pidió
--    (asiste = tiene un plato ese día)
-- ---------------------------------------------------------------------
INSERT INTO asistencia (id_usuario, fecha, asiste)
SELECT u.id_usuario, d.f,
       EXISTS (SELECT 1 FROM pedido_dia pd JOIN pedido pe ON pe.id_pedido = pd.id_pedido
                WHERE pe.id_usuario = u.id_usuario AND pd.fecha_entrega = d.f)
  FROM usuario u
  JOIN (          SELECT DATE('2026-11-09') AS f, DATE('2026-11-09') AS lunes
        UNION ALL SELECT '2026-11-10', '2026-11-09' UNION ALL SELECT '2026-11-11', '2026-11-09'
        UNION ALL SELECT '2026-11-12', '2026-11-09' UNION ALL SELECT '2026-11-13', '2026-11-09'
        UNION ALL SELECT '2026-11-14', '2026-11-09'
        UNION ALL SELECT '2026-11-16', '2026-11-16' UNION ALL SELECT '2026-11-17', '2026-11-16'
        UNION ALL SELECT '2026-11-18', '2026-11-16' UNION ALL SELECT '2026-11-19', '2026-11-16'
        UNION ALL SELECT '2026-11-20', '2026-11-16' UNION ALL SELECT '2026-11-21', '2026-11-16') d
 WHERE u.rol = 'EMPLEADO'
   AND EXISTS (SELECT 1 FROM pedido_dia pd JOIN pedido pe ON pe.id_pedido = pd.id_pedido
                WHERE pe.id_usuario = u.id_usuario
                  AND pd.fecha_entrega BETWEEN d.lunes AND DATE_ADD(d.lunes, INTERVAL 5 DAY));

-- ---------------------------------------------------------------------
-- 9) CAMPANA DEL ADMIN: un aviso por pedido confirmado de la semana de pedido
--    (mismo texto que arma PedidoService). Los de hoy quedan sin leer.
-- ---------------------------------------------------------------------
INSERT INTO notificacion (id_usuario, fecha_envio, asunto, mensaje, leida)
SELECT 1,
       TIMESTAMP(pe.fecha_pedido, '10:30:00'),
       'Nuevo pedido confirmado',
       CONCAT(u.nombre, ' ', u.apellido, ' confirmó su pedido de la semana del 16/11: ',
              GROUP_CONCAT(CONCAT(ELT(WEEKDAY(pd.fecha_entrega) + 1, 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'),
                                  ' ', DATE_FORMAT(pd.fecha_entrega, '%d/%m'), ' ', pl.nombre)
                           ORDER BY pd.fecha_entrega SEPARATOR '; '),
              '.'),
       pe.fecha_pedido < '2026-11-12'
  FROM pedido pe
  JOIN usuario u     ON u.id_usuario = pe.id_usuario
  JOIN pedido_dia pd ON pd.id_pedido = pe.id_pedido
  JOIN plato pl      ON pl.id_plato = pd.id_plato
 WHERE pe.estado = 'CONFIRMADO'
   AND pd.fecha_entrega BETWEEN '2026-11-16' AND '2026-11-21'
 GROUP BY pe.id_pedido, u.nombre, u.apellido, pe.fecha_pedido;

COMMIT;

-- =====================================================================
-- Verificación rápida (lo esperado al lado)
-- =====================================================================
SELECT COUNT(*) AS viandas_hoy_12_11 FROM pedido_dia pd JOIN pedido pe ON pe.id_pedido = pd.id_pedido
 WHERE pd.fecha_entrega = '2026-11-12' AND pe.estado = 'CONFIRMADO';                         -- 10
SELECT COUNT(*) AS pedidos_confirmados_semana_16_11 FROM pedido
 WHERE fecha_pedido BETWEEN '2026-11-10' AND '2026-11-12' AND estado = 'CONFIRMADO';         -- 6
SELECT COUNT(*) AS platos_con_foto FROM plato WHERE imagen NOT LIKE '%foto_comida%';          -- 9
