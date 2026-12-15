-- =====================================================================
-- DATOS PARA LA EXPOSICIÓN — Aromas Light (base pp1_pedidos)
--
-- Pensado para mostrar el sistema el martes 15/12/2026. Se corre DESPUÉS
-- de sgp_aromasligth.sql + datos_demo.sql (usa sus usuarios y platos).
-- Se puede volver a correr: primero borra lo que cargó una corrida anterior,
-- así que sirve para "resetear" la demo si se prueba algo antes.
--
-- Qué deja listo:
--   · Catálogo prolijo: todos los platos del menú con foto de assets/img
--     y descripción (se corrigen los platos de prueba "Suprema de pollo"
--     y "HAMBURGUESA DE LENTEJA").
--   · Semana en curso (lun 14/12 – vie 18/12): menú publicado y los 10
--     empleados de prueba con pedido CONFIRMADO → consolidado de HOY 15/12:
--     10 viandas (5 pizzas, 3 pasteles de papa, 2 spaghetti) y la pizza agotada.
--   · Semana de pedido (lun 21/12 – sáb 26/12; vie 25/12 Navidad):
--     menú publicado con 3 opciones por día (2 el sábado).
--     5 pedidos confirmados (Lucía, Diego, Sofía, Joaquín, Camila),
--     1 borrador (Tomás) y SIN pedido: Martín, Carolina, Valentina y Facundo
--     → con ellos se muestra en vivo cómo pide un empleado.
--     La pizza del lunes 21/12 queda agotada (se ve la regla de stock).
--   · Semana del 28/12: VACÍA a propósito, para cargar en vivo platos
--     y menús desde "Administrar menú" (Pantalla 7).
--     El viernes 01/01/2027 es feriado (Año Nuevo): si se intenta publicar
--     un plato ese día, el sistema lo rechaza (se ve la validación).
--   · Campana del admin: un aviso sin leer por cada pedido confirmado.
--
-- NO toca: la ventana de pedidos, los usuarios, ni los pedidos de Martín
-- de la semana del 21/12 (quedaron cancelados de pruebas anteriores).
--
-- Contraseña de los usuarios de prueba: cambiar123
-- Cómo correrlo: phpMyAdmin > pp1_pedidos > SQL > pegar > Continuar.
-- =====================================================================
SET NAMES utf8mb4;
USE pp1_pedidos;

START TRANSACTION;

-- ---------------------------------------------------------------------
-- 0) LIMPIEZA de una corrida anterior
-- ---------------------------------------------------------------------
-- Pedidos: semana en curso de los 10 empleados de prueba y semana de pedido
-- de los 9 que no son Martín (Martín queda libre para pedir en vivo).
DELETE pd FROM pedido_dia pd
  JOIN pedido pe  ON pe.id_pedido = pd.id_pedido
  JOIN usuario u  ON u.id_usuario = pe.id_usuario
 WHERE (pd.fecha_entrega BETWEEN '2026-12-14' AND '2026-12-19'
        AND u.correo IN ('martin.sosa@empresa.com.ar', 'lucia.fernandez@empresa.com.ar',
                         'diego.romero@empresa.com.ar', 'carolina.benitez@empresa.com.ar',
                         'sofia.acosta@empresa.com.ar', 'tomas.medina@empresa.com.ar',
                         'valentina.ruiz@empresa.com.ar', 'joaquin.herrera@empresa.com.ar',
                         'camila.ortiz@empresa.com.ar', 'facundo.molina@empresa.com.ar'))
    OR (pd.fecha_entrega BETWEEN '2026-12-21' AND '2026-12-26'
        AND u.correo IN ('lucia.fernandez@empresa.com.ar', 'diego.romero@empresa.com.ar',
                         'carolina.benitez@empresa.com.ar', 'sofia.acosta@empresa.com.ar',
                         'tomas.medina@empresa.com.ar', 'valentina.ruiz@empresa.com.ar',
                         'joaquin.herrera@empresa.com.ar', 'camila.ortiz@empresa.com.ar',
                         'facundo.molina@empresa.com.ar'));
DELETE p FROM pedido p
 WHERE p.fecha_pedido BETWEEN '2026-12-10' AND '2026-12-15'
   AND NOT EXISTS (SELECT 1 FROM pedido_dia pd WHERE pd.id_pedido = p.id_pedido);

-- Menús 14/12 – 26/12: se vacían y se vuelven a cargar abajo.
-- (los menús con pedidos —22 y 23/12, por los cancelados de Martín— no se
-- pueden borrar por la FK: se reutilizan.)
DELETE mp FROM menu_plato mp
  JOIN menu_dia md ON md.id_menu_dia = mp.id_menu_dia
 WHERE md.fecha BETWEEN '2026-12-14' AND '2026-12-26';
DELETE md FROM menu_dia md
 WHERE md.fecha BETWEEN '2026-12-14' AND '2026-12-26'
   AND NOT EXISTS (SELECT 1 FROM pedido_dia pd WHERE pd.id_menu_dia = md.id_menu_dia);

-- Asistencia que carga este script
DELETE a FROM asistencia a JOIN usuario u ON u.id_usuario = a.id_usuario
 WHERE (a.fecha BETWEEN '2026-12-14' AND '2026-12-19'
        AND u.correo IN ('martin.sosa@empresa.com.ar', 'lucia.fernandez@empresa.com.ar',
                         'diego.romero@empresa.com.ar', 'carolina.benitez@empresa.com.ar',
                         'sofia.acosta@empresa.com.ar', 'tomas.medina@empresa.com.ar',
                         'valentina.ruiz@empresa.com.ar', 'joaquin.herrera@empresa.com.ar',
                         'camila.ortiz@empresa.com.ar', 'facundo.molina@empresa.com.ar'))
    OR (a.fecha BETWEEN '2026-12-21' AND '2026-12-26'
        AND u.correo IN ('lucia.fernandez@empresa.com.ar', 'diego.romero@empresa.com.ar',
                         'sofia.acosta@empresa.com.ar', 'tomas.medina@empresa.com.ar',
                         'joaquin.herrera@empresa.com.ar', 'camila.ortiz@empresa.com.ar'));

-- Avisos al admin que carga este script (los de Martín no se tocan)
DELETE FROM notificacion
 WHERE id_usuario = 1 AND asunto = 'Nuevo pedido confirmado'
   AND fecha_envio BETWEEN '2026-12-14 09:00:00' AND '2026-12-14 12:59:59'
   AND mensaje LIKE '%semana del 21/12%';

-- ---------------------------------------------------------------------
-- 1) CATÁLOGO: fotos de assets/img y descripciones prolijas
-- ---------------------------------------------------------------------
UPDATE plato SET nombre = 'Hamburguesa de lenteja',
                 descripcion = 'Medallón casero de lentejas con ensalada de repollo morado y rúcula.',
                 imagen = 'assets/img/hamburguesa-lenteja.jpg', categoria = 'vegetariano'
 WHERE nombre = 'HAMBURGUESA DE LENTEJA';
UPDATE plato SET descripcion = 'Suprema de pollo empanada al horno con limón.',
                 imagen = 'assets/img/suprema.jfif', categoria = 'clásico'
 WHERE nombre = 'Suprema de pollo';
UPDATE plato SET imagen = 'assets/img/milanesa.jpg'
 WHERE nombre IN ('Milanesa con papas fritas', 'Milanesa con puré');
UPDATE plato SET imagen = 'assets/img/pollo-al-horno.jpg',
                 descripcion = 'Pollo al horno con romero y limón, con papas doradas.'
 WHERE nombre = 'Pollo al horno con papas';
UPDATE plato SET imagen = 'assets/img/pastelpapa.jpg' WHERE nombre = 'Pastel de papa';

-- ---------------------------------------------------------------------
-- 2) FERIADO para la semana que se arma en vivo
-- ---------------------------------------------------------------------
INSERT IGNORE INTO dia_no_laborable (fecha, motivo) VALUES ('2027-01-01', 'Año Nuevo');

-- ---------------------------------------------------------------------
-- 3) MENÚS (los crea Laura, id 1). 22 y 23/12 ya existían: se publican.
-- ---------------------------------------------------------------------
INSERT INTO menu_dia (fecha, descripcion, publicado, id_usuario_creador) VALUES
  -- Semana en curso
  ('2026-12-14', 'Menú del lunes',     TRUE, 1),
  ('2026-12-15', 'Menú del martes',    TRUE, 1),
  ('2026-12-16', 'Menú del miercoles', TRUE, 1),
  ('2026-12-17', 'Menú del jueves',    TRUE, 1),
  ('2026-12-18', 'Menú del viernes',   TRUE, 1),
  -- Semana de pedido (viernes 25/12 Navidad: sin menú)
  ('2026-12-21', 'Menú del lunes',     TRUE, 1),
  ('2026-12-22', 'Menú del martes',    TRUE, 1),
  ('2026-12-23', 'Menú del miercoles', TRUE, 1),
  ('2026-12-24', 'Menú del jueves',    TRUE, 1),
  ('2026-12-26', 'Menú del sabado',    TRUE, 1)
ON DUPLICATE KEY UPDATE publicado = TRUE, descripcion = VALUES(descripcion);

-- Stock inicial; al final se le resta lo ya confirmado (como hace el sistema).
INSERT INTO menu_plato (id_menu_dia, id_plato, stock_disponible)
SELECT md.id_menu_dia, p.id_plato, x.stock
  FROM (
              SELECT '2026-12-14' AS f, 'Milanesa con papas fritas' AS n, 20 AS stock
    UNION ALL SELECT '2026-12-14', 'Tarta de verdura', 15
    UNION ALL SELECT '2026-12-14', 'Pollo grillado con puré', 12
    UNION ALL SELECT '2026-12-15', 'Pizza muzzarella con aceitunas', 5      -- se agota HOY
    UNION ALL SELECT '2026-12-15', 'Pastel de papa', 15
    UNION ALL SELECT '2026-12-15', 'Spaghetti con salsa pomodoro', 15
    UNION ALL SELECT '2026-12-16', 'Suprema de pollo con ensalada', 15
    UNION ALL SELECT '2026-12-16', 'Arroz con carne y verduras', 15
    UNION ALL SELECT '2026-12-16', 'Tarta de jamón y queso', 12
    UNION ALL SELECT '2026-12-17', 'Pollo al horno con papas', 15
    UNION ALL SELECT '2026-12-17', 'Milanesa con puré', 15
    UNION ALL SELECT '2026-12-17', 'Tarta de verdura', 12
    UNION ALL SELECT '2026-12-18', 'Spaghetti con salsa pomodoro', 15
    UNION ALL SELECT '2026-12-18', 'Hamburguesa de lenteja', 12
    UNION ALL SELECT '2026-12-18', 'Arroz con carne y verduras', 15
    -- Semana de pedido
    UNION ALL SELECT '2026-12-21', 'Pizza muzzarella con aceitunas', 3      -- agotada para la demo
    UNION ALL SELECT '2026-12-21', 'Pollo grillado con puré', 15
    UNION ALL SELECT '2026-12-21', 'Tarta de verdura', 12
    UNION ALL SELECT '2026-12-22', 'Pastel de papa', 20
    UNION ALL SELECT '2026-12-22', 'Suprema de pollo', 20
    UNION ALL SELECT '2026-12-22', 'Spaghetti con salsa pomodoro', 15
    UNION ALL SELECT '2026-12-23', 'Hamburguesa de lenteja', 20
    UNION ALL SELECT '2026-12-23', 'Milanesa con papas fritas', 20
    UNION ALL SELECT '2026-12-23', 'Tarta de jamón y queso', 12
    UNION ALL SELECT '2026-12-24', 'Pollo al horno con papas', 15
    UNION ALL SELECT '2026-12-24', 'Suprema de pollo con ensalada', 15
    UNION ALL SELECT '2026-12-24', 'Arroz con carne y verduras', 12
    UNION ALL SELECT '2026-12-26', 'Milanesa con puré', 15
    UNION ALL SELECT '2026-12-26', 'Spaghetti con salsa pomodoro', 15
  ) x
  JOIN menu_dia md ON md.fecha = x.f
  JOIN plato p     ON p.nombre = x.n;

-- ---------------------------------------------------------------------
-- 4) PEDIDOS — cabeceras
-- ---------------------------------------------------------------------
INSERT INTO pedido (id_usuario, fecha_pedido, estado)
SELECT u.id_usuario, x.fp, x.estado
  FROM (
    -- Semana en curso: todos confirmaron el jueves pasado
              SELECT 'martin.sosa@empresa.com.ar'      AS c, '2026-12-10' AS fp, 'CONFIRMADO' AS estado
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar',  '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'diego.romero@empresa.com.ar',     '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar',     '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'tomas.medina@empresa.com.ar',     '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar',   '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar',  '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar',     '2026-12-10', 'CONFIRMADO'
    UNION ALL SELECT 'facundo.molina@empresa.com.ar',   '2026-12-10', 'CONFIRMADO'
    -- Semana de pedido: 5 confirmados y el borrador de Tomás
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar',  '2026-12-14', 'CONFIRMADO'
    UNION ALL SELECT 'diego.romero@empresa.com.ar',     '2026-12-14', 'CONFIRMADO'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar',     '2026-12-14', 'CONFIRMADO'
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar',  '2026-12-14', 'CONFIRMADO'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar',     '2026-12-14', 'CONFIRMADO'
    UNION ALL SELECT 'tomas.medina@empresa.com.ar',     '2026-12-14', 'BORRADOR'
  ) x
  JOIN usuario u ON u.correo = x.c;

-- ---------------------------------------------------------------------
-- 5) PEDIDOS — una línea por día (siempre un plato del menú de ese día)
-- ---------------------------------------------------------------------
INSERT INTO pedido_dia (id_pedido, id_menu_dia, id_plato, fecha_entrega, comentario)
SELECT pe.id_pedido, md.id_menu_dia, pl.id_plato, md.fecha, x.comentario
  FROM (
    -- ===== Semana en curso (pedido del 10/12) =====
              SELECT 'martin.sosa@empresa.com.ar' AS c, '2026-12-10' AS fp, '2026-12-14' AS f, 'Milanesa con papas fritas' AS n, 'Sin sal en las papas' AS comentario
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-12-10', '2026-12-16', 'Suprema de pollo con ensalada', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-12-10', '2026-12-17', 'Pollo al horno con papas', NULL
    UNION ALL SELECT 'martin.sosa@empresa.com.ar', '2026-12-10', '2026-12-18', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-10', '2026-12-14', 'Tarta de verdura', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-10', '2026-12-15', 'Spaghetti con salsa pomodoro', 'Sin queso rallado'
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-10', '2026-12-16', 'Tarta de jamón y queso', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-10', '2026-12-17', 'Tarta de verdura', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-10', '2026-12-18', 'Hamburguesa de lenteja', 'Soy vegetariana'
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-10', '2026-12-14', 'Pollo grillado con puré', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pastel de papa', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-10', '2026-12-17', 'Milanesa con puré', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-10', '2026-12-18', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pizza muzzarella con aceitunas', 'Sin aceitunas'
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-12-10', '2026-12-16', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'carolina.benitez@empresa.com.ar', '2026-12-10', '2026-12-18', 'Hamburguesa de lenteja', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-10', '2026-12-14', 'Tarta de verdura', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-10', '2026-12-15', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-10', '2026-12-16', 'Suprema de pollo con ensalada', 'Aderezo aparte'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-10', '2026-12-17', 'Pollo al horno con papas', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-10', '2026-12-18', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-12-10', '2026-12-14', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-12-10', '2026-12-17', 'Milanesa con puré', NULL
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pastel de papa', NULL
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar', '2026-12-10', '2026-12-16', 'Suprema de pollo con ensalada', NULL
    UNION ALL SELECT 'valentina.ruiz@empresa.com.ar', '2026-12-10', '2026-12-18', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-10', '2026-12-14', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-10', '2026-12-16', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-10', '2026-12-17', 'Pollo al horno con papas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-10', '2026-12-18', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-12-10', '2026-12-14', 'Pollo grillado con puré', 'Celíaca: sin harinas'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pastel de papa', 'Celíaca: sin harinas'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-12-10', '2026-12-17', 'Tarta de verdura', 'Celíaca: sin masa si es posible'
    UNION ALL SELECT 'facundo.molina@empresa.com.ar', '2026-12-10', '2026-12-15', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'facundo.molina@empresa.com.ar', '2026-12-10', '2026-12-16', 'Tarta de jamón y queso', NULL
    UNION ALL SELECT 'facundo.molina@empresa.com.ar', '2026-12-10', '2026-12-18', 'Spaghetti con salsa pomodoro', NULL
    -- ===== Semana de pedido 21/12 – 26/12 (pedido del 14/12) =====
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-14', '2026-12-21', 'Tarta de verdura', NULL
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-14', '2026-12-22', 'Spaghetti con salsa pomodoro', 'Sin queso rallado'
    UNION ALL SELECT 'lucia.fernandez@empresa.com.ar', '2026-12-14', '2026-12-23', 'Hamburguesa de lenteja', 'Soy vegetariana'
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-14', '2026-12-21', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-14', '2026-12-22', 'Pastel de papa', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-14', '2026-12-23', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'diego.romero@empresa.com.ar', '2026-12-14', '2026-12-24', 'Pollo al horno con papas', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-14', '2026-12-21', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-14', '2026-12-22', 'Suprema de pollo', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-14', '2026-12-23', 'Tarta de jamón y queso', NULL
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-14', '2026-12-24', 'Suprema de pollo con ensalada', 'Aderezo aparte'
    UNION ALL SELECT 'sofia.acosta@empresa.com.ar', '2026-12-14', '2026-12-26', 'Spaghetti con salsa pomodoro', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-14', '2026-12-21', 'Pizza muzzarella con aceitunas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-14', '2026-12-22', 'Pastel de papa', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-14', '2026-12-23', 'Milanesa con papas fritas', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-14', '2026-12-24', 'Arroz con carne y verduras', NULL
    UNION ALL SELECT 'joaquin.herrera@empresa.com.ar', '2026-12-14', '2026-12-26', 'Milanesa con puré', NULL
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-12-14', '2026-12-21', 'Pollo grillado con puré', 'Celíaca: sin harinas'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-12-14', '2026-12-23', 'Hamburguesa de lenteja', 'Celíaca: sin pan'
    UNION ALL SELECT 'camila.ortiz@empresa.com.ar', '2026-12-14', '2026-12-24', 'Pollo al horno con papas', NULL
    -- Borrador de Tomás (todavía no confirmó)
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-12-14', '2026-12-21', 'Pollo grillado con puré', NULL
    UNION ALL SELECT 'tomas.medina@empresa.com.ar', '2026-12-14', '2026-12-22', 'Pastel de papa', NULL
  ) x
  JOIN usuario  u  ON u.correo = x.c
  JOIN pedido   pe ON pe.id_usuario = u.id_usuario AND pe.fecha_pedido = x.fp
  JOIN menu_dia md ON md.fecha = x.f
  JOIN plato    pl ON pl.nombre = x.n;

-- ---------------------------------------------------------------------
-- 6) STOCK: se descuenta lo confirmado (como al confirmar en el sistema)
-- ---------------------------------------------------------------------
UPDATE menu_plato mp
  JOIN menu_dia md ON md.id_menu_dia = mp.id_menu_dia
   SET mp.stock_disponible = mp.stock_disponible - (
         SELECT COUNT(*) FROM pedido_dia pd
           JOIN pedido pe ON pe.id_pedido = pd.id_pedido
          WHERE pd.id_menu_dia = mp.id_menu_dia
            AND pd.id_plato = mp.id_plato
            AND pe.estado = 'CONFIRMADO')
 WHERE md.fecha BETWEEN '2026-12-14' AND '2026-12-26';

-- ---------------------------------------------------------------------
-- 7) ASISTENCIA: lunes a sábado de cada semana en la que el empleado pidió
-- ---------------------------------------------------------------------
INSERT IGNORE INTO asistencia (id_usuario, fecha, asiste)
SELECT u.id_usuario, d.f,
       EXISTS (SELECT 1 FROM pedido_dia pd JOIN pedido pe ON pe.id_pedido = pd.id_pedido
                WHERE pe.id_usuario = u.id_usuario AND pd.fecha_entrega = d.f
                  AND pe.estado <> 'CANCELADO')
  FROM usuario u
  JOIN (          SELECT DATE('2026-12-14') AS f, DATE('2026-12-14') AS lunes
        UNION ALL SELECT '2026-12-15', '2026-12-14' UNION ALL SELECT '2026-12-16', '2026-12-14'
        UNION ALL SELECT '2026-12-17', '2026-12-14' UNION ALL SELECT '2026-12-18', '2026-12-14'
        UNION ALL SELECT '2026-12-19', '2026-12-14'
        UNION ALL SELECT '2026-12-21', '2026-12-21' UNION ALL SELECT '2026-12-22', '2026-12-21'
        UNION ALL SELECT '2026-12-23', '2026-12-21' UNION ALL SELECT '2026-12-24', '2026-12-21'
        UNION ALL SELECT '2026-12-25', '2026-12-21' UNION ALL SELECT '2026-12-26', '2026-12-21') d
 WHERE u.rol = 'EMPLEADO'
   AND EXISTS (SELECT 1 FROM pedido_dia pd JOIN pedido pe ON pe.id_pedido = pd.id_pedido
                 WHERE pe.id_usuario = u.id_usuario AND pe.estado <> 'CANCELADO'
                   AND pd.fecha_entrega BETWEEN d.lunes AND DATE_ADD(d.lunes, INTERVAL 5 DAY));

-- ---------------------------------------------------------------------
-- 8) CAMPANA DEL ADMIN: un aviso por pedido confirmado de la semana del 21/12
--    (mismo texto que arma PedidoService), sin leer.
-- ---------------------------------------------------------------------
INSERT INTO notificacion (id_usuario, fecha_envio, asunto, mensaje, leida)
SELECT 1,
       TIMESTAMP('2026-12-14', ADDTIME('09:00:00', SEC_TO_TIME(MOD(pe.id_pedido, 40) * 300))),
       'Nuevo pedido confirmado',
       CONCAT(u.nombre, ' ', u.apellido, ' confirmó su pedido de la semana del 21/12: ',
              GROUP_CONCAT(CONCAT(ELT(WEEKDAY(pd.fecha_entrega) + 1, 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'),
                                  ' ', DATE_FORMAT(pd.fecha_entrega, '%d/%m'), ' ', pl.nombre)
                           ORDER BY pd.fecha_entrega SEPARATOR '; '),
              '.'),
       FALSE
  FROM pedido pe
  JOIN usuario u     ON u.id_usuario = pe.id_usuario
  JOIN pedido_dia pd ON pd.id_pedido = pe.id_pedido
  JOIN plato pl      ON pl.id_plato = pd.id_plato
 WHERE pe.estado = 'CONFIRMADO' AND pe.fecha_pedido = '2026-12-14'
   AND u.correo <> 'martin.sosa@empresa.com.ar'
   AND pd.fecha_entrega BETWEEN '2026-12-21' AND '2026-12-26'
 GROUP BY pe.id_pedido, u.nombre, u.apellido;

COMMIT;

-- =====================================================================
-- Verificación rápida (lo esperado al lado)
-- =====================================================================
SELECT COUNT(*) AS viandas_hoy_15_12 FROM pedido_dia pd JOIN pedido pe ON pe.id_pedido = pd.id_pedido
 WHERE pd.fecha_entrega = '2026-12-15' AND pe.estado = 'CONFIRMADO';                         -- 10
SELECT COUNT(*) AS confirmados_semana_21_12 FROM pedido
 WHERE fecha_pedido = '2026-12-14' AND estado = 'CONFIRMADO';                                -- 5 (+ los que se hagan en vivo)
SELECT md.fecha, p.nombre, mp.stock_disponible FROM menu_plato mp
  JOIN menu_dia md ON md.id_menu_dia = mp.id_menu_dia JOIN plato p ON p.id_plato = mp.id_plato
 WHERE md.fecha BETWEEN '2026-12-21' AND '2026-12-26' ORDER BY md.fecha, p.nombre;           -- pizza 21/12 en 0
