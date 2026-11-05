package com.aromaslight.sgp.controlador;

import com.aromaslight.sgp.dto.PedidoDTOs.ConfirmarRequest;
import com.aromaslight.sgp.dto.PedidoDTOs.PedidoDTO;
import com.aromaslight.sgp.dto.PedidoDTOs.PedidoRequest;
import com.aromaslight.sgp.seguridad.AuthInterceptor;
import com.aromaslight.sgp.seguridad.SesionUsuario;
import com.aromaslight.sgp.servicio.PedidoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Todos los métodos trabajan sobre los pedidos del usuario logueado (el id sale del token). */
@RestController
@RequestMapping("/api/pedidos")
public class PedidoController {

    private final PedidoService pedidos;

    public PedidoController(PedidoService pedidos) {
        this.pedidos = pedidos;
    }

    @GetMapping("/mios")
    public List<PedidoDTO> mios(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion) {
        return pedidos.listarMios(sesion.id());
    }

    @GetMapping("/{id}")
    public PedidoDTO obtener(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion, @PathVariable Long id) {
        return pedidos.obtener(sesion.id(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PedidoDTO crear(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                           @Valid @RequestBody PedidoRequest req) {
        return pedidos.crear(sesion.id(), req);
    }

    @PutMapping("/{id}")
    public PedidoDTO modificar(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                               @PathVariable Long id, @Valid @RequestBody PedidoRequest req) {
        return pedidos.modificar(sesion.id(), id, req);
    }

    // Confirmar es una acción, no un dato: por eso es un POST a un sub-recurso.
    @PostMapping("/{id}/confirmar")
    public PedidoDTO confirmar(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion,
                               @PathVariable Long id, @RequestBody(required = false) ConfirmarRequest req) {
        return pedidos.confirmar(sesion.id(), id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@RequestAttribute(AuthInterceptor.SESION) SesionUsuario sesion, @PathVariable Long id) {
        pedidos.cancelar(sesion.id(), id);
    }
}
