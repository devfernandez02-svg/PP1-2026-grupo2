package com.aromaslight.sgp.repositorio;

import com.aromaslight.sgp.entidad.Notificacion;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificacionRepository extends JpaRepository<Notificacion, Long> {
}
