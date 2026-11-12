package ar.edu.pp1.pedidos.entidad;

import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * Cuándo se pueden hacer pedidos: se repite todas las semanas (ej.: lunes 08:00 a jueves 18:00).
 * Hay una sola fila; si no hay ninguna, no hay restricción de horario.
 */
@Entity
@Table(name = "ventana_pedido")
public class VentanaPedido {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_ventana_pedido")
    private Long id;

    @Column(name = "dia_apertura", nullable = false, length = 10)
    private String diaApertura;

    @Column(name = "hora_apertura", nullable = false)
    private LocalTime horaApertura;

    @Column(name = "dia_cierre", nullable = false, length = 10)
    private String diaCierre;

    @Column(name = "hora_cierre", nullable = false)
    private LocalTime horaCierre;

    // Fecha y hora de la última apertura / del último cierre ya avisados (para no repetir).
    @Column(name = "apertura_notificada")
    private LocalDateTime aperturaNotificada;

    @Column(name = "recordatorio_notificado")
    private LocalDateTime recordatorioNotificado;

    public VentanaPedido() {
    }

    public Long getId() { return id; }
    public String getDiaApertura() { return diaApertura; }
    public void setDiaApertura(String diaApertura) { this.diaApertura = diaApertura; }
    public LocalTime getHoraApertura() { return horaApertura; }
    public void setHoraApertura(LocalTime horaApertura) { this.horaApertura = horaApertura; }
    public String getDiaCierre() { return diaCierre; }
    public void setDiaCierre(String diaCierre) { this.diaCierre = diaCierre; }
    public LocalTime getHoraCierre() { return horaCierre; }
    public void setHoraCierre(LocalTime horaCierre) { this.horaCierre = horaCierre; }
    public LocalDateTime getAperturaNotificada() { return aperturaNotificada; }
    public void setAperturaNotificada(LocalDateTime aperturaNotificada) { this.aperturaNotificada = aperturaNotificada; }
    public LocalDateTime getRecordatorioNotificado() { return recordatorioNotificado; }
    public void setRecordatorioNotificado(LocalDateTime recordatorioNotificado) { this.recordatorioNotificado = recordatorioNotificado; }
}
