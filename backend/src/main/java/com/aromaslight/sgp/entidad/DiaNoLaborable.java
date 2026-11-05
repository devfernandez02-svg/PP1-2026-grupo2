package com.aromaslight.sgp.entidad;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "dia_no_laborable")
public class DiaNoLaborable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_dia_no_laborable")
    private Long id;

    @Column(nullable = false, unique = true)
    private LocalDate fecha;

    @Column(length = 120)
    private String motivo;

    protected DiaNoLaborable() { } // requerido por JPA

    public DiaNoLaborable(LocalDate fecha, String motivo) {
        this.fecha = fecha;
        this.motivo = motivo;
    }

    public Long getId() { return id; }
    public LocalDate getFecha() { return fecha; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String motivo) { this.motivo = motivo; }
}
