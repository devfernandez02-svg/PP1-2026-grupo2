package ar.edu.pp1.pedidos.controlador;

import ar.edu.pp1.pedidos.dto.PlatoDTO;
import ar.edu.pp1.pedidos.excepcion.ApiException;
import ar.edu.pp1.pedidos.seguridad.AuthInterceptor;
import ar.edu.pp1.pedidos.seguridad.SesionUsuario;
import ar.edu.pp1.pedidos.seguridad.SoloAdmin;
import ar.edu.pp1.pedidos.servicio.MenuService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/** "semana" es opcional en todos: sin ella se usa la semana de pedido (el próximo lunes). */
@RestController
@RequestMapping("/api/menu")
public class MenuController {

    private final MenuService menu;

    public MenuController(MenuService menu) {
        this.menu = menu;
    }

    // Con publicado=true lo ve cualquier empleado; sin él incluye borradores y es solo para el admin.
    @GetMapping
    public List<PlatoDTO> listar(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                                 @RequestParam(required = false) Boolean publicado,
                                 @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate semana) {
        boolean soloPublicados = Boolean.TRUE.equals(publicado);
        if (!soloPublicados && !sesion.esAdmin()) {
            throw ApiException.prohibido("Solo el administrador puede ver los menús sin publicar.");
        }
        return menu.listar(semana, soloPublicados);
    }

    @SoloAdmin
    @PutMapping("/publicar")
    public List<PlatoDTO> publicar(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                                   @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate semana,
                                   @RequestBody List<PlatoDTO> platos) {
        return menu.publicar(sesion, semana, platos);
    }

    @SoloAdmin
    @GetMapping("/platos-con-pedidos")
    public List<String> platosConPedidos(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate semana) {
        return menu.idsConPedidos(semana);
    }
}
