package com.aromaslight.sgp.repositorio;

import com.aromaslight.sgp.entidad.EstadoPedido;
import com.aromaslight.sgp.entidad.Pedido;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    // Filtrar por dueño en la consulta: un empleado nunca puede leer el pedido de otro.
    Optional<Pedido> findByIdAndUsuarioId(Long id, Long usuarioId);

    List<Pedido> findByUsuarioIdAndEstadoNot(Long usuarioId, EstadoPedido estado);
}
