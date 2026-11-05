package com.aromaslight.sgp.repositorio;

import com.aromaslight.sgp.entidad.Plato;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PlatoRepository extends JpaRepository<Plato, Long> {

    // Para reutilizar el plato del catálogo en vez de duplicarlo cada semana.
    Optional<Plato> findFirstByNombreIgnoreCase(String nombre);
}
