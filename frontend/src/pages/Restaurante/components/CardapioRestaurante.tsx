import type { UseQueryResult } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Carregando } from '../../../components/Carregando';
import { EstadoMensagem } from '../../../components/EstadoMensagem';
import type { Produto } from '../../../services/cardapio';
import type { Restaurante } from '../../../services/restaurantes';
import { mensagemAoCarregar } from '../../../utils/mensagensErro';
import { agruparPorCategoria, idDaSecaoCategoria } from '../../../utils/cardapio';
import { AvisoSacola } from './AvisoSacola';
import { SecaoCategoria } from './SecaoCategoria';

interface CardapioRestauranteProps {
  cardapio: UseQueryResult<Produto[]>;
  restaurante: Restaurante;
}

const ID_AVISO_FECHADO = 'cardapio-fechado';

/** Cardápio agrupado por categoria, com atalhos quando há mais de uma. Fechado, não aceita itens na sacola. */
export function CardapioRestaurante({ cardapio, restaurante }: CardapioRestauranteProps) {
  // `vez` muda a cada item adicionado e, como `key`, reinicia o tempo do aviso.
  const [aviso, setAviso] = useState<{ nome: string; vez: number } | null>(null);
  const aoAdicionar = useCallback(
    (nome: string) => setAviso((atual) => ({ nome, vez: (atual?.vez ?? 0) + 1 })),
    [],
  );
  const fecharAviso = useCallback(() => setAviso(null), []);

  if (cardapio.isPending) {
    return <Carregando mensagem="Carregando cardápio…" />;
  }
  if (cardapio.isError) {
    return (
      <EstadoMensagem
        tipo="erro"
        titulo="Não foi possível carregar o cardápio."
        descricao={mensagemAoCarregar(cardapio.error, 'O cardápio')}
        onTentarDeNovo={() => void cardapio.refetch()}
      />
    );
  }

  const grupos = agruparPorCategoria(cardapio.data);
  if (grupos.length === 0) {
    return (
      <EstadoMensagem tipo="vazio" titulo="Este restaurante ainda não cadastrou o cardápio." />
    );
  }

  return (
    <section className="cardapio" aria-label="Cardápio">
      {grupos.length > 1 ? (
        <nav className="chips" aria-label="Categorias do cardápio">
          {grupos.map((grupo) => (
            <a
              key={grupo.categoria}
              className="chip"
              href={`#${idDaSecaoCategoria(grupo.categoria)}`}
            >
              {grupo.rotulo}
            </a>
          ))}
        </nav>
      ) : null}
      {restaurante.abertoAgora ? null : (
        <p id={ID_AVISO_FECHADO} className="aviso">
          O restaurante não está aceitando pedidos agora: não é possível adicionar itens à sacola.
        </p>
      )}
      {grupos.map((grupo) => (
        <SecaoCategoria
          key={grupo.categoria}
          grupo={grupo}
          restaurante={restaurante}
          idAvisoFechado={ID_AVISO_FECHADO}
          onAdicionado={aoAdicionar}
        />
      ))}
      {aviso ? <AvisoSacola key={aviso.vez} nome={aviso.nome} onFechar={fecharAviso} /> : null}
    </section>
  );
}
