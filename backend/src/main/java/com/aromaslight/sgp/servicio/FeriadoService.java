package com.aromaslight.sgp.servicio;

import com.aromaslight.sgp.dto.FeriadoDTOs.FeriadoDTO;
import com.aromaslight.sgp.entidad.DiaNoLaborable;
import com.aromaslight.sgp.entidad.EstadoPedido;
import com.aromaslight.sgp.excepcion.ApiException;
import com.aromaslight.sgp.repositorio.DiaNoLaborableRepository;
import com.aromaslight.sgp.repositorio.MenuDiaRepository;
import com.aromaslight.sgp.repositorio.PedidoDiaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Service
public class FeriadoService {

    private static final DateTimeFormatter DD_MM_AAAA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final DiaNoLaborableRepository feriados;
    private final MenuDiaRepository menuDias;
    private final PedidoDiaRepository pedidoDias;

    public FeriadoService(DiaNoLaborableRepository feriados, MenuDiaRepository menuDias, PedidoDiaRepository pedidoDias) {
        this.feriados = feriados;
        this.menuDias = menuDias;
        this.pedidoDias = pedidoDias;
    }

    @Transactional(readOnly = true)
    public List<FeriadoDTO> listar() {
        return feriados.findAllByOrderByFechaAsc().stream().map(FeriadoDTO::desde).toList();
    }

    /**
     * Marca (o actualiza) un día no laborable. Como "en un día no laborable no hay menú"
     * es regla de negocio y no de la base, se aplica acá: se despublica el menú de ese día.
     */
    @Transactional
    public FeriadoDTO guardar(LocalDate fecha, String motivo) {
        long confirmados = pedidoDias.countByFechaEntregaAndPedidoEstado(fecha, EstadoPedido.CONFIRMADO);
        if (confirmados > 0) {
            throw ApiException.conflicto("El " + fecha.format(DD_MM_AAAA) + " ya tiene " + confirmados
                    + " pedido(s) confirmado(s). No se puede marcar como feriado.");
        }
        menuDias.findByFecha(fecha).ifPresent(menu -> menu.setPublicado(false));

        String texto = motivo.trim();
        DiaNoLaborable feriado = feriados.findByFecha(fecha)
                .map(existente -> { existente.setMotivo(texto); return existente; })
                .orElseGet(() -> feriados.save(new DiaNoLaborable(fecha, texto)));
        return FeriadoDTO.desde(feriado);
    }

    /** Vuelve a ser día hábil. El menú queda sin publicar: el admin lo publica desde la pantalla 7. */
    @Transactional
    public void eliminar(LocalDate fecha) {
        feriados.findByFecha(fecha).ifPresent(feriados::delete);
    }
}
