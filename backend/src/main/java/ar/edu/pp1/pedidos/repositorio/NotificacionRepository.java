package ar.edu.pp1.pedidos.repositorio;

import ar.edu.pp1.pedidos.entidad.Notificacion;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NotificacionRepository extends JpaRepository<Notificacion, Long> {

    // Las más nuevas primero; el Pageable limita cuántas se traen.
    List<Notificacion> findByUsuarioIdOrderByFechaEnvioDescIdDesc(Long usuarioId, Pageable limite);

    long countByUsuarioIdAndLeidaFalse(Long usuarioId);

    // Por dueño: la notificación de otro usuario responde 404, sin revelar que existe.
    Optional<Notificacion> findByIdAndUsuarioId(Long id, Long usuarioId);

    @Modifying
    @Query("update Notificacion n set n.leida = true where n.usuario.id = :usuarioId and n.leida = false")
    int marcarTodasLeidas(@Param("usuarioId") Long usuarioId);
}
