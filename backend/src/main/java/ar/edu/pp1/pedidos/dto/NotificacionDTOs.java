package ar.edu.pp1.pedidos.dto;

import ar.edu.pp1.pedidos.entidad.Notificacion;

import java.time.LocalDateTime;
import java.util.List;

public final class NotificacionDTOs {

    private NotificacionDTOs() { }

    public record NotificacionDTO(Long id, String asunto, String mensaje, LocalDateTime fechaEnvio, boolean leida) {

        public static NotificacionDTO desde(Notificacion n) {
            return new NotificacionDTO(n.getId(), n.getAsunto(), n.getMensaje(), n.getFechaEnvio(), n.isLeida());
        }
    }

    /** Lo que muestra la campana: el contador de no leídas y las últimas notificaciones. */
    public record BandejaDTO(long noLeidas, List<NotificacionDTO> notificaciones) { }
}
