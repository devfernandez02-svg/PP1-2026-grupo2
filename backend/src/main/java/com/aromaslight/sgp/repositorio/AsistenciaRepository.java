package com.aromaslight.sgp.repositorio;

import com.aromaslight.sgp.entidad.Asistencia;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AsistenciaRepository extends JpaRepository<Asistencia, Long> {

    List<Asistencia> findByUsuarioIdAndFechaBetween(Long usuarioId, LocalDate desde, LocalDate hasta);

    // La última asistencia cargada: sirve para proponer la misma configuración la semana siguiente.
    Optional<Asistencia> findFirstByUsuarioIdOrderByFechaDesc(Long usuarioId);
}
