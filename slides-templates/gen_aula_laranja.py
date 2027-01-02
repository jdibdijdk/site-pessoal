#!/usr/bin/env python3
"""Gera slides-templates/aula-laranja.pptx: o tema e os layouts do modelo "Aula Laranja" (do Claude, habilidade Criador de Aulas)
sem nenhum slide. O site ("Criar slides desta nota") abre este arquivo, acrescenta os slides da nota e devolve o .pptx.

Uso:  python3 -I gen_aula_laranja.py modelo_aula_laranja.pptx slides-templates/aula-laranja.pptx

Tira do modelo: os slides de exemplo, as figuras deles, a miniatura, as configurações de impressora e os três layouts do atlas do corpo
(7.3.1, 7.3.2 e 7.3.3), que pesam muito e não servem para notas. Tudo o mais fica: cores, fontes (Roboto Condensed Black e Averia),
slide mestre e os demais layouts do menu "Layout".
"""
import re, sys, zipfile

ATLAS = ("7.3.1. ", "7.3.2. ", "7.3.3. ")  # nomes de layout que saem


def main(origem, destino):
    z = zipfile.ZipFile(origem)
    dados = {i.filename: z.read(i.filename) for i in z.infolist()}
    # layouts que saem, pelo nome que aparece no menu
    sai = set()
    for nome, b in dados.items():
        m = re.fullmatch(r"ppt/slideLayouts/slideLayout(\d+)\.xml", nome)
        if m:
            t = re.search(rb'<p:cSld name="([^"]*)"', b).group(1).decode("utf-8")
            if t.startswith(ATLAS):
                sai.add(int(m.group(1)))
    assert len(sai) == 3, sai
    for k in list(dados):
        if re.match(r"ppt/(slides|media|printerSettings|notesSlides)/", k) or k == "docProps/thumbnail.jpeg":
            del dados[k]
        m = re.fullmatch(r"ppt/slideLayouts/(_rels/)?slideLayout(\d+)\.xml(\.rels)?", k)
        if m and int(m.group(2)) in sai:
            dados.pop(k, None)
    # slide mestre: tira os layouts removidos (relações e lista)
    rels = dados["ppt/slideMasters/_rels/slideMaster1.xml.rels"].decode("utf-8")
    ids = set()
    for n in sai:
        m = re.search(r'<Relationship Id="(rId\d+)"[^>]*slideLayouts/slideLayout%d\.xml"/>' % n, rels)
        ids.add(m.group(1))
        rels = rels.replace(m.group(0), "")
    dados["ppt/slideMasters/_rels/slideMaster1.xml.rels"] = rels.encode("utf-8")
    mestre = dados["ppt/slideMasters/slideMaster1.xml"].decode("utf-8")
    for i in ids:
        mestre, n = re.subn(r'<p:sldLayoutId [^>]*r:id="%s"/>' % i, "", mestre)
        assert n == 1, i
    dados["ppt/slideMasters/slideMaster1.xml"] = mestre.encode("utf-8")
    # pacote: tipos de conteúdo, relações e apresentação sem slides
    ct = dados["[Content_Types].xml"].decode("utf-8")
    ct = re.sub(r'<Override PartName="/ppt/slides/[^>]*/>', "", ct)
    for n in sai:
        ct = ct.replace('<Override PartName="/ppt/slideLayouts/slideLayout%d.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>' % n, "")
    ct = re.sub(r'<Default Extension="(bin|jpeg|png)"[^>]*/>', "", ct)
    dados["[Content_Types].xml"] = ct.encode("utf-8")
    pr = dados["ppt/_rels/presentation.xml.rels"].decode("utf-8")
    pr = re.sub(r'<Relationship Id="rId\d+" Type="[^"]*/(slide|printerSettings)" Target="[^"]*"/>', "", pr)
    dados["ppt/_rels/presentation.xml.rels"] = pr.encode("utf-8")
    ap = dados["ppt/presentation.xml"].decode("utf-8")
    ap = re.sub(r"<p:sldIdLst>.*?</p:sldIdLst>", "<p:sldIdLst/>", ap, flags=re.S)
    ap = ap.replace(' type="screen4x3"', "")  # 720 x 405 pt é 16:9
    dados["ppt/presentation.xml"] = ap.encode("utf-8")
    rr = dados["_rels/.rels"].decode("utf-8")
    rr = re.sub(r'<Relationship Id="rId\d+" Type="[^"]*/thumbnail" Target="[^"]*"/>', "", rr)
    dados["_rels/.rels"] = rr.encode("utf-8")
    cp = dados["docProps/core.xml"].decode("utf-8")
    cp = re.sub(r"<dc:description>[^<]*</dc:description>", "<dc:description/>", cp)
    cp = re.sub(r"<cp:lastModifiedBy>[^<]*</cp:lastModifiedBy>", "<cp:lastModifiedBy/>", cp)
    dados["docProps/core.xml"] = cp.encode("utf-8")
    # escreve sempre igual (mesma ordem e mesma data), para o arquivo só mudar quando o modelo mudar
    ordem = ["[Content_Types].xml"] + sorted(k for k in dados if k != "[Content_Types].xml")
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as out:
        for k in ordem:
            zi = zipfile.ZipInfo(k, (1980, 1, 1, 0, 0, 0))
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = 0o644 << 16
            out.writestr(zi, dados[k])
    print(destino, len(ordem), "partes")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
