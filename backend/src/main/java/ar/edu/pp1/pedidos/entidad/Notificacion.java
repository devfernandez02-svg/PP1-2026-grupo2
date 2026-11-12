package ar.edu.pp1.pedidos.entidad;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/** Aviso para un usuario: lo ve en la campana del encabezado (ver NotificacionService). */
@Entity
@Table(name = "notificacion")
public class Notificacion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_notificacion")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_usuario", nullable = false)
    private Usuario usuario;

    @Column(name = "fecha_envio", nullable = false)
    private LocalDateTime fechaEnvio;

    @Column(length = 150)
    private String asunto;

    // TEXT en la base: sin columnDefinition el "validate" espera VARCHAR y protesta.
    @Column(columnDefinition = "TEXT")
    private String mensaje;

    @Column(nullable = false)
    private boolean leida;

    protected Notificacion() { }

    public Notificacion(Usuario usuario, LocalDateTime fechaEnvio, String asunto, String mensaje) {
        this.usuario = usuario;
        this.fechaEnvio = fechaEnvio;
        this.asunto = asunto;
        this.mensaje = mensaje;
    }

    public Long getId() { return id; }
    public Usuario getUsuario() { return usuario; }
    public LocalDateTime getFechaEnvio() { return fechaEnvio; }
    public String getAsunto() { return asunto; }
    public String getMensaje() { return mensaje; }
    public boolean isLeida() { return leida; }
    public void setLeida(boolean leida) { this.leida = leida; }
}
