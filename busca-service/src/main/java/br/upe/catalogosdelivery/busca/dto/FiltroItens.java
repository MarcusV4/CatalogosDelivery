package br.upe.catalogosdelivery.busca.dto;

/**
 * Filtros de GET /api/busca/itens; todos opcionais. Preços em centavos.
 * {@code categoriaRestaurante} e {@code abertoAgora} se aplicam ao restaurante do item.
 */
public record FiltroItens(String nome, String categoria, Long precoMin, Long precoMax,
                          Boolean disponivel, Long restauranteId,
                          String categoriaRestaurante, Boolean abertoAgora) {

    public static FiltroItens vazio() {
        return new FiltroItens(null, null, null, null, null, null, null, null);
    }

    /** Se algum filtro depende dos dados do serviço de Restaurantes. */
    public boolean filtraPeloRestaurante() {
        return categoriaRestaurante != null && !categoriaRestaurante.isBlank()
                || abertoAgora != null;
    }
}
