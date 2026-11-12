package ar.edu.pp1.pedidos.repositorio;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import ar.edu.pp1.pedidos.entidad.Plato;

public interface PlatoRepository extends JpaRepository<Plato, Long> {

    // Para reutilizar el plato del catálogo en vez de duplicarlo cada semana (MenuService).
    Optional<Plato> findFirstByNombreIgnoreCase(String nombre);
}
