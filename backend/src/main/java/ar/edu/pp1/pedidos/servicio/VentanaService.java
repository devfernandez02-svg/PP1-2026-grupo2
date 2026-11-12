package ar.edu.pp1.pedidos.servicio;

import ar.edu.pp1.pedidos.dto.VentanaDTOs.VentanaDTO;
import ar.edu.pp1.pedidos.dto.VentanaDTOs.VentanaRequest;
import ar.edu.pp1.pedidos.entidad.EstadoPedido;
import ar.edu.pp1.pedidos.entidad.Rol;
import ar.edu.pp1.pedidos.entidad.Usuario;
import ar.edu.pp1.pedidos.entidad.VentanaPedido;
import ar.edu.pp1.pedidos.excepcion.ApiException;
import ar.edu.pp1.pedidos.repositorio.PedidoDiaRepository;
import ar.edu.pp1.pedidos.repositorio.UsuarioRepository;
import ar.edu.pp1.pedidos.repositorio.VentanaPedidoRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Ventana de pedidos: un día y hora de apertura y otro de cierre que se repiten todas las semanas
 * (de lunes a domingo). Mientras está cerrada no se puede crear, modificar, confirmar ni cancelar
 * pedidos. Sin ventana configurada no hay restricción.
 * Avisos (dentro del sistema): al abrir, a todos los empleados activos; 1 hora antes del cierre,
 * solo a los empleados activos que todavía no tienen un pedido CONFIRMADO para la semana de pedido.
 */
@Service
public class VentanaService {

    public static final List<String> DIAS = List.of("lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo");

    private static final Logger log = LoggerFactory.getLogger(VentanaService.class);
    private static final DateTimeFormatter DD_MM = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private final VentanaPedidoRepository ventanas;
    private final NotificacionService notificaciones;
    private final UsuarioRepository usuarios;
    private final PedidoDiaRepository pedidoDias;

    public VentanaService(VentanaPedidoRepository ventanas, NotificacionService notificaciones,
                          UsuarioRepository usuarios, PedidoDiaRepository pedidoDias) {
        this.ventanas = ventanas;
        this.notificaciones = notificaciones;
        this.usuarios = usuarios;
        this.pedidoDias = pedidoDias;
    }

    /** La apertura y el cierre que corresponden a "ahora": los de esta semana, o los de la próxima si ya cerró. */
    record Tramo(LocalDateTime apertura, LocalDateTime cierre, boolean abierta) { }

    static Tramo tramo(VentanaPedido v, LocalDateTime ahora) {
        LocalDate lunes = Semana.lunesDe(ahora.toLocalDate());
        LocalDateTime apertura = lunes.plusDays(DIAS.indexOf(v.getDiaApertura())).atTime(v.getHoraApertura());
        LocalDateTime cierre = lunes.plusDays(DIAS.indexOf(v.getDiaCierre())).atTime(v.getHoraCierre());
        if (ahora.isBefore(apertura)) return new Tramo(apertura, cierre, false);
        if (ahora.isBefore(cierre)) return new Tramo(apertura, cierre, true);
        return new Tramo(apertura.plusWeeks(1), cierre.plusWeeks(1), false);
    }

    @Transactional(readOnly = true)
    public VentanaDTO estado() {
        return ventanas.findFirstByOrderByIdAsc()
                .map(v -> aDTO(v, LocalDateTime.now()))
                .orElse(new VentanaDTO(false, null, null, null, null, true, null, null));
    }

    /** El administrador define (o cambia) la ventana. */
    @Transactional
    public VentanaDTO guardar(VentanaRequest req) {
        String diaApertura = normalizar(req.diaApertura());
        String diaCierre = normalizar(req.diaCierre());
        LocalTime horaApertura = req.horaApertura().truncatedTo(ChronoUnit.MINUTES);
        LocalTime horaCierre = req.horaCierre().truncatedTo(ChronoUnit.MINUTES);

        if (!DIAS.contains(diaApertura)) throw ApiException.invalido("Día de apertura inválido: " + req.diaApertura());
        if (!DIAS.contains(diaCierre)) throw ApiException.invalido("Día de cierre inválido: " + req.diaCierre());
        if (minutosEnSemana(diaApertura, horaApertura) >= minutosEnSemana(diaCierre, horaCierre)) {
            throw ApiException.invalido("La apertura tiene que ser antes del cierre, dentro de la misma semana (de lunes a domingo).");
        }

        VentanaPedido v = ventanas.findFirstByOrderByIdAsc().orElseGet(VentanaPedido::new);
        v.setDiaApertura(diaApertura);
        v.setHoraApertura(horaApertura);
        v.setDiaCierre(diaCierre);
        v.setHoraCierre(horaCierre);
        return aDTO(ventanas.save(v), LocalDateTime.now());
    }

    /** Lo llama PedidoService antes de crear, modificar, confirmar o cancelar un pedido. */
    public void validarAbierta() {
        ventanas.findFirstByOrderByIdAsc().ifPresent(v -> {
            Tramo t = tramo(v, LocalDateTime.now());
            if (!t.abierta()) {
                throw ApiException.conflicto("La ventana de pedidos está cerrada. Vuelve a abrir el "
                        + diaYHora(t.apertura()) + ".");
            }
        });
    }

    /**
     * Cada minuto: si la ventana está abierta y todavía no se avisó esta apertura, avisa a los empleados;
     * si falta 1 hora o menos para el cierre y todavía no se avisó, recuerda a los que no confirmaron.
     * Si el servidor estuvo apagado en ese momento, avisa en cuanto arranca (mientras siga abierta).
     */
    @Scheduled(fixedDelayString = "${app.ventana-revision-ms:60000}", initialDelayString = "${app.ventana-revision-ms:60000}")
    @Transactional
    public void revisar() {
        Optional<VentanaPedido> encontrada = ventanas.findFirstByOrderByIdAsc();
        if (encontrada.isEmpty()) return;
        VentanaPedido v = encontrada.get();
        LocalDateTime ahora = LocalDateTime.now();
        Tramo t = tramo(v, ahora);
        if (!t.abierta()) return;

        LocalDate lunesDePedido = Semana.lunesDePedido();
        String semana = lunesDePedido.format(DD_MM);

        if (!t.apertura().equals(v.getAperturaNotificada())) {
            int enviados = notificaciones.enviarARol(Rol.EMPLEADO, "Se abrió la ventana de pedidos",
                    "Ya podés hacer tu pedido de la semana del " + semana + ". Tenés tiempo hasta el "
                            + diaYHora(t.cierre()) + ".");
            v.setAperturaNotificada(t.apertura());
            log.info("Ventana de pedidos abierta: aviso a {} empleados.", enviados);
        }

        if (!ahora.isBefore(t.cierre().minusHours(1)) && !t.cierre().equals(v.getRecordatorioNotificado())) {
            Set<Long> conPedido = new HashSet<>(pedidoDias.usuariosConPedidoEnSemana(
                    lunesDePedido, Semana.sabadoDe(lunesDePedido), EstadoPedido.CONFIRMADO));
            List<Usuario> sinPedido = usuarios.findByRolAndActivoTrue(Rol.EMPLEADO).stream()
                    .filter(u -> !conPedido.contains(u.getId()))
                    .toList();
            int enviados = notificaciones.enviarA(sinPedido, "Falta 1 hora para el cierre de pedidos",
                    "Los pedidos de la semana del " + semana + " cierran el " + diaYHora(t.cierre())
                            + " y todavía no confirmaste el tuyo.");
            v.setRecordatorioNotificado(t.cierre());
            log.info("Recordatorio de cierre: aviso a {} empleados sin pedido confirmado.", enviados);
        }
    }

    /* ── Auxiliares ── */

    private VentanaDTO aDTO(VentanaPedido v, LocalDateTime ahora) {
        Tramo t = tramo(v, ahora);
        return new VentanaDTO(true, v.getDiaApertura(), v.getHoraApertura(), v.getDiaCierre(), v.getHoraCierre(),
                t.abierta(), t.apertura(), t.cierre());
    }

    private static int minutosEnSemana(String dia, LocalTime hora) {
        return DIAS.indexOf(dia) * 24 * 60 + hora.getHour() * 60 + hora.getMinute();
    }

    // "jueves 19/11 a las 18:00"
    private static String diaYHora(LocalDateTime momento) {
        return DIAS.get(momento.getDayOfWeek().getValue() - 1) + " " + momento.format(DD_MM)
                + " a las " + momento.format(HH_MM);
    }

    private static String normalizar(String dia) {
        return dia == null ? "" : dia.trim().toLowerCase();
    }
}
