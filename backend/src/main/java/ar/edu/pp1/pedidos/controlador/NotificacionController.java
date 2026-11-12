package ar.edu.pp1.pedidos.controlador;

import ar.edu.pp1.pedidos.dto.NotificacionDTOs.BandejaDTO;
import ar.edu.pp1.pedidos.seguridad.AuthInterceptor;
import ar.edu.pp1.pedidos.seguridad.SesionUsuario;
import ar.edu.pp1.pedidos.servicio.NotificacionService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** Cada usuario ve y marca solo sus propias notificaciones. */
@RestController
@RequestMapping("/api/notificaciones")
public class NotificacionController {

    private final NotificacionService notificaciones;

    public NotificacionController(NotificacionService notificaciones) {
        this.notificaciones = notificaciones;
    }

    @GetMapping
    public BandejaDTO bandeja(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion) {
        return notificaciones.bandeja(sesion.id());
    }

    @PatchMapping("/{id}/leida")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void marcarLeida(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion, @PathVariable Long id) {
        notificaciones.marcarLeida(sesion.id(), id);
    }

    @PatchMapping("/leidas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void marcarTodasLeidas(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion) {
        notificaciones.marcarTodasLeidas(sesion.id());
    }
}
