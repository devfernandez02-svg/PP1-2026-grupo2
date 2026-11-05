package com.aromaslight.sgp.entidad;

import jakarta.persistence.*;

/**
 * "Este plato se ofrece este día, con este stock".
 * Es lo que el front llama "plato": su id es el que viaja como platoId.
 */
@Entity
@Table(name = "menu_plato")
public class MenuPlato {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_menu_plato")
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_menu_dia", nullable = false)
    private MenuDia menuDia;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_plato", nullable = false)
    private Plato plato;

    @Column(name = "stock_disponible", nullable = false)
    private int stockDisponible;

    protected MenuPlato() { }

    public MenuPlato(MenuDia menuDia, Plato plato, int stockDisponible) {
        this.menuDia = menuDia;
        this.plato = plato;
        this.stockDisponible = stockDisponible;
    }

    public Long getId() { return id; }
    public MenuDia getMenuDia() { return menuDia; }
    public void setMenuDia(MenuDia menuDia) { this.menuDia = menuDia; }
    public Plato getPlato() { return plato; }
    public void setPlato(Plato plato) { this.plato = plato; }
    public int getStockDisponible() { return stockDisponible; }
    public void setStockDisponible(int stockDisponible) { this.stockDisponible = stockDisponible; }
}
