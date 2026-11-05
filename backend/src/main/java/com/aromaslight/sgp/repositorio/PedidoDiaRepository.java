package com.aromaslight.sgp.repositorio;

import com.aromaslight.sgp.entidad.EstadoPedido;
import com.aromaslight.sgp.entidad.MenuDia;
import com.aromaslight.sgp.entidad.PedidoDia;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface PedidoDiaRepository extends JpaRepository<PedidoDia, Long> {

    // Consolidado: líneas confirmadas de una fecha, con empleado y plato ya cargados.
    @Query("""
            select pd from PedidoDia pd
            join fetch pd.pedido pe
            join fetch pe.usuario u
            join fetch pd.plato p
            where pd.fechaEntrega = :fecha and pe.estado = :estado
            order by u.apellido, u.nombre
            """)
    List<PedidoDia> buscarPorFecha(@Param("fecha") LocalDate fecha, @Param("estado") EstadoPedido estado);

    boolean existsByMenuDia(MenuDia menuDia);

    long countByFechaEntregaAndPedidoEstado(LocalDate fecha, EstadoPedido estado);

    // ¿El empleado ya tiene otro pedido vigente esa semana? (evita contar dos veces en el consolidado)
    @Query("""
            select case when count(pd) > 0 then true else false end from PedidoDia pd
            where pd.pedido.usuario.id = :usuarioId
              and pd.pedido.estado <> :cancelado
              and pd.pedido.id <> :excluirPedidoId
              and pd.fechaEntrega between :desde and :hasta
            """)
    boolean existeOtroPedidoEnSemana(@Param("usuarioId") Long usuarioId,
                                     @Param("desde") LocalDate desde,
                                     @Param("hasta") LocalDate hasta,
                                     @Param("excluirPedidoId") Long excluirPedidoId,
                                     @Param("cancelado") EstadoPedido cancelado);
}
