package com.aromaslight.sgp.entidad;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "asistencia")
public class Asistencia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_asistencia")
    private Long id;

    // LAZY: casi nunca hace falta el usuario completo al leer asistencias.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_usuario", nullable = false)
    private Usuario usuario;

    @Column(nullable = false)
    private LocalDate fecha;

    @Column(nullable = false)
    private boolean asiste;

    protected Asistencia() { }

    public Asistencia(Usuario usuario, LocalDate fecha, boolean asiste) {
        this.usuario = usuario;
        this.fecha = fecha;
        this.asiste = asiste;
    }

    public Long getId() { return id; }
    public Usuario getUsuario() { return usuario; }
    public LocalDate getFecha() { return fecha; }
    public boolean isAsiste() { return asiste; }
    public void setAsiste(boolean asiste) { this.asiste = asiste; }
}
