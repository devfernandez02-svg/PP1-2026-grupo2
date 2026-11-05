package com.aromaslight.sgp.repositorio;

import com.aromaslight.sgp.entidad.EstadoPedido;
import com.aromaslight.sgp.entidad.MenuDia;
import com.aromaslight.sgp.entidad.MenuPlato;
import com.aromaslight.sgp.entidad.Plato;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface MenuPlatoRepository extends JpaRepository<MenuPlato, Long> {

    // JOIN FETCH: trae menú y plato en una sola consulta (evita el problema N+1).
    @Query("""
            select mp from MenuPlato mp
            join fetch mp.menuDia md
            join fetch mp.plato p
            where md.fecha between :desde and :hasta
              and (:soloPublicados = false or md.publicado = true)
            order by md.fecha, mp.id
            """)
    List<MenuPlato> buscarSemana(@Param("desde") LocalDate desde,
                                 @Param("hasta") LocalDate hasta,
                                 @Param("soloPublicados") boolean soloPublicados);

    Optional<MenuPlato> findFirstByMenuDiaAndPlato(MenuDia menuDia, Plato plato);

    List<MenuPlato> findByMenuDia(MenuDia menuDia);

    // Ids de las opciones que ya tienen pedidos confirmados (el admin recibe un aviso antes de borrarlas).
    @Query("""
            select distinct mp.id from MenuPlato mp, PedidoDia pd
            where pd.menuDia = mp.menuDia and pd.plato = mp.plato
              and pd.pedido.estado = :estado
              and mp.menuDia.fecha between :desde and :hasta
            """)
    List<Long> idsConPedidos(@Param("desde") LocalDate desde,
                             @Param("hasta") LocalDate hasta,
                             @Param("estado") EstadoPedido estado);

    // UPDATE condicional y atómico: dos empleados que confirman a la vez
    // no pueden llevarse la última porción (devuelve 0 si ya no había stock).
    @Modifying(flushAutomatically = true)
    @Query("update MenuPlato mp set mp.stockDisponible = mp.stockDisponible - 1 where mp.id = :id and mp.stockDisponible > 0")
    int descontarStock(@Param("id") Long id);

    @Modifying(flushAutomatically = true)
    @Query("update MenuPlato mp set mp.stockDisponible = mp.stockDisponible + 1 where mp.id = :id")
    int devolverStock(@Param("id") Long id);
}
