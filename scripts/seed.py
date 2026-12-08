"""Dados de exemplo para o Compose local, cadastrados pelas APIs dos serviços.

Pode ser executada várias vezes: restaurantes, produtos e adicionais que já
existem são mantidos e recebem os horários e imagens que ainda faltam.
"""

import base64
import json
import os
import sys
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


RESTAURANTES_URL = os.environ["RESTAURANTES_URL"].rstrip("/")
CARDAPIO_URL = os.environ["CARDAPIO_URL"].rstrip("/")

LOCAL_DATABASES = {
    "RESTAURANTES_DB_URL": "jdbc:postgresql://db-restaurantes:5432/restaurantes",
    "CARDAPIO_DB_URL": "jdbc:postgresql://db-cardapio:5432/cardapio",
}

# Nomes dos campos da resposta de GET /api/restaurantes. Se a #20 renomear
# os campos (ex.: "nome" em vez de "restauranteNome"), ajuste só aqui.
CAMPO_ID = "restauranteId"
CAMPO_NOME = "restauranteNome"

# As escritas exigem o access token de uma conta LOJA (Authorization: Bearer). O dono
# dos restaurantes é a conta do token. Com a Identidade de verdade, informe SEED_TOKEN;
# no modo mock (CATALOGO_IDENTIDADE_MODO=mock) a seed gera um token de dev para esta conta.
CONTA_SEED = "5eed0000-0000-4000-8000-000000000001"

# Valores monetários em centavos (2590 = R$ 25,90).
RESTAURANTES = [
    {
        "dados": {
            "restauranteNome": "Pizzaria Exemplo",
            "restauranteDesc": "Pizzas tradicionais no forno a lenha",
            "logradouro": "Avenida Boa Viagem",
            "numero": "1000",
            "bairro": "Boa Viagem",
            "cidade": "Recife",
            "estado": "PE",
            "cep": "51011-000",
            "restauranteTelefone": "8133330001",
            "taxaEntrega": 500,
            "pedidoMinimo": 2000,  # R$ 20,00; o Açaí fica sem mínimo
            "tempoEstimadoMin": 30,
            "tempoEstimadoMax": 45,
            "categoriaRestaurante": "PIZZARIA",
        },
        "status": "ABERTO",
        "produtos": [
            {
                "nome": "Pizza Margherita",
                "descricao": "Molho de tomate, muçarela e manjericão",
                "preco": 2590,
                "disponivel": True,
                "categoria": "PIZZA",
                "adicionais": [
                    {"nome": "Queijo extra", "preco": 350, "disponivel": True},
                    {"nome": "Borda recheada", "preco": 600, "disponivel": True},
                ],
            },
            {
                "nome": "Pizza Calabresa",
                "descricao": "Calabresa fatiada, cebola e muçarela",
                "preco": 2890,
                "disponivel": True,
                "categoria": "PIZZA",
                "adicionais": [
                    {"nome": "Queijo extra", "preco": 350, "disponivel": True},
                    {"nome": "Borda recheada", "preco": 600, "disponivel": True},
                ],
            },
            {
                "nome": "Pizza Quatro Queijos",
                "descricao": "Muçarela, provolone, parmesão e gorgonzola",
                "preco": 3290,
                "disponivel": False,
                "categoria": "PIZZA",
            },
            {
                "nome": "Refrigerante Lata",
                "descricao": "Lata de 350 ml",
                "preco": 600,
                "disponivel": True,
                "categoria": "BEBIDA",
            },
        ],
    },
    {
        "dados": {
            "restauranteNome": "Açaí Exemplo",
            "restauranteDesc": "Açaí na tigela com complementos",
            "logradouro": "Rua do Amparo",
            "numero": "50",
            "bairro": "Carmo",
            "cidade": "Olinda",
            "estado": "PE",
            "cep": "53020-190",
            "restauranteTelefone": "8133330002",
            "taxaEntrega": 500,
            "tempoEstimadoMin": 20,
            "tempoEstimadoMax": 30,
            "categoriaRestaurante": "ACAI",
        },
        "status": "FECHADO",
        "produtos": [
            {
                "nome": "Açaí 500 ml",
                "descricao": "Açaí com banana e granola",
                "preco": 1800,
                "disponivel": True,
                "categoria": "SOBREMESA",
                "adicionais": [
                    {"nome": "Leite em pó", "preco": 250, "disponivel": True},
                    {"nome": "Granola extra", "preco": 150, "disponivel": False},
                ],
            },
            {
                "nome": "Água Mineral",
                "descricao": "Garrafa de 500 ml",
                "preco": 350,
                "disponivel": True,
                "categoria": "BEBIDA",
            },
        ],
    },
]


IMAGENS = {
    "PIZZA": "photo-1513104890138-7c749659a591",
    "LANCHE": "photo-1568901346375-23c9450c58cd",
    "PRATO_PRINCIPAL": "photo-1547592180-85f173990554",
    "SOBREMESA": "photo-1563805042-7684c019e1cb",
    "ORIENTAL": "photo-1579871494447-9811cf80d66c",
    "BEBIDA": "photo-1544145945-f90425340c7e",
}
DIAS_DA_SEMANA = ("DOMINGO", "SEGUNDA", "TERCA", "QUARTA", "QUINTA", "SEXTA", "SABADO")
ESTADO_DESATIVADO = Path(os.getenv("SEED_STATE_DIR", "/var/lib/catalogo-seed")) / "desativado.json"


def url_imagem(categoria):
    return f"https://images.unsplash.com/{IMAGENS[categoria]}?auto=format&fit=crop&w=480&q=80"


def exemplos():
    for nome, categoria, prato, tipo, taxa, status, intervalo in [
        ("Hamburgueria do Porto", "HAMBURGUERIA", "Hambúrguer do Porto", "LANCHE", 500, "ABERTO", None),
        ("Cozinha do Recife", "COMIDA_REGIONAL", "Baião de Dois", "PRATO_PRINCIPAL", 500, "ABERTO", None),
        ("Sushi da Aurora", "COMIDA_JAPONESA", "Combinado de Salmão", "ORIENTAL", 500, "ABERTO", None),
        ("Cantina do Carmo", "COMIDA_ITALIANA", "Lasanha da Casa", "PRATO_PRINCIPAL", 500, "ABERTO", None),
        ("Marmitaria da Praça", "MARMITARIA", "Marmita de Frango", "PRATO_PRINCIPAL", 500, "ABERTO", ("11:00:00", "14:00:00")),
        ("Doceria Boa Vista", "DOCERIA", "Bolo de Chocolate", "SOBREMESA", 500, "ABERTO", None),
        ("Sorveteria do Parque", "SORVETERIA", "Sorvete de Baunilha", "SOBREMESA", 500, "ABERTO", None),
        ("Lanches da Várzea", "LANCHONETE", "Sanduíche da Várzea", "LANCHE", 500, "ABERTO", None),
        ("Horta do Bairro", "COMIDA_SAUDAVEL", "Salada da Estação", "PRATO_PRINCIPAL", 500, "ABERTO", None),
        ("Pastelaria da Feira", "LANCHONETE", "Pastel de Carne", "LANCHE", 500, "ABERTO", None),
        ("Café Sem Cardápio", "PADARIA", None, "SOBREMESA", 500, "ABERTO", None),
        ("Restaurante Desativado Exemplo", "OUTROS", None, "PRATO_PRINCIPAL", 500, "INDISPONIVEL", None),
    ]:
        dados = {
            **RESTAURANTES[0]["dados"],
            CAMPO_NOME: nome,
            "restauranteDesc": f"{nome} para a demonstração",
            "categoriaRestaurante": categoria,
            "taxaEntrega": taxa,
            "urlImagem": url_imagem(tipo),
        }
        produtos = [] if prato is None else [
            {"nome": prato, "descricao": f"{prato} preparado na casa",
             "preco": 2400, "disponivel": True, "categoria": tipo}
        ]
        yield {"dados": dados, "status": status, "produtos": produtos, "intervalo": intervalo}


def token_de_dev(conta, papel="LOJA"):
    """JWT sem assinatura, aceito só pelo modo mock dos serviços."""
    def b64(dados):
        return base64.urlsafe_b64encode(json.dumps(dados).encode("utf-8")).rstrip(b"=").decode("ascii")

    return f"{b64({'alg': 'none'})}.{b64({'sub': conta, 'role': papel})}."


def token_da_seed():
    token = os.getenv("SEED_TOKEN", "").strip()
    if token:
        return token
    if os.getenv("CATALOGO_IDENTIDADE_MODO", "identidade").lower() == "mock":
        return token_de_dev(CONTA_SEED)
    return None


TOKEN = None


def api_json(base_url, path, method="GET", data=None, *, aceitar_404=False):
    body = json.dumps(data).encode("utf-8") if data is not None else None
    headers = {"Content-Type": "application/json"} if body else {}
    if method != "GET" and TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    request = Request(base_url + path, data=body, headers=headers, method=method)
    try:
        with urlopen(request, timeout=10) as response:
            return json.load(response) if response.status != 204 else None
    except HTTPError as error:
        if aceitar_404 and error.code == 404:
            return None
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {base_url}{path}: HTTP {error.code}: {detail}") from error
    except URLError as error:
        raise RuntimeError(f"{method} {base_url}{path}: {error.reason}") from error


def obter_ou_criar_restaurante(dados, status, existentes, intervalo=None):
    nome = dados[CAMPO_NOME]
    desativar = status == "INDISPONIVEL"
    restaurante = existentes.get(nome)
    if desativar and ESTADO_DESATIVADO.exists():
        # A listagem pública omite desativados. O ID persistido é confirmado
        # pela API, inclusive se o banco tiver sido recriado separadamente.
        registro = json.loads(ESTADO_DESATIVADO.read_text(encoding="utf-8"))
        candidato = api_json(RESTAURANTES_URL, f"/api/restaurantes/{registro[CAMPO_ID]}", aceitar_404=True)
        if candidato and candidato[CAMPO_NOME] == nome and candidato["ownerUserId"] == registro["ownerUserId"]:
            restaurante = candidato

    criado = restaurante is None
    if criado:
        restaurante = api_json(RESTAURANTES_URL, "/api/restaurantes", "POST", dados)
        print(f"Restaurante criado: {nome}")

    path = f"/api/restaurantes/{restaurante[CAMPO_ID]}"
    if not restaurante.get("urlImagem"):
        atualizacao = {campo: restaurante.get(campo) for campo in dados}
        atualizacao["complemento"] = restaurante.get("complemento")
        atualizacao["urlImagem"] = dados["urlImagem"]
        api_json(RESTAURANTES_URL, path, "PUT", atualizacao)
    if not api_json(RESTAURANTES_URL, f"{path}/horarios"):
        abertura, fechamento = intervalo or ("00:00:00", "23:59:59")
        horarios = [
            {"diaSemana": dia, "horaAbertura": abertura, "horaFechamento": fechamento}
            for dia in DIAS_DA_SEMANA
        ]
        api_json(RESTAURANTES_URL, f"{path}/horarios", "PUT", {"horarios": horarios})

    if desativar:
        ESTADO_DESATIVADO.parent.mkdir(parents=True, exist_ok=True)
        registro = {campo: restaurante[campo] for campo in (CAMPO_ID, "ownerUserId")}
        temporario = ESTADO_DESATIVADO.with_suffix(".tmp")
        temporario.write_text(json.dumps(registro), encoding="utf-8")
        temporario.replace(ESTADO_DESATIVADO)
    if (criado or desativar) and restaurante["statusRestaurante"] != status:
        api_json(RESTAURANTES_URL, f"{path}/status", "PATCH", {"statusRestaurante": status})
    return restaurante


def cadastrar_adicionais_faltantes(produto_id, adicionais):
    if not adicionais:
        return

    path = f"/api/produtos/{produto_id}/adicionais"
    nomes_existentes = {item["nome"] for item in api_json(CARDAPIO_URL, path)}
    for adicional in adicionais:
        if adicional["nome"] in nomes_existentes:
            print(f"    Adicional já existe: {adicional['nome']}")
            continue
        api_json(CARDAPIO_URL, path, "POST", adicional)
        nomes_existentes.add(adicional["nome"])
        print(f"    Adicional criado: {adicional['nome']}")


def cadastrar_produtos_faltantes(restaurante_id, produtos):
    path = f"/api/restaurantes/{restaurante_id}/cardapio"
    existentes = {produto["nome"]: produto for produto in api_json(CARDAPIO_URL, path)}
    for exemplo in produtos:
        produto = existentes.get(exemplo["nome"])
        imagem = url_imagem(exemplo["categoria"])
        if produto is None:
            dados_produto = {chave: valor for chave, valor in exemplo.items() if chave != "adicionais"}
            produto = api_json(CARDAPIO_URL, path, "POST", {**dados_produto, "urlImagem": imagem})
            existentes[exemplo["nome"]] = produto
            print(f"  Produto criado: {exemplo['nome']}")
        elif not produto.get("urlImagem"):
            api_json(CARDAPIO_URL, f"/api/produtos/{produto['id']}", "PATCH", {"urlImagem": imagem})

        cadastrar_adicionais_faltantes(produto["id"], exemplo.get("adicionais", []))


def main():
    if os.getenv("SEED_ENABLED", "true").lower() != "true":
        print("Seed desativada (SEED_ENABLED=false).")
        return

    external_database = any(
        os.getenv(key) != url for key, url in LOCAL_DATABASES.items()
    )
    if external_database and os.getenv("SEED_ALLOW_EXTERNAL", "false").lower() != "true":
        print("Seed ignorada: banco externo configurado. Use SEED_ALLOW_EXTERNAL=true para autorizar.")
        return

    global TOKEN
    TOKEN = token_da_seed()
    if TOKEN is None:
        print(
            "Seed ignorada: as escritas exigem o token de uma conta LOJA. Informe SEED_TOKEN "
            "ou rode os serviços com CATALOGO_IDENTIDADE_MODO=mock."
        )
        return

    existentes = {item[CAMPO_NOME]: item for item in api_json(RESTAURANTES_URL, "/api/restaurantes")}
    for exemplo in [*RESTAURANTES, *exemplos()]:
        dados = exemplo["dados"]
        categoria = "PIZZA" if dados["categoriaRestaurante"] == "PIZZARIA" else "SOBREMESA"
        dados = {"urlImagem": url_imagem(categoria), **dados}
        restaurante = obter_ou_criar_restaurante(
            dados, exemplo["status"], existentes, intervalo=exemplo.get("intervalo")
        )
        if exemplo["produtos"]:
            cadastrar_produtos_faltantes(restaurante[CAMPO_ID], exemplo["produtos"])

    print("Seed concluída.")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as error:
        sys.exit(f"Seed falhou: {error}")
