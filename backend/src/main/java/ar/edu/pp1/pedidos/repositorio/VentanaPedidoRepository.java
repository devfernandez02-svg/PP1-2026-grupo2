package ar.edu.pp1.pedidos.repositorio;

import ar.edu.pp1.pedidos.entidad.VentanaPedido;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface VentanaPedidoRepository extends JpaRepository<VentanaPedido, Long> {

    // La tabla tiene una sola fila (o ninguna, si el admin todavía no configuró la ventana).
    Optional<VentanaPedido> findFirstByOrderByIdAsc();
}
