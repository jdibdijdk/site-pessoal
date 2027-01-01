#!/usr/bin/env python3
"""Prepara os sprites do site a partir das imagens originais (2000x2000, estilo pixel art).

Uso:   python3 sprites/processar.py <pasta-de-saida> nome=arquivo [nome=arquivo ...]
Ex.:   python3 sprites/processar.py sprites jaleco=9.webp ssd=10.webp mochila=5.jpg

Para cada imagem: se o fundo é branco e opaco (JPG), ele vira transparente (só o que se liga às bordas, mais os vãos grandes e
brancos entre as partes do desenho); o contorno perde 3 px para não sobrar a borda clara da compressão; corta a área vazia, centraliza
num quadrado de 128 x 128 (com margem) e grava sprites/<nome>.webp sem perdas. Exige Pillow e numpy.
"""
import sys, os
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

TAM = 128        # lado do sprite pronto, em px (dá para mostrar até 64 px nítido em tela 2x)
MARGEM = 0.04    # espaço em volta do desenho, em fração do lado
BRANCO = 236     # canal mínimo a partir do qual o pixel conta como "fundo branco"
VAO = 246        # idem para vãos brancos entre as partes do desenho
VAO_MIN = 2500   # área mínima de um vão para sair (px, na imagem original)
ROER = 3         # px tirados do contorno do desenho (borda clara da compressão JPG)


def tirar_fundo(im):
    a = np.array(im.convert('RGBA'))
    alfa = a[..., 3]
    if alfa.min() < 250:                       # já tem transparência: só limpa o ruído
        alfa[alfa < 12] = 0
        a[..., 3] = alfa
        return Image.fromarray(a, 'RGBA')
    h, w = alfa.shape
    mn = a[..., :3].min(axis=2)
    cand = mn >= BRANCO
    fundo = np.zeros((h, w), bool)
    fila = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not fundo[y, x]:
                fundo[y, x] = True; fila.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not fundo[y, x]:
                fundo[y, x] = True; fila.append((y, x))
    while fila:
        y, x = fila.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not fundo[ny, nx]:
                fundo[ny, nx] = True; fila.append((ny, nx))
    # vãos brancos entre as partes do desenho (alças, laços): componentes de branco quase puro, grandes, que não tocam a borda
    puro = (mn >= VAO) & ~fundo
    vis = np.zeros((h, w), bool)
    for y0 in range(0, h, 1):
        row = puro[y0]
        if not row.any():
            continue
        for x0 in np.flatnonzero(row & ~vis[y0]):
            comp = [(y0, x0)]; vis[y0, x0] = True; i = 0
            while i < len(comp):
                y, x = comp[i]; i += 1
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and puro[ny, nx] and not vis[ny, nx]:
                        vis[ny, nx] = True; comp.append((ny, nx))
            if len(comp) >= VAO_MIN:
                ys, xs = zip(*comp); fundo[list(ys), list(xs)] = True
    frente = Image.fromarray(((~fundo) * 255).astype(np.uint8), 'L')
    for _ in range(ROER):
        frente = frente.filter(ImageFilter.MinFilter(3))
    a[..., 3] = np.array(frente)
    return Image.fromarray(a, 'RGBA')


def enquadrar(im):
    bb = im.getchannel('A').point(lambda v: 255 if v > 0 else 0).getbbox()
    im = im.crop(bb)
    lado = int(round(max(im.size) * (1 + 2 * MARGEM)))
    tela = Image.new('RGBA', (lado, lado), (0, 0, 0, 0))
    tela.paste(im, ((lado - im.width) // 2, (lado - im.height) // 2))
    return tela.resize((TAM, TAM), Image.LANCZOS)


def main():
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(1)
    saida = sys.argv[1]
    os.makedirs(saida, exist_ok=True)
    for par in sys.argv[2:]:
        nome, arq = par.split('=', 1)
        im = enquadrar(tirar_fundo(Image.open(arq)))
        dest = os.path.join(saida, nome + '.webp')
        im.save(dest, 'WEBP', lossless=True, quality=100, method=6)
        print(nome, os.path.getsize(dest), 'bytes')


if __name__ == '__main__':
    main()
