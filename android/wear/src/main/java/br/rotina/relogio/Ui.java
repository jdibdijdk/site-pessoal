package br.rotina.relogio;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONObject;

/**
 * Peças de tela do relógio, desenhadas como no site: cartões com faixa + degradê da categoria, contador neutro (.count),
 * abas com sublinhado, botão principal na paleta pastel, etiqueta do Foco e círculo de marcar.
 */
final class Ui {
    final Context ctx;
    final Tema t;
    final JSONObject mapa;
    final Typeface reg, semi;
    private final float dens;

    Ui(Context c, Tema t, JSONObject mapa) {
        this.ctx = c;
        this.t = t;
        this.mapa = mapa;
        this.dens = c.getResources().getDisplayMetrics().density;
        this.reg = c.getResources().getFont(R.font.poppins_regular);
        this.semi = c.getResources().getFont(R.font.poppins_semibold);
    }

    int dp(float v) { return Math.round(v * dens); }

    TextView txt(String s, float sp, int cor, boolean negrito) {
        TextView v = new TextView(ctx);
        v.setText(s);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        v.setTextColor(cor);
        v.setTypeface(negrito ? semi : reg);
        v.setIncludeFontPadding(false);
        v.setLineSpacing(0f, 1.06f);
        return v;
    }

    ImageView ico(String nome, float tamDp, int cor) {
        ImageView v = new ImageView(ctx);
        Bitmap b = Icones.icone(mapa, nome == null || nome.isEmpty() ? "calendar" : nome, dp(tamDp), cor);
        if (b != null) v.setImageBitmap(b);
        v.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        return v;
    }

    GradientDrawable forma(int cor, float raioDp) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(cor);
        g.setCornerRadius(dp(raioDp));
        return g;
    }

    /** Cartão com os cantos arredondados também para o que se desenha por cima (degradê, faixa, brilho do toque). */
    private static final class Cartao extends FrameLayout {
        private final Path recorte = new Path();
        private final float raio;
        Cartao(Context c, float raio) { super(c); this.raio = raio; }
        @Override protected void onSizeChanged(int w, int h, int ow, int oh) {
            super.onSizeChanged(w, h, ow, oh);
            recorte.reset();
            recorte.addRoundRect(new RectF(0, 0, w, h), raio, raio, Path.Direction.CW);
        }
        @Override public void draw(Canvas canvas) {
            int n = canvas.save();
            canvas.clipPath(recorte);
            super.draw(canvas);
            canvas.restoreToCount(n);
        }
    }

    private void toque(View v) {
        v.setForeground(new RippleDrawable(ColorStateList.valueOf(Tema.alfa(t.tx, 40)), null, null));
    }

    /** Círculo com o ícone dentro (o "chip" de cada linha). */
    private View chip(String icone, int fundo, int traco, float tamDp, float icoDp) {
        FrameLayout f = new FrameLayout(ctx);
        f.setBackground(forma(fundo, tamDp / 2f));
        f.addView(ico(icone, icoDp, traco), new FrameLayout.LayoutParams(dp(icoDp), dp(icoDp), Gravity.CENTER));
        f.setLayoutParams(new LinearLayout.LayoutParams(dp(tamDp), dp(tamDp)));
        return f;
    }

    /** Contador neutro, igual ao .count do site (fundo suave, borda fina, texto apagado). */
    TextView contador(String s) {
        TextView c = txt(s, 9, t.mut, false);
        GradientDrawable g = forma(t.soft, 99);
        g.setStroke(Math.max(1, dp(1)), t.line);
        c.setBackground(g);
        c.setPadding(dp(5), 0, dp(5), 0);
        return c;
    }

    View pilulaFoco(String nome, String corHex, String icone) {
        int fc = Tema.cor(corHex);
        if (fc == 0) fc = 0xFF5B6B85;
        LinearLayout p = new LinearLayout(ctx);
        p.setOrientation(LinearLayout.HORIZONTAL);
        p.setGravity(Gravity.CENTER_VERTICAL);
        p.setBackground(forma(t.focoFundo(fc), 99));
        p.setPadding(dp(4), dp(1), dp(5), dp(1));
        p.addView(ico(icone.isEmpty() ? "tag" : icone, 9, t.focoTexto(fc)), new LinearLayout.LayoutParams(dp(9), dp(9)));
        TextView x = txt(nome, 8.5f, t.focoTexto(fc), true);
        x.setMaxLines(1);
        x.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(3);
        p.addView(x, lp);
        return p;
    }

    ImageView marca(boolean feito) {
        ImageView v = new ImageView(ctx);
        v.setImageBitmap(Icones.marca(dp(16), feito, t.aro, t.escuro ? t.ok : t.okd));
        v.setPadding(dp(3), dp(3), dp(3), dp(3));
        v.setContentDescription(feito ? "Desmarcar" : "Marcar como feito");
        v.setLayoutParams(new LinearLayout.LayoutParams(dp(22), dp(22)));
        return v;
    }

    private LinearLayout.LayoutParams wrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    /** Cartão de um item. `aoMarcar` roda ao tocar no círculo; `aoAbrir` ao tocar no resto. */
    View cartao(Modelo.Item it, Runnable aoAbrir, Runnable aoMarcar) {
        FrameLayout raiz = new Cartao(ctx, dp(12));
        GradientDrawable borda = forma(t.card, 12);
        borda.setStroke(Math.max(1, dp(1)), t.line);
        raiz.setBackground(borda);

        int tn = Tema.cor(it.cor);
        if (it.tipo == Modelo.HABITO && it.feito) tn = t.ok;
        boolean faixa = tn != 0 && it.tipo != Modelo.RESUMO && it.tipo != Modelo.VER;
        if (faixa) {
            View g = new View(ctx);
            int pct = t.degrade(tn);
            GradientDrawable gd = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{Tema.alfa(tn, pct * 255 / 100), Tema.alfa(tn, 0), Tema.alfa(tn, 0)});
            gd.setColors(new int[]{Tema.alfa(tn, pct * 255 / 100), Tema.alfa(tn, 0), Tema.alfa(tn, 0)}, new float[]{0f, .74f, 1f});
            g.setBackground(gd);
            raiz.addView(g, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            View f = new View(ctx);
            f.setBackgroundColor(tn);
            raiz.addView(f, new FrameLayout.LayoutParams(dp(3), ViewGroup.LayoutParams.MATCH_PARENT));
        }

        LinearLayout linha = new LinearLayout(ctx);
        linha.setOrientation(LinearLayout.HORIZONTAL);
        linha.setGravity(it.longo ? Gravity.TOP : Gravity.CENTER_VERTICAL);
        linha.setPadding(dp(faixa ? 8 : 6), dp(3), dp(4), dp(3));
        raiz.addView(linha, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // esquerda: círculo de marcar (tarefa, hábito, coisa a ver) ou o ícone do item
        if (it.tipo == Modelo.TAREFA || it.tipo == Modelo.HABITO || it.tipo == Modelo.VER) {
            ImageView m = marca(it.feito);
            if (it.marcavel && aoMarcar != null) m.setOnClickListener(v -> aoMarcar.run());
            else m.setClickable(false);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(22), dp(22));
            lp.rightMargin = dp(3);
            linha.addView(m, lp);
        } else if (it.tipo == Modelo.NOTA) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(14), dp(14));
            lp.rightMargin = dp(6);
            lp.gravity = Gravity.TOP;
            linha.addView(ico(it.icone, 14, t.mut), lp);
        } else {
            int fundo, traco;
            if (tn != 0 && it.tipo != Modelo.RESUMO) { fundo = Tema.mix(tn, t.card, t.escuro ? .38f : .28f); traco = t.escuro ? 0xFFFFFFFF : t.ink; }
            else { fundo = t.soft; traco = t.mut; }
            View c = chip(it.icone.isEmpty() ? "calendar" : it.icone, fundo, traco, 18, 11);
            LinearLayout.LayoutParams lp = (LinearLayout.LayoutParams) c.getLayoutParams();
            lp.rightMargin = dp(5);
            if (it.longo) lp.gravity = Gravity.TOP;
            linha.addView(c);
        }

        LinearLayout col = new LinearLayout(ctx);
        col.setOrientation(LinearLayout.VERTICAL);
        linha.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView titulo = txt(it.titulo, 11.5f, t.tx, it.tipo != Modelo.RESUMO);
        titulo.setMaxLines(it.longo || it.tipo == Modelo.NOTA ? 3 : 2);
        titulo.setEllipsize(TextUtils.TruncateAt.END);
        titulo.setAlpha(it.feito ? .55f : 1f);
        col.addView(titulo);
        if (!it.meta.isEmpty()) {
            TextView m = txt(it.meta, 9.5f, it.alerta == 2 ? t.atraso : it.alerta == 1 ? t.hoje : t.mut, false);
            m.setMaxLines(2);
            m.setEllipsize(TextUtils.TruncateAt.END);
            m.setAlpha(it.feito ? .55f : 1f);
            LinearLayout.LayoutParams lp = wrap();
            lp.topMargin = dp(1);
            col.addView(m, lp);
        }
        if (it.longo && !it.detalhes.isEmpty()) {
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < it.detalhes.size(); i++) b.append(i > 0 ? "\n" : "").append(it.detalhes.get(i));
            TextView d = txt(b.toString(), 9.5f, t.tx, false);
            d.setMaxLines(12);
            d.setEllipsize(TextUtils.TruncateAt.END);
            LinearLayout.LayoutParams lp = wrap();
            lp.topMargin = dp(2);
            col.addView(d, lp);
        }
        if (!it.foco.isEmpty() && it.tipo != Modelo.RESUMO) {
            LinearLayout.LayoutParams lp = wrap();
            lp.topMargin = dp(2);
            col.addView(pilulaFoco(it.foco, it.focoCor, it.focoIcone), lp);
        }

        // direita: valor da conta, ou círculo de marcar do evento
        if (!it.direita.isEmpty()) {
            TextView v = txt(it.direita, 10.5f, t.tx, true);
            LinearLayout.LayoutParams lp = wrap();
            lp.leftMargin = dp(3);
            lp.rightMargin = dp(3);
            linha.addView(v, lp);
        }
        if (it.tipo == Modelo.EVENTO && it.marcavel) {
            ImageView m = marca(it.feito);
            if (aoMarcar != null) m.setOnClickListener(v -> aoMarcar.run());
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(22), dp(22));
            lp.leftMargin = dp(2);
            if (it.longo) lp.gravity = Gravity.TOP;
            linha.addView(m, lp);
        }

        if (aoAbrir != null) { raiz.setOnClickListener(v -> aoAbrir.run()); toque(raiz); }
        raiz.setLayoutParams(lpItem(3));
        return raiz;
    }

    LinearLayout.LayoutParams lpItem(float baixoDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(baixoDp);
        return lp;
    }

    /** Título de um grupo: nome apagado (vermelho em Atrasadas) e o contador neutro, como "Atrasadas 1" no site. */
    View cabecalho(Modelo.Item it) {
        LinearLayout r = new LinearLayout(ctx);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.CENTER);
        r.setPadding(0, dp(2), 0, dp(3));
        r.addView(txt(it.titulo, 10, it.alerta == 2 ? t.atraso : t.mut, true));
        if (it.cont >= 0) {
            LinearLayout.LayoutParams lp = wrap();
            lp.leftMargin = dp(5);
            r.addView(contador(String.valueOf(it.cont)), lp);
        }
        r.setLayoutParams(lpItem(0));
        return r;
    }

    /** Título da página: texto simples, contador neutro, linha de apoio e barra de progresso. */
    View titulo(int pagina, Modelo.Pagina p, String sub2) {
        LinearLayout col = new LinearLayout(ctx);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        LinearLayout lin = new LinearLayout(ctx);
        lin.setOrientation(LinearLayout.HORIZONTAL);
        lin.setGravity(Gravity.CENTER);
        lin.addView(txt(p.nome, 14, t.tx, true));
        if (!p.sub.isEmpty()) {
            LinearLayout.LayoutParams lp = wrap();
            lp.leftMargin = dp(6);
            lin.addView(contador(p.sub), lp);
        }
        col.addView(lin);
        String apoio = sub2 != null && !sub2.isEmpty() ? sub2 : p.nota;
        if (apoio != null && !apoio.isEmpty()) {
            LinearLayout.LayoutParams lp = wrap();
            lp.topMargin = dp(1);
            lp.gravity = Gravity.CENTER_HORIZONTAL;
            col.addView(txt(apoio, 9.5f, t.mut, false), lp);
        }
        if (p.progresso >= 0) {
            FrameLayout barra = new FrameLayout(ctx);
            barra.setBackground(forma(t.line, 3));
            View f = new View(ctx);
            f.setBackground(forma(t.accf, 3));
            barra.addView(f, new FrameLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(88), dp(3));
            lp.topMargin = dp(4);
            lp.gravity = Gravity.CENTER_HORIZONTAL;
            col.addView(barra, lp);
            final int pct = p.progresso;
            barra.post(() -> {
                FrameLayout.LayoutParams q = (FrameLayout.LayoutParams) f.getLayoutParams();
                q.width = Math.max(pct == 0 ? 0 : dp(4), barra.getWidth() * pct / 100);
                f.setLayoutParams(q);
            });
        }
        col.setPadding(0, 0, 0, dp(4));
        col.setLayoutParams(lpItem(0));
        return col;
    }

    /** Abas de texto com sublinhado na cor de destaque (A fazer | Coisas a ver). */
    View abas(String[] nomes, int sel, java.util.function.IntConsumer aoTrocar) {
        LinearLayout r = new LinearLayout(ctx);
        r.setOrientation(LinearLayout.HORIZONTAL);
        r.setGravity(Gravity.CENTER);
        for (int i = 0; i < nomes.length; i++) {
            final int n = i;
            boolean on = i == sel;
            LinearLayout c = new LinearLayout(ctx);
            c.setOrientation(LinearLayout.VERTICAL);
            c.setGravity(Gravity.CENTER_HORIZONTAL);
            c.setPadding(dp(2), dp(2), dp(2), 0);
            TextView tx = txt(nomes[i], 10, on ? t.tx : t.mut, on);
            tx.setGravity(Gravity.CENTER);
            tx.setMaxLines(1);
            tx.setEllipsize(TextUtils.TruncateAt.END);
            c.addView(tx, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            View u = new View(ctx);
            u.setBackground(forma(on ? t.acc : Tema.alfa(t.acc, 0), 2));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(2));
            lp.topMargin = dp(3);
            c.addView(u, lp);
            c.setOnClickListener(v -> { if (n != sel) aoTrocar.accept(n); });
            r.addView(c, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, nomes[i].length() + 2));
        }
        r.setPadding(0, 0, 0, dp(3));
        r.setLayoutParams(lpItem(0));
        return r;
    }

    View vazio(String texto) {
        TextView v = txt(texto, 11, t.mut, false);
        v.setGravity(Gravity.CENTER);
        v.setPadding(dp(8), dp(12), dp(8), dp(8));
        v.setLayoutParams(lpItem(0));
        return v;
    }

    /** Botão do site: o principal na paleta pastel (fundo, borda e texto), o comum com borda fina. */
    View botao(String texto, String icone, boolean principal, Runnable acao) {
        LinearLayout b = new LinearLayout(ctx);
        b.setOrientation(LinearLayout.HORIZONTAL);
        b.setGravity(Gravity.CENTER);
        GradientDrawable g = forma(principal ? t.pbg : t.card, 99);
        g.setStroke(Math.max(1, dp(1)), principal ? t.pbd : t.line3);
        b.setBackground(g);
        b.setPadding(dp(11), dp(4), dp(11), dp(4));
        int cor = principal ? t.pfg : t.tx;
        if (icone != null) {
            LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(11), dp(11));
            ip.rightMargin = dp(4);
            b.addView(ico(icone, 11, cor), ip);
        }
        b.addView(txt(texto, 10.5f, cor, principal));
        b.setOnClickListener(v -> acao.run());
        b.setClipToOutline(true);
        toque(b);
        LinearLayout.LayoutParams lp = wrap();
        lp.gravity = Gravity.CENTER_HORIZONTAL;
        lp.topMargin = dp(4);
        b.setLayoutParams(lp);
        return b;
    }

    TextView rodape(String texto) {
        TextView v = txt(texto, 9, t.mut2, false);
        v.setGravity(Gravity.CENTER);
        v.setPadding(0, dp(4), 0, 0);
        v.setLayoutParams(lpItem(0));
        return v;
    }
}
