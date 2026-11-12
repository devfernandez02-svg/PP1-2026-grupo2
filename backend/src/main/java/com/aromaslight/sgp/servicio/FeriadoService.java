package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.dto.FeriadoDTOs.FeriadoDTO;
import com.aromaslight.sgp.dto.FeriadoDTOs.ImpactoDTO;
import com.aromaslight.sgp.entidad.*;
import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class FeriadoService {

    private static final DateTimeFormatter DD_MM_AAAA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final DiaNoLaborableRepository feriados;
    private final MenuDiaRepository menuDias;
    private final MenuPlatoRepository menuPlatos;
    private final PedidoDiaRepository pedidoDias;
    private final NotificacionRepository notificaciones;

    public FeriadoService(DiaNoLaborableRepository feriados, MenuDiaRepository menuDias, MenuPlatoRepository menuPlatos,
                          PedidoDiaRepository pedidoDias, NotificacionRepository notificaciones) {
        this.feriados = feriados;
        this.menuDias = menuDias;
        this.menuPlatos = menuPlatos;
        this.pedidoDias = pedidoDias;
        this.notificaciones = notificaciones;
    }

    @Transactional(readOnly = true)
    public List<FeriadoDTO> listar() {
        return feriados.findAllByOrderByFechaAsc().stream().map(FeriadoDTO::desde).toList();
    }

    /** Lo que se anularía si la fecha pasa a ser feriado (menú y pedidos de ese día). */
    @Transactional(readOnly = true)
    public ImpactoDTO impacto(LocalDate fecha) {
        validarDiaHabil(fecha);
        Optional<MenuDia> menu = menuDias.findByFecha(fecha);
        List<PedidoDia> lineas = pedidoDias.buscarVigentesPorFecha(fecha, EstadoPedido.CANCELADO);

        int confirmados = (int) lineas.stream().filter(l -> l.getPedido().getEstado() == EstadoPedido.CONFIRMADO).count();
        int empleados = (int) lineas.stream().map(l -> l.getPedido().getUsuario().getId()).distinct().count();
        return new ImpactoDTO(fecha,
                menu.isPresent(),
                menu.map(MenuDia::isPublicado).orElse(false),
                menu.map(m -> menuPlatos.findByMenuDia(m).size()).orElse(0),
                confirmados,
                lineas.size() - confirmados,
                empleados);
    }

    /**
     * Marca (o actualiza) un día no laborable. Regla de negocio: en un día no laborable no hay menú
     * ni pedidos. Si ya había, solo se avanza con anular=true (el admin lo confirmó en la pantalla 8):
     * se borran las líneas de pedido de ese día, el menú y sus opciones, y se avisa a cada empleado.
     * @Transactional: o se anula todo y queda el feriado, o no cambia nada.
     */
    @Transactional
    public FeriadoDTO guardar(LocalDate fecha, String motivo, boolean anular) {
        validarDiaHabil(fecha);
        String texto = motivo.trim();

        ImpactoDTO impacto = impacto(fecha);
        if (!impacto.vacio()) {
            if (!anular) {
                throw ApiException.conflicto("El " + fecha.format(DD_MM_AAAA) + " tiene menú o pedidos cargados. "
                        + "Confirmá la anulación para marcarlo como feriado.");
            }
            anularDia(fecha, texto);
        }

        DiaNoLaborable feriado = feriados.findByFecha(fecha)
                .map(existente -> { existente.setMotivo(texto); return existente; })
                .orElseGet(() -> feriados.save(new DiaNoLaborable(fecha, texto)));
        return FeriadoDTO.desde(feriado);
    }

    /** Vuelve a ser día hábil. El menú se vuelve a cargar y publicar desde la pantalla 7. */
    @Transactional
    public void eliminar(LocalDate fecha) {
        feriados.findByFecha(fecha).ifPresent(feriados::delete);
    }

    private void anularDia(LocalDate fecha, String motivo) {
        // 1) Líneas de pedido de ese día. Se quitan de la colección del pedido (orphanRemoval las borra).
        //    Un pedido que se queda sin días pasa a CANCELADO: queda el registro, pero no cuenta más.
        Map<Long, Usuario> afectados = new LinkedHashMap<>();
        for (PedidoDia linea : pedidoDias.buscarVigentesPorFecha(fecha, EstadoPedido.CANCELADO)) {
            Pedido pedido = linea.getPedido();
            afectados.putIfAbsent(pedido.getUsuario().getId(), pedido.getUsuario());
            pedido.getLineas().remove(linea);
            if (pedido.getLineas().isEmpty()) pedido.setEstado(EstadoPedido.CANCELADO);
        }
        // Las líneas tienen FK a menu_dia: tienen que irse de la base antes que el menú.
        pedidoDias.flush();

        // 2) El menú de ese día y sus opciones (el stock deja de importar: el día ya no existe).
        menuDias.findByFecha(fecha).ifPresent(menu -> {
            menuPlatos.deleteAll(menuPlatos.findByMenuDia(menu));
            menuPlatos.flush();
            menuDias.delete(menu);
        });

        // 3) Aviso a cada empleado que tenía pedido ese día.
        String dia = fecha.format(DD_MM_AAAA);
        LocalDateTime ahora = LocalDateTime.now();
        afectados.values().forEach(usuario -> notificaciones.save(new Notificacion(usuario, ahora,
                "Pedido anulado por feriado",
                "El " + dia + " fue declarado día no laborable (" + motivo + "). "
                        + "Se anuló tu pedido para ese día; el resto de la semana no cambia.")));
    }

    private static void validarDiaHabil(LocalDate fecha) {
        if (fecha.getDayOfWeek() == DayOfWeek.SUNDAY) {
            throw ApiException.invalido("Los domingos no son días hábiles: no hace falta marcarlos como feriado.");
        }
    }
}
