package ar.edu.pp1.pedidos.repositorio;

import org.springframework.data.jpa.repository.JpaRepository;

import ar.edu.pp1.pedidos.entidad.Plato;

public interface PlatoRepository extends JpaRepository<Plato, Long> {
}
