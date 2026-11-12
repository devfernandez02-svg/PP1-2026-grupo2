package ar.edu.pp1.pedidos.repositorio;

import ar.edu.pp1.pedidos.entidad.MenuDia;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MenuDiaRepository extends JpaRepository<MenuDia, Long> {

    Optional<MenuDia> findByFecha(LocalDate fecha);

    List<MenuDia> findByFechaBetween(LocalDate desde, LocalDate hasta);
}
