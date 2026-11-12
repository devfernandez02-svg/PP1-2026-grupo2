package ar.edu.pp1.pedidos.servicio;

import ar.edu.pp1.pedidos.dto.NotificacionDTOs.BandejaDTO;
import ar.edu.pp1.pedidos.dto.NotificacionDTOs.NotificacionDTO;
import ar.edu.pp1.pedidos.entidad.Notificacion;
import ar.edu.pp1.pedidos.entidad.Rol;
import ar.edu.pp1.pedidos.entidad.Usuario;
import ar.edu.pp1.pedidos.excepcion.ApiException;
import ar.edu.pp1.pedidos.repositorio.NotificacionRepository;
import ar.edu.pp1.pedidos.repositorio.UsuarioRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;

/**
 * Notificaciones dentro del sistema: no se envían mails, se guarda una fila en
 * la tabla notificacion por destinatario y cada usuario las ve en la campana.
 */
@Service
public class NotificacionService {

    /** Cuántas notificaciones trae la campana (las más nuevas). */
    private static final int MAXIMO_BANDEJA = 30;

    private final NotificacionRepository notificaciones;
    private final UsuarioRepository usuarios;

    public NotificacionService(NotificacionRepository notificaciones, UsuarioRepository usuarios) {
        this.notificaciones = notificaciones;
        this.usuarios = usuarios;
    }

    @Transactional(readOnly = true)
    public BandejaDTO bandeja(Long usuarioId) {
        var ultimas = notificaciones
                .findByUsuarioIdOrderByFechaEnvioDescIdDesc(usuarioId, PageRequest.of(0, MAXIMO_BANDEJA))
                .stream().map(NotificacionDTO::desde).toList();
        return new BandejaDTO(notificaciones.countByUsuarioIdAndLeidaFalse(usuarioId), ultimas);
    }

    @Transactional
    public void marcarLeida(Long usuarioId, Long id) {
        notificaciones.findByIdAndUsuarioId(id, usuarioId)
                .orElseThrow(() -> ApiException.noEncontrado("No se encontró la notificación."))
                .setLeida(true);
    }

    @Transactional
    public void marcarTodasLeidas(Long usuarioId) {
        notificaciones.marcarTodasLeidas(usuarioId);
    }

    /** Una notificación para cada usuario activo de ese rol. Devuelve a cuántos se envió. */
    @Transactional
    public int enviarARol(Rol rol, String asunto, String mensaje) {
        return enviarA(usuarios.findByRolAndActivoTrue(rol), asunto, mensaje);
    }

    @Transactional
    public int enviarA(Collection<Usuario> destinatarios, String asunto, String mensaje) {
        LocalDateTime ahora = LocalDateTime.now();
        destinatarios.forEach(u -> notificaciones.save(new Notificacion(u, ahora, asunto, mensaje)));
        return destinatarios.size();
    }
}
