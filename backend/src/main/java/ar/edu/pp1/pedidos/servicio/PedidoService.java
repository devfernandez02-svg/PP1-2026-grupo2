package ar.edu.pp1.pedidos.servicio;

import ar.edu.pp1.pedidos.dto.PedidoDTOs.ConfirmarRequest;
import ar.edu.pp1.pedidos.dto.PedidoDTOs.ItemDTO;
import ar.edu.pp1.pedidos.dto.PedidoDTOs.ItemRequest;
import ar.edu.pp1.pedidos.dto.PedidoDTOs.PedidoDTO;
import ar.edu.pp1.pedidos.dto.PedidoDTOs.PedidoRequest;
import ar.edu.pp1.pedidos.entidad.*;
import ar.edu.pp1.pedidos.excepcion.ApiException;
import ar.edu.pp1.pedidos.repositorio.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Ciclo del pedido: BORRADOR → CONFIRMADO → (CANCELADO).
 * El stock se descuenta recién al confirmar; si un pedido confirmado se modifica
 * o se cancela, sus porciones vuelven al stock.
 * Todos los métodos que escriben son @Transactional: si una validación falla a mitad
 * de camino, se revierte todo (incluido el stock ya descontado).
 */
@Service
public class PedidoService {

    private static final DateTimeFormatter DD_MM = DateTimeFormatter.ofPattern("dd/MM");
    private static final int MAX_COMENTARIO = 200;
    private static final long SIN_PEDIDO = -1L;

    private final PedidoRepository pedidos;
    private final PedidoDiaRepository pedidoDias;
    private final MenuPlatoRepository menuPlatos;
    private final DiaNoLaborableRepository feriados;
    private final UsuarioRepository usuarios;
    private final NotificacionService notificaciones;
    private final VentanaService ventana;

    public PedidoService(PedidoRepository pedidos, PedidoDiaRepository pedidoDias, MenuPlatoRepository menuPlatos,
                         DiaNoLaborableRepository feriados, UsuarioRepository usuarios,
                         NotificacionService notificaciones, VentanaService ventana) {
        this.pedidos = pedidos;
        this.pedidoDias = pedidoDias;
        this.menuPlatos = menuPlatos;
        this.feriados = feriados;
        this.usuarios = usuarios;
        this.notificaciones = notificaciones;
        this.ventana = ventana;
    }

    @Transactional(readOnly = true)
    public List<PedidoDTO> listarMios(Long usuarioId) {
        return pedidos.findByUsuarioIdAndEstadoNot(usuarioId, EstadoPedido.CANCELADO).stream()
                .map(this::aDTO)
                .sorted(Comparator.comparing(PedidoDTO::semana, Comparator.nullsLast(Comparator.<LocalDate>reverseOrder())))
                .toList();
    }

    @Transactional(readOnly = true)
    public PedidoDTO obtener(Long usuarioId, Long id) {
        return aDTO(buscarPropio(usuarioId, id));
    }

    @Transactional
    public PedidoDTO crear(Long usuarioId, PedidoRequest req) {
        ventana.validarAbierta();
        List<MenuPlato> elegidos = resolverItems(req.items(), Map.of());
        validarSemanaLibre(usuarioId, elegidos, SIN_PEDIDO);

        Pedido pedido = new Pedido(usuarios.getReferenceById(usuarioId), LocalDate.now());
        elegidos.forEach(mp -> pedido.agregarLinea(new PedidoDia(mp.getMenuDia(), mp.getPlato(), null)));
        return aDTO(pedidos.save(pedido));
    }

    /** Reemplaza los platos del pedido. Conserva los comentarios de los días que siguen y vuelve a BORRADOR. */
    @Transactional
    public PedidoDTO modificar(Long usuarioId, Long id, PedidoRequest req) {
        ventana.validarAbierta();
        Pedido pedido = buscarPropio(usuarioId, id);
        validarEditable(pedido);

        Map<Long, Integer> devueltos = new HashMap<>();
        if (pedido.getEstado() == EstadoPedido.CONFIRMADO) {
            devueltos = devolverStock(pedido);
        }

        Map<String, String> comentariosPrevios = new HashMap<>();
        pedido.getLineas().forEach(l -> {
            if (l.getComentario() != null) comentariosPrevios.put(Semana.nombreDia(l.getFechaEntrega()), l.getComentario());
        });

        List<MenuPlato> elegidos = resolverItems(req.items(), devueltos);
        validarSemanaLibre(usuarioId, elegidos, pedido.getId());

        pedido.getLineas().clear();
        // Se fuerza el DELETE de las líneas viejas ANTES de insertar las nuevas:
        // Hibernate ejecuta los INSERT primero y chocarían con el UNIQUE (id_pedido, id_menu_dia).
        pedidos.flush();

        elegidos.forEach(mp -> pedido.agregarLinea(new PedidoDia(mp.getMenuDia(), mp.getPlato(),
                comentariosPrevios.get(Semana.nombreDia(mp.getMenuDia().getFecha())))));
        pedido.setEstado(EstadoPedido.BORRADOR);
        return aDTO(pedido);
    }

    /**
     * Confirma (descuenta stock) y guarda los comentarios. Si ya estaba confirmado, solo actualiza comentarios.
     * Cuando el pedido pasa a CONFIRMADO, cada administrador activo recibe una notificación.
     */
    @Transactional
    public PedidoDTO confirmar(Long usuarioId, Long id, ConfirmarRequest req) {
        ventana.validarAbierta();
        Pedido pedido = buscarPropio(usuarioId, id);
        validarEditable(pedido);
        Map<String, String> comentarios = req == null || req.comentarios() == null ? Map.of() : req.comentarios();
        boolean recienConfirmado = pedido.getEstado() != EstadoPedido.CONFIRMADO;

        if (recienConfirmado) {
            for (PedidoDia linea : pedido.getLineas()) {
                String plato = linea.getPlato().getNombre();
                String fecha = linea.getFechaEntrega().format(DD_MM);
                if (feriados.findByFecha(linea.getFechaEntrega()).isPresent()) {
                    throw ApiException.conflicto("El " + fecha + " pasó a ser feriado. Modificá tu pedido antes de confirmar.");
                }
                MenuPlato opcion = opcionDe(linea).orElseThrow(() -> ApiException.conflicto(
                        "\"" + plato + "\" ya no está en el menú del " + fecha + ". Modificá ese día antes de confirmar."));
                if (menuPlatos.descontarStock(opcion.getId()) == 0) {
                    throw ApiException.conflicto("\"" + plato + "\" se agotó. Modificá ese día antes de confirmar.");
                }
            }
        }

        for (PedidoDia linea : pedido.getLineas()) {
            String texto = comentarios.getOrDefault(Semana.nombreDia(linea.getFechaEntrega()), "");
            texto = texto == null ? "" : texto.trim();
            if (texto.length() > MAX_COMENTARIO) {
                throw ApiException.invalido("Cada comentario puede tener hasta " + MAX_COMENTARIO + " caracteres.");
            }
            linea.setComentario(texto.isEmpty() ? null : texto);
        }
        pedido.setEstado(EstadoPedido.CONFIRMADO);
        if (recienConfirmado) avisarAdministradores(pedido);
        return aDTO(pedido);
    }

    // "Martín Sosa confirmó su pedido de la semana del 16/11: lunes 16/11 Milanesa con puré; martes 17/11 ..."
    private void avisarAdministradores(Pedido pedido) {
        List<PedidoDia> lineas = pedido.getLineas().stream()
                .sorted(Comparator.comparing(PedidoDia::getFechaEntrega)).toList();
        if (lineas.isEmpty()) return;
        String empleado = pedido.getUsuario().getNombreCompleto();
        String detalle = String.join("; ", lineas.stream()
                .map(l -> Semana.nombreDia(l.getFechaEntrega()) + " " + l.getFechaEntrega().format(DD_MM)
                        + " " + l.getPlato().getNombre())
                .toList());
        String semana = Semana.lunesDe(lineas.get(0).getFechaEntrega()).format(DD_MM);
        notificaciones.enviarARol(Rol.ADMINISTRADOR, "Nuevo pedido confirmado",
                empleado + " confirmó su pedido de la semana del " + semana + ": " + detalle + ".");
    }

    /** Baja lógica (CANCELADO): se conserva el historial y el estado ya existe en la base. */
    @Transactional
    public void cancelar(Long usuarioId, Long id) {
        ventana.validarAbierta();
        Pedido pedido = buscarPropio(usuarioId, id);
        validarEditable(pedido);
        if (pedido.getEstado() == EstadoPedido.CONFIRMADO) devolverStock(pedido);
        pedido.setEstado(EstadoPedido.CANCELADO);
    }

    /* ── Reglas ── */

    private List<MenuPlato> resolverItems(List<ItemRequest> items, Map<Long, Integer> devueltos) {
        LocalDate hoy = LocalDate.now();
        Set<LocalDate> fechas = new HashSet<>();
        List<MenuPlato> elegidos = new ArrayList<>();

        for (ItemRequest item : items) {
            MenuPlato opcion = idNumerico(item.platoId()).flatMap(menuPlatos::findById)
                    .orElseThrow(() -> ApiException.conflicto("Uno de los platos elegidos ya no está disponible."));
            MenuDia menu = opcion.getMenuDia();
            LocalDate fecha = menu.getFecha();
            String plato = opcion.getPlato().getNombre();

            if (!menu.isPublicado()) throw ApiException.conflicto("El menú del " + fecha.format(DD_MM) + " no está publicado.");
            if (!fecha.isAfter(hoy)) throw ApiException.conflicto("Ya no se reciben pedidos para el " + fecha.format(DD_MM) + ".");
            if (feriados.findByFecha(fecha).isPresent()) throw ApiException.conflicto("El " + fecha.format(DD_MM) + " es feriado: no se reciben pedidos.");
            if (!Semana.nombreDia(fecha).equals(item.dia())) throw ApiException.invalido("\"" + plato + "\" no corresponde al " + item.dia() + ".");
            if (!fechas.add(fecha)) throw ApiException.invalido("Solo se puede elegir un plato por día.");

            // Aviso temprano para la UX; la garantía real es el UPDATE atómico al confirmar.
            int disponible = opcion.getStockDisponible() + devueltos.getOrDefault(opcion.getId(), 0);
            if (disponible <= 0) throw ApiException.conflicto("\"" + plato + "\" está agotado. Elegí otra opción.");

            elegidos.add(opcion);
        }

        LocalDate primera = Collections.min(fechas);
        if (!Semana.lunesDe(primera).equals(Semana.lunesDe(Collections.max(fechas)))) {
            throw ApiException.invalido("Todos los días del pedido tienen que ser de la misma semana.");
        }
        return elegidos;
    }

    // Un pedido vigente por empleado y por semana: si no, el consolidado contaría dos viandas.
    private void validarSemanaLibre(Long usuarioId, List<MenuPlato> elegidos, Long pedidoActual) {
        LocalDate lunes = Semana.lunesDe(elegidos.get(0).getMenuDia().getFecha());
        if (pedidoDias.existeOtroPedidoEnSemana(usuarioId, lunes, Semana.sabadoDe(lunes), pedidoActual, EstadoPedido.CANCELADO)) {
            throw ApiException.conflicto("Ya tenés un pedido para esa semana. Modificalo desde \"Mis pedidos\".");
        }
    }

    // Igual que el front (mis-pedidos.js): si su última entrega ya pasó, está finalizado y es de solo lectura.
    private void validarEditable(Pedido pedido) {
        boolean finalizado = pedido.getLineas().stream()
                .allMatch(l -> l.getFechaEntrega().isBefore(LocalDate.now()));
        if (finalizado) throw ApiException.conflicto("Ese pedido ya fue entregado: no se puede modificar.");
    }

    private Map<Long, Integer> devolverStock(Pedido pedido) {
        Map<Long, Integer> devueltos = new HashMap<>();
        for (PedidoDia linea : pedido.getLineas()) {
            opcionDe(linea).ifPresent(opcion -> {
                menuPlatos.devolverStock(opcion.getId());
                devueltos.merge(opcion.getId(), 1, Integer::sum);
            });
        }
        return devueltos;
    }

    // Busca por dueño: si el pedido es de otro empleado responde 404, sin revelar que existe.
    private Pedido buscarPropio(Long usuarioId, Long id) {
        return pedidos.findByIdAndUsuarioId(id, usuarioId)
                .filter(p -> p.getEstado() != EstadoPedido.CANCELADO)
                .orElseThrow(() -> ApiException.noEncontrado("No se encontró el pedido."));
    }

    // pedido_dia guarda menú + plato; el front identifica la opción por el id de menu_plato.
    private Optional<MenuPlato> opcionDe(PedidoDia linea) {
        return menuPlatos.findFirstByMenuDiaAndPlato(linea.getMenuDia(), linea.getPlato());
    }

    private PedidoDTO aDTO(Pedido pedido) {
        List<ItemDTO> items = pedido.getLineas().stream()
                .sorted(Comparator.comparing(PedidoDia::getFechaEntrega))
                .map(l -> ItemDTO.desde(l, opcionDe(l).map(MenuPlato::getId).orElse(null)))
                .toList();
        return PedidoDTO.desde(pedido, items);
    }

    private static Optional<Long> idNumerico(String id) {
        try {
            return Optional.of(Long.parseLong(id));
        } catch (NumberFormatException | NullPointerException e) {
            return Optional.empty();
        }
    }
}
