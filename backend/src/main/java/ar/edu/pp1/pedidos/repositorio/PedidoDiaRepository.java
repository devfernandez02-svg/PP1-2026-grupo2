package ar.edu.pp1.pedidos.repositorio;

import ar.edu.pp1.pedidos.entidad.EstadoPedido;
import ar.edu.pp1.pedidos.entidad.MenuDia;
import ar.edu.pp1.pedidos.entidad.PedidoDia;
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

    // Al declarar un feriado: todas las líneas de ese día (de pedidos no cancelados), con pedido y empleado.
    @Query("""
            select pd from PedidoDia pd
            join fetch pd.pedido pe
            join fetch pe.usuario u
            where pd.fechaEntrega = :fecha and pe.estado <> :cancelado
            """)
    List<PedidoDia> buscarVigentesPorFecha(@Param("fecha") LocalDate fecha, @Param("cancelado") EstadoPedido cancelado);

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

    // Recordatorio de cierre: quiénes ya tienen un pedido en ese estado para la semana.
    @Query("""
            select distinct pd.pedido.usuario.id from PedidoDia pd
            where pd.pedido.estado = :estado
              and pd.fechaEntrega between :desde and :hasta
            """)
    List<Long> usuariosConPedidoEnSemana(@Param("desde") LocalDate desde,
                                         @Param("hasta") LocalDate hasta,
                                         @Param("estado") EstadoPedido estado);
}
