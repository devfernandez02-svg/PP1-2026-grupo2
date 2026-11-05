package com.aromaslight.sgp.repositorio;

import com.aromaslight.sgp.entidad.DiaNoLaborable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DiaNoLaborableRepository extends JpaRepository<DiaNoLaborable, Long> {

    List<DiaNoLaborable> findAllByOrderByFechaAsc();

    Optional<DiaNoLaborable> findByFecha(LocalDate fecha);

    List<DiaNoLaborable> findByFechaBetween(LocalDate desde, LocalDate hasta);
}
