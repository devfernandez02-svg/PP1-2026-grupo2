-- =====================================================================
-- Migración NO destructiva para bases pp1_pedidos creadas antes del
-- 12/11/2026 (commits c1a7ffa "notificaciones dentro del sistema" y
-- e3e1796 "ventana de pedidos semanal").
--
-- Agrega lo que falta sin borrar datos. Si la base se creó con el
-- sgp_aromasligth.sql actual, NO hace falta correr esto.
--
-- Cómo correrlo: phpMyAdmin (XAMPP) > base pp1_pedidos > pestaña SQL >
-- pegar este archivo > Continuar.
-- =====================================================================
USE pp1_pedidos;

-- Notificaciones dentro del sistema: marca de leída
ALTER TABLE notificacion
  ADD COLUMN IF NOT EXISTS leida BOOLEAN NOT NULL DEFAULT FALSE;

-- Ventana de pedidos semanal (Pantalla 14). Sin filas no hay restricción.
CREATE TABLE IF NOT EXISTS ventana_pedido (
  id_ventana_pedido        BIGINT      NOT NULL AUTO_INCREMENT,
  dia_apertura             VARCHAR(10) NOT NULL,
  hora_apertura            TIME        NOT NULL,
  dia_cierre               VARCHAR(10) NOT NULL,
  hora_cierre              TIME        NOT NULL,
  apertura_notificada      DATETIME,
  recordatorio_notificado  DATETIME,
  PRIMARY KEY (id_ventana_pedido),
  CONSTRAINT ck_ventana_dia_apertura CHECK (dia_apertura IN
    ('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo')),
  CONSTRAINT ck_ventana_dia_cierre CHECK (dia_cierre IN
    ('lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'))
) ENGINE = InnoDB;
