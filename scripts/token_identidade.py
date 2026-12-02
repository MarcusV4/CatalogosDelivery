"""Gera um access token da Identidade pelo terminal (Authorization Code + PKCE).

Serve para testar as APIs do Catálogo integradas à Identidade sem passar pelo front
(curl, Postman ou SEED_TOKEN da seed). Usa o mesmo cliente público do navegador
(delivery-app) e um redirect_uri já registrado nele: o código é lido do redirecionamento,
que nunca é seguido. A senha é pedida no terminal e não é gravada em lugar nenhum.

Uso:
    python3 scripts/token_identidade.py [email]

O token sai no stdout (o resto vai para o stderr), então dá para fazer:
    TOKEN=$(python3 scripts/token_identidade.py loja@exemplo.com)

Variáveis opcionais (padrão: staging da Equipe 1):
    IDENTIDADE_URL           emissor do OAuth
    IDENTIDADE_CLIENT_ID     cliente público (delivery-app)
    IDENTIDADE_REDIRECT_URI  callback registrado no cliente
"""

import base64
import getpass
import hashlib
import json
import os
import secrets
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

EMISSOR = os.getenv("IDENTIDADE_URL", "https://identidade-auth-staging.onrender.com").rstrip("/")
CLIENT_ID = os.getenv("IDENTIDADE_CLIENT_ID", "delivery-app")
REDIRECT_URI = os.getenv(
    "IDENTIDADE_REDIRECT_URI", "https://front-delivery-identidade.pages.dev/oauth/callback"
)
# O Render desliga o serviço parado; a primeira chamada pode levar perto de 1 minuto.
TEMPO_LIMITE = 90


class SemRedirecionar(HTTPRedirectHandler):
    """Não segue o redirecionamento para o callback: o código é lido do Location."""

    def redirect_request(self, *args, **kwargs):
        return None


abrir = build_opener(SemRedirecionar).open


def falhar(mensagem):
    print(f"Erro: {mensagem}", file=sys.stderr)
    sys.exit(1)


def requisitar(url, dados=None):
    """Devolve (status, cabeçalhos, corpo) sem lançar exceção para 3xx/4xx/5xx."""
    corpo = urlencode(dados).encode() if dados is not None else None
    cabecalhos = {"Accept": "application/json, text/html"}
    if corpo is not None:
        cabecalhos["Content-Type"] = "application/x-www-form-urlencoded"
    try:
        with abrir(Request(url, data=corpo, headers=cabecalhos), timeout=TEMPO_LIMITE) as resposta:
            return resposta.status, resposta.headers, resposta.read().decode("utf-8", "replace")
    except HTTPError as erro:
        return erro.code, erro.headers, erro.read().decode("utf-8", "replace")
    except (URLError, TimeoutError) as erro:
        falhar(f"não foi possível conectar a {url}: {erro}")


def metadados():
    status, _, corpo = requisitar(f"{EMISSOR}/.well-known/oauth-authorization-server")
    if status != 200:
        falhar(f"metadados OAuth responderam {status}")
    dados = json.loads(corpo)
    if dados.get("issuer", "").rstrip("/") != EMISSOR:
        falhar(f"issuer inesperado: {dados.get('issuer')}")
    return dados


def b64url(dados):
    return base64.urlsafe_b64encode(dados).rstrip(b"=").decode()


def claims(token):
    parte = token.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(parte + "=" * (-len(parte) % 4)))


def main():
    email = sys.argv[1] if len(sys.argv) > 1 else input("E-mail: ").strip()
    senha = getpass.getpass("Senha: ")
    print(f"Conectando a {EMISSOR} (pode demorar se o serviço estiver parado)...", file=sys.stderr)
    endpoints = metadados()

    verifier = b64url(secrets.token_bytes(32))
    challenge = b64url(hashlib.sha256(verifier.encode()).digest())
    state = b64url(secrets.token_bytes(16))
    autorizacao = {
        "response_type": "code",
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }

    # 1. A tela de login confirma que o cliente e o callback são aceitos.
    status, _, corpo = requisitar(f"{endpoints['authorization_endpoint']}?{urlencode(autorizacao)}")
    if status != 200:
        falhar(f"a autorização recusou o cliente ou o callback ({status}): {corpo[:200]}")

    # 2. Envia o formulário de login; o código volta no Location do redirecionamento.
    url_login = urlparse(endpoints["authorization_endpoint"])._replace(path="/v1/oauth/entrar").geturl()
    status, cabecalhos, corpo = requisitar(url_login, {**autorizacao, "email": email, "senha": senha})
    destino = cabecalhos.get("Location") if 300 <= status < 400 else None
    if not destino:
        falhar(f"login recusado ({status}). Confira e-mail e senha. Resposta: {corpo[:200]}")
    parametros = parse_qs(urlparse(destino).query)
    if parametros.get("state", [None])[0] != state:
        falhar("o state devolvido não confere")
    if "code" not in parametros:
        falhar(f"a Identidade não devolveu o código: {parametros.get('error', ['?'])[0]}")

    # 3. Troca o código pelo token, provando a posse do verifier (PKCE).
    status, _, corpo = requisitar(
        endpoints["token_endpoint"],
        {
            "grant_type": "authorization_code",
            "code": parametros["code"][0],
            "redirect_uri": REDIRECT_URI,
            "client_id": CLIENT_ID,
            "code_verifier": verifier,
        },
    )
    if status != 200:
        falhar(f"troca do código recusada ({status}): {corpo[:200]}")
    token = json.loads(corpo)["access_token"]

    c = claims(token)
    minutos = max(0, int((c.get("exp", 0) - time.time()) // 60))
    print(
        f"OK: sub={c.get('sub')} role={c.get('role')} aud={c.get('aud')} "
        f"iss={c.get('iss')} (expira em {minutos} min)",
        file=sys.stderr,
    )
    print(token)


if __name__ == "__main__":
    main()
