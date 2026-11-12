package ar.edu.pp1.pedidos.repositorio;

import ar.edu.pp1.pedidos.entidad.Notificacion;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificacionRepository extends JpaRepository<Notificacion, Long> {
}
