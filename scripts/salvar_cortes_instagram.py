"""
Gera o cortes.json (e as capas em cortes/) consumidos pelo bloco
"Últimos cortes" da página inicial.

Entram só os Reels do Instagram da igreja cuja legenda tem a hashtag
#palavradedeus, do mais novo para o mais antigo, até QUANTIDADE.

As capas são baixadas porque o endereço de imagem que o Instagram devolve
expira em poucos dias. O JSON aponta para o arquivo baixado (cortes/<id>.jpg),
que o workflow publica na branch `data` junto com o JSON.

Se nenhum corte for encontrado, nada é escrito — o workflow mantém o
cortes.json anterior no ar em vez de esvaziar o bloco.

Usa a API do Instagram com login do Instagram (graph.instagram.com) e uma
chave de acesso de longa duração em INSTAGRAM_TOKEN.
"""

import json
import os
import sys
import unicodedata

import requests

TOKEN = os.getenv("INSTAGRAM_TOKEN")
API = "https://graph.instagram.com/v22.0"
HASHTAG = "#palavradedeus"
QUANTIDADE = 4
JANELA_BUSCA = 50          # quantos posts recentes são analisados
PASTA_CAPAS = "cortes"
ARQUIVO_SAIDA = "cortes.json"


def normalizar(texto: str) -> str:
    """Sem acentos e sem caixa: #PalavraDeDeus e #palavradedeus contam igual."""
    texto = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in texto if not unicodedata.combining(c)).casefold()


def buscar_posts() -> list[dict]:
    resposta = requests.get(
        f"{API}/me/media",
        params={
            "fields": "id,caption,media_type,media_product_type,thumbnail_url,permalink,timestamp",
            "limit": JANELA_BUSCA,
            "access_token": TOKEN,
        },
        timeout=30,
    )
    if not resposta.ok:
        # A mensagem da API diz se a chave expirou ou foi revogada.
        print(f"Erro da API do Instagram ({resposta.status_code}): {resposta.text}", file=sys.stderr)
        resposta.raise_for_status()
    return resposta.json().get("data", [])


def e_corte(post: dict) -> bool:
    return (
        post.get("media_product_type") == "REELS"
        and bool(post.get("thumbnail_url"))
        and normalizar(HASHTAG) in normalizar(post.get("caption") or "")
    )


def baixar_capa(post: dict) -> str:
    os.makedirs(PASTA_CAPAS, exist_ok=True)
    caminho = f"{PASTA_CAPAS}/{post['id']}.jpg"
    resposta = requests.get(post["thumbnail_url"], timeout=30)
    resposta.raise_for_status()
    with open(caminho, "wb") as arquivo:
        arquivo.write(resposta.content)
    return caminho


def main() -> None:
    if not TOKEN:
        sys.exit("INSTAGRAM_TOKEN não definido.")

    cortes = [p for p in buscar_posts() if e_corte(p)][:QUANTIDADE]
    if not cortes:
        print(f"Nenhum Reel com {HASHTAG} encontrado — mantendo o cortes.json anterior.")
        return

    saida = {
        "cortes": [
            {
                "id": post["id"],
                "legenda": post.get("caption") or "",
                "link": post["permalink"],
                "capa": baixar_capa(post),
                "publicadoEm": post.get("timestamp"),
            }
            for post in cortes
        ]
    }
    with open(ARQUIVO_SAIDA, "w", encoding="utf-8") as arquivo:
        json.dump(saida, arquivo, ensure_ascii=False, indent=2)
    print(f"{len(cortes)} corte(s) salvos em {ARQUIVO_SAIDA}.")


if __name__ == "__main__":
    main()
