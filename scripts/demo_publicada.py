"""Cadastra os restaurantes de demonstração no ambiente publicado (Render), pelas APIs.

Três restaurantes em Garanhuns e um em Petrolina, com nomes fictícios em ruas reais (a Logística
usa o endereço como origem da entrega), foto, horários e cardápio. Os horários foram pensados
para a apresentação de terça, 08/12, às 7:30 (America/Recife): dois restaurantes abertos para
fechar pedidos, um café que fecha cedo ("Aberto · fecha às 10:30") e uma pizzaria fechada
("Fechado · abre às 18:00").

Uso:
    python3 scripts/demo_publicada.py              # só mostra o que faria (não grava nada)
    DEMO_TOKEN=$(python3 scripts/token_identidade.py loja@exemplo.com) \\
        python3 scripts/demo_publicada.py --aplicar

O dono dos restaurantes é a conta LOJA do token. Pode rodar de novo: restaurantes, produtos e
adicionais que já existem (mesmo nome) são mantidos, e os horários são regravados.

Variáveis opcionais: RESTAURANTES_URL e CARDAPIO_URL (padrão: os serviços publicados).
"""

import base64
import json
import os
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

RESTAURANTES_URL = os.getenv("RESTAURANTES_URL", "https://catalogo-restaurantes.onrender.com").rstrip("/")
CARDAPIO_URL = os.getenv("CARDAPIO_URL", "https://catalogo-cardapio.onrender.com").rstrip("/")

# O Render gratuito dorme sem uso: a primeira chamada pode levar perto de 1 minuto.
TIMEOUT_SEGUNDOS = 90
TENTATIVAS = 4
ESPERA_ENTRE_TENTATIVAS_SEGUNDOS = 10
# 503 é recusa antes de gravar (Identidade ou outro serviço acordando): repetir não duplica.
STATUS_PARA_REPETIR = {502, 503, 504}

TODOS_OS_DIAS = ("DOMINGO", "SEGUNDA", "TERCA", "QUARTA", "QUINTA", "SEXTA", "SABADO")
SEGUNDA_A_SABADO = TODOS_OS_DIAS[1:]
TERCA_A_DOMINGO = tuple(dia for dia in TODOS_OS_DIAS if dia != "SEGUNDA")


def foto(id_unsplash):
    return f"https://images.unsplash.com/{id_unsplash}?auto=format&fit=crop&w=480&q=80"


def horarios(dias, abertura, fechamento):
    """O back aceita um intervalo por dia, sem cruzar a meia-noite."""
    return [
        {"diaSemana": dia, "horaAbertura": f"{abertura}:00", "horaFechamento": f"{fechamento}:00"}
        for dia in dias
    ]


def produto(nome, descricao, preco, categoria, imagem, disponivel=True, adicionais=()):
    return {
        "nome": nome,
        "descricao": descricao,
        "preco": preco,
        "disponivel": disponivel,
        "categoria": categoria,
        "urlImagem": foto(imagem),
        "adicionais": [{"nome": nome, "preco": preco, "disponivel": True} for nome, preco in adicionais],
    }


# Valores em centavos. Endereços sem complemento, como pede a Logística (#124).
RESTAURANTES = [
    {
        "dados": {
            "restauranteNome": "Café da Serra",
            "restauranteDesc": "Café da manhã nordestino no centro de Garanhuns",
            "logradouro": "Avenida Santo Antônio",
            "numero": "300",
            "bairro": "Centro",
            "cidade": "Garanhuns",
            "estado": "PE",
            "cep": "55293-000",
            "restauranteTelefone": "87900000001",
            "taxaEntrega": 500,
            "pedidoMinimo": None,
            "tempoEstimadoMin": 15,
            "tempoEstimadoMax": 30,
            "categoriaRestaurante": "PADARIA",
            "urlImagem": foto("photo-1509440159596-0249088772ff"),
        },
        # Café da manhã: às 7:30 aparece "Aberto · fecha às 10:30".
        "horarios": horarios(TODOS_OS_DIAS, "06:00", "10:30"),
        "produtos": [
            produto("Cuscuz com queijo coalho", "Cuscuz de milho com queijo coalho na chapa", 1490,
                    "LANCHE", "photo-1504674900247-0877df9cc836",
                    adicionais=[("Ovo", 250), ("Charque desfiada", 500)]),
            produto("Tapioca de carne de sol", "Tapioca recheada com carne de sol e queijo", 1690,
                    "LANCHE", "photo-1504674900247-0877df9cc836",
                    adicionais=[("Queijo coalho extra", 300)]),
            produto("Pão de queijo (6 unidades)", "Pão de queijo assado na hora", 990,
                    "SALGADO", "photo-1509440159596-0249088772ff"),
            produto("Bolo de rolo", "Fatia de bolo de rolo com goiabada", 890,
                    "SOBREMESA", "photo-1578985545062-69928b1d9587"),
            produto("Café coado", "Café coado na hora, 300 ml", 590,
                    "BEBIDA", "photo-1495474472287-4d71bcdd2085"),
            produto("Suco de acerola", "Suco natural de acerola, 400 ml", 790,
                    "BEBIDA", "photo-1600271886742-f049cd451bba"),
        ],
    },
    {
        "dados": {
            "restauranteNome": "Sabores do Agreste",
            "restauranteDesc": "Comida regional do agreste, servida no almoço",
            "logradouro": "Avenida Rui Barbosa",
            "numero": "500",
            "bairro": "Heliópolis",
            "cidade": "Garanhuns",
            "estado": "PE",
            "cep": "55296-300",
            "restauranteTelefone": "87900000002",
            "taxaEntrega": 500,
            "pedidoMinimo": 3000,
            "tempoEstimadoMin": 30,
            "tempoEstimadoMax": 50,
            "categoriaRestaurante": "COMIDA_REGIONAL",
            "urlImagem": foto("photo-1414235077428-338989a2e8c0"),
        },
        # Aberto durante a apresentação: é o restaurante para fechar o pedido e ver o pedido mínimo.
        "horarios": horarios(SEGUNDA_A_SABADO, "07:00", "15:00"),
        "produtos": [
            produto("Baião de dois", "Arroz, feijão verde, queijo coalho e nata", 3290,
                    "PRATO_PRINCIPAL", "photo-1547592180-85f173990554",
                    adicionais=[("Queijo coalho extra", 400), ("Ovo frito", 250)]),
            produto("Carne de sol com macaxeira", "Carne de sol na manteiga de garrafa com macaxeira", 3890,
                    "PRATO_PRINCIPAL", "photo-1529193591184-b1d58069ecdd",
                    adicionais=[("Manteiga de garrafa extra", 300)]),
            produto("Galinha de capoeira", "Galinha de capoeira ao molho, com arroz e pirão", 3590,
                    "PRATO_PRINCIPAL", "photo-1504674900247-0877df9cc836"),
            produto("Caldinho de feijão", "Caldinho de feijão com charque e torresmo", 990,
                    "ENTRADA", "photo-1547592166-23ac45744acd", disponivel=False),
            produto("Cartola", "Banana frita com queijo, açúcar e canela", 1290,
                    "SOBREMESA", "photo-1563805042-7684c019e1cb"),
            produto("Cajuína", "Cajuína gelada, 300 ml", 690,
                    "BEBIDA", "photo-1544145945-f90425340c7e"),
        ],
    },
    {
        "dados": {
            "restauranteNome": "Forno da Serra Pizzaria",
            "restauranteDesc": "Pizzas no forno a lenha para as noites frias de Garanhuns",
            "logradouro": "Avenida Caruaru",
            "numero": "200",
            "bairro": "Heliópolis",
            "cidade": "Garanhuns",
            "estado": "PE",
            "cep": "55295-380",
            "restauranteTelefone": "87900000003",
            "taxaEntrega": 500,
            "pedidoMinimo": 4000,
            "tempoEstimadoMin": 40,
            "tempoEstimadoMax": 60,
            "categoriaRestaurante": "PIZZARIA",
            "urlImagem": foto("photo-1513104890138-7c749659a591"),
        },
        # Só à noite e fechada às segundas: de manhã aparece "Fechado · abre às 18:00".
        "horarios": horarios(TERCA_A_DOMINGO, "18:00", "23:30"),
        "produtos": [
            produto("Pizza Margherita", "Molho de tomate, muçarela e manjericão", 4290,
                    "PIZZA", "photo-1574071318508-1cdbab80d002",
                    adicionais=[("Borda recheada", 800), ("Queijo extra", 500)]),
            produto("Pizza Calabresa", "Calabresa, cebola e azeitonas", 4490,
                    "PIZZA", "photo-1565299624946-b28f40a0ae38",
                    adicionais=[("Borda recheada", 800), ("Queijo extra", 500)]),
            produto("Pizza Sertaneja", "Charque, queijo coalho e cebola roxa", 4990,
                    "PIZZA", "photo-1513104890138-7c749659a591"),
            produto("Pizza Vegetariana", "Abobrinha, berinjela, tomate e muçarela", 4390,
                    "VEGETARIANO", "photo-1565299624946-b28f40a0ae38"),
            produto("Refrigerante 2 L", "Refrigerante de cola, 2 litros", 1290,
                    "BEBIDA", "photo-1544145945-f90425340c7e"),
        ],
    },
    {
        "dados": {
            "restauranteNome": "Bode & Brasa Velho Chico",
            "restauranteDesc": "Bode assado e comida sertaneja na orla de Petrolina",
            "logradouro": "Avenida Cardoso de Sá",
            "numero": "100",
            "bairro": "Centro",
            "cidade": "Petrolina",
            "estado": "PE",
            "cep": "56302-110",
            "restauranteTelefone": "87900000004",
            "taxaEntrega": 500,
            "pedidoMinimo": 3500,
            "tempoEstimadoMin": 35,
            "tempoEstimadoMax": 55,
            "categoriaRestaurante": "COMIDA_REGIONAL",
            "urlImagem": foto("photo-1555939594-58d7cb561ad1"),
        },
        # Aberto o dia todo: segundo restaurante para pedido e para trocar de restaurante na sacola.
        "horarios": horarios(TODOS_OS_DIAS, "07:00", "22:00"),
        "produtos": [
            produto("Bode assado com macaxeira", "Bode assado na brasa com macaxeira e vinagrete", 4590,
                    "PRATO_PRINCIPAL", "photo-1529193591184-b1d58069ecdd",
                    adicionais=[("Pirão", 400), ("Vinagrete extra", 300)]),
            produto("Buchada de bode", "Buchada tradicional com arroz e farinha", 3990,
                    "PRATO_PRINCIPAL", "photo-1547592180-85f173990554"),
            produto("Arrumadinho de charque", "Feijão verde, charque, farofa e vinagrete", 2990,
                    "PRATO_PRINCIPAL", "photo-1504674900247-0877df9cc836"),
            produto("Queijo coalho na brasa", "Espetinhos de queijo coalho com melaço", 1890,
                    "ENTRADA", "photo-1555939594-58d7cb561ad1"),
            produto("Suco de umbu", "Suco natural de umbu, 400 ml", 790,
                    "BEBIDA", "photo-1600271886742-f049cd451bba"),
        ],
    },
]


class Api:
    """Chamadas às APIs publicadas. Sem `aplicar`, as escritas só são mostradas."""

    def __init__(self, token, aplicar):
        self.token = token
        self.aplicar = aplicar

    def ler(self, base_url, caminho):
        return self._chamar(base_url, caminho, "GET")

    def gravar(self, base_url, caminho, metodo, dados, descricao):
        if not self.aplicar:
            print(f"  [simulação] {descricao}")
            return None
        print(f"  {descricao}")
        return self._chamar(base_url, caminho, metodo, dados)

    def _chamar(self, base_url, caminho, metodo, dados=None):
        corpo = json.dumps(dados).encode("utf-8") if dados is not None else None
        cabecalhos = {"Content-Type": "application/json"} if corpo else {}
        if metodo != "GET":
            cabecalhos["Authorization"] = f"Bearer {self.token}"
        for tentativa in range(1, TENTATIVAS + 1):
            requisicao = Request(base_url + caminho, data=corpo, headers=cabecalhos, method=metodo)
            try:
                with urlopen(requisicao, timeout=TIMEOUT_SEGUNDOS) as resposta:
                    return json.load(resposta) if resposta.status != 204 else None
            except HTTPError as erro:
                detalhe = erro.read().decode("utf-8", errors="replace")
                if erro.code not in STATUS_PARA_REPETIR or tentativa == TENTATIVAS:
                    raise RuntimeError(f"{metodo} {base_url}{caminho}: HTTP {erro.code}: {detalhe}") from erro
            except (URLError, TimeoutError) as erro:
                # Sem resposta, uma escrita pode ter sido gravada: rodar o script de novo é seguro.
                if metodo != "GET" or tentativa == TENTATIVAS:
                    raise RuntimeError(f"{metodo} {base_url}{caminho}: {erro}. Rode o script de novo.") from erro
            print(f"    serviço indisponível, nova tentativa em {ESPERA_ENTRE_TENTATIVAS_SEGUNDOS} s...")
            time.sleep(ESPERA_ENTRE_TENTATIVAS_SEGUNDOS)
        return None


def conta_do_token(token):
    """`sub` do JWT, só para avisar quando um restaurante existente é de outra conta."""
    try:
        carga = token.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(carga + "=" * (-len(carga) % 4)))["sub"]
    except (IndexError, KeyError, ValueError):
        sys.exit("DEMO_TOKEN não parece um access token (JWT) da Identidade.")


def garantir_restaurante(api, exemplo, existentes, conta):
    dados = exemplo["dados"]
    nome = dados["restauranteNome"]
    restaurante = existentes.get(nome)
    if restaurante is None:
        restaurante = api.gravar(RESTAURANTES_URL, "/api/restaurantes", "POST", dados,
                                 f"Cadastrar restaurante {nome} ({dados['cidade']})")
    else:
        print(f"Restaurante já existe: {nome} (id {restaurante['restauranteId']})")
        if conta and restaurante["ownerUserId"] != conta:
            raise RuntimeError(f"{nome} já existe e é de outra conta: use o token do dono ou renomeie.")
    if restaurante is None:
        print(f"  [simulação] Gravar {len(exemplo['horarios'])} horários")
        return None

    caminho = f"/api/restaurantes/{restaurante['restauranteId']}/horarios"
    api.gravar(RESTAURANTES_URL, caminho, "PUT", {"horarios": exemplo["horarios"]},
               f"Gravar {len(exemplo['horarios'])} horários")
    return restaurante["restauranteId"]


def garantir_cardapio(api, restaurante_id, produtos):
    existentes = {}
    if restaurante_id is not None:
        lista = api.ler(CARDAPIO_URL, f"/api/restaurantes/{restaurante_id}/cardapio")
        existentes = {item["nome"]: item for item in lista}
    for exemplo in produtos:
        dados = {chave: valor for chave, valor in exemplo.items() if chave != "adicionais"}
        item = existentes.get(exemplo["nome"])
        if item is None and restaurante_id is not None:
            item = api.gravar(CARDAPIO_URL, f"/api/restaurantes/{restaurante_id}/cardapio", "POST", dados,
                              f"Cadastrar produto {exemplo['nome']}")
        elif item is None:
            print(f"  [simulação] Cadastrar produto {exemplo['nome']}")
        garantir_adicionais(api, item, exemplo["adicionais"])


def garantir_adicionais(api, produto_cadastrado, adicionais):
    if produto_cadastrado is None:
        for adicional in adicionais:
            print(f"    [simulação] Cadastrar adicional {adicional['nome']}")
        return
    caminho = f"/api/produtos/{produto_cadastrado['id']}/adicionais"
    existentes = {item["nome"] for item in api.ler(CARDAPIO_URL, caminho)}
    for adicional in adicionais:
        if adicional["nome"] not in existentes:
            api.gravar(CARDAPIO_URL, caminho, "POST", adicional, f"  Cadastrar adicional {adicional['nome']}")


def main():
    aplicar = "--aplicar" in sys.argv[1:]
    token = os.getenv("DEMO_TOKEN", "").strip()
    if aplicar and not token:
        sys.exit("Informe DEMO_TOKEN (token de uma conta LOJA): veja o uso no topo do arquivo.")
    conta = conta_do_token(token) if token else None
    api = Api(token, aplicar)

    print(f"Restaurantes: {RESTAURANTES_URL}\nCardápio: {CARDAPIO_URL}")
    if not aplicar:
        print("Simulação: nada é gravado. Use --aplicar para cadastrar.")
    existentes = {item["restauranteNome"]: item for item in api.ler(RESTAURANTES_URL, "/api/restaurantes")}
    for exemplo in RESTAURANTES:
        restaurante_id = garantir_restaurante(api, exemplo, existentes, conta)
        garantir_cardapio(api, restaurante_id, exemplo["produtos"])
    print("Demonstração pronta." if aplicar else "Fim da simulação.")


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as erro:
        sys.exit(f"Falhou: {erro}")
