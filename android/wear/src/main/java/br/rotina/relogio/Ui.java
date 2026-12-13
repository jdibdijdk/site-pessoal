package br.rotina.relogio;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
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

/** Peças de tela do relógio: cartões com degradê e faixa da cor (como o .tn do site), etiqueta do Foco, círculo de marcar. */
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
        v.setLineSpacing(0f, 1.08f);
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

    private void toque(View v) {
        v.setForeground(new RippleDrawable(ColorStateList.valueOf(Tema.alfa(t.tx, 40)), null, null));
    }

    /** Círculo com o ícone dentro (o "chip" de cada linha). */
    private View chip(String icone, int fundo, int traco, float tamDp, float icoDp) {
        FrameLayout f = new FrameLayout(ctx);
        f.setBackground(forma(fundo, tamDp / 2f));
        ImageView i = ico(icone, icoDp, traco);
        f.addView(i, new FrameLayout.LayoutParams(dp(icoDp), dp(icoDp), Gravity.CENTER));
        f.setLayoutParams(new LinearLayout.LayoutParams(dp(tamDp), dp(tamDp)));
        return f;
    }

    View pilulaFoco(String nome, String corHex, String icone) {
        int fc = Tema.cor(corHex);
        if (fc == 0) fc = 0xFF5B6B85;
        LinearLayout p = new LinearLayout(ctx);
        p.setOrientation(LinearLayout.HORIZONTAL);
        p.setGravity(Gravity.CENTER_VERTICAL);
        p.setBackground(forma(t.focoFundo(fc), 99));
        p.setPadding(dp(6), dp(2), dp(7), dp(2));
        ImageView i = ico(icone.isEmpty() ? "tag" : icone, 10, t.focoTexto(fc));
        p.addView(i, new LinearLayout.LayoutParams(dp(10), dp(10)));
        TextView x = txt(nome, 10, t.focoTexto(fc), true);
        x.setMaxLines(1);
        x.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = dp(4);
        p.addView(x, lp);
        return p;
    }

    ImageView marca(boolean feito, boolean habito) {
        ImageView v = new ImageView(ctx);
        v.setImageBitmap(Icones.marca(dp(24), feito, t.escuro ? 0xFF323949 : 0xFFCDD3DD, t.escuro ? t.ok : t.okd));
        v.setPadding(dp(4), dp(4), dp(4), dp(4));
        v.setContentDescription(feito ? "Desmarcar" : "Marcar como feito");
        v.setLayoutParams(new LinearLayout.LayoutParams(dp(32), dp(32)));
        return v;
    }

    /** Cartão de um item. `aoMarcar` roda ao tocar no círculo; `aoAbrir` ao tocar no resto. */
    View cartao(Modelo.Item it, Runnable aoAbrir, Runnable aoMarcar) {
        FrameLayout raiz = new FrameLayout(ctx);
        raiz.setBackground(forma(t.card, 14));
        GradientDrawable borda = (GradientDrawable) raiz.getBackground();
        borda.setStroke(Math.max(1, dp(1)), t.line);
        raiz.setClipToOutline(true);

        int tn = Tema.cor(it.cor);
        if (it.tipo == Modelo.HABITO && it.feito) tn = t.ok;
        if (tn != 0 && it.tipo != Modelo.RESUMO) {
            View g = new View(ctx);
            int pct = t.degrade(tn);
            GradientDrawable gd = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{Tema.alfa(tn, pct * 255 / 100), Tema.alfa(tn, 0), Tema.alfa(tn, 0)});
            gd.setColors(new int[]{Tema.alfa(tn, pct * 255 / 100), Tema.alfa(tn, 0), Tema.alfa(tn, 0)}, new float[]{0f, .74f, 1f});
            g.setBackground(gd);
            raiz.addView(g, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            View f = new View(ctx);
            f.setBackgroundColor(tn);
            raiz.addView(f, new FrameLayout.LayoutParams(dp(4), ViewGroup.LayoutParams.MATCH_PARENT));
        }

        LinearLayout linha = new LinearLayout(ctx);
        linha.setOrientation(LinearLayout.HORIZONTAL);
        linha.setGravity(Gravity.CENTER_VERTICAL);
        linha.setPadding(dp(it.tipo == Modelo.RESUMO ? 8 : 12), dp(7), dp(6), dp(7));
        raiz.addView(linha, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // esquerda: círculo de marcar (tarefa e hábito) ou o ícone do item
        if (it.tipo == Modelo.TAREFA || it.tipo == Modelo.HABITO) {
            ImageView m = marca(it.feito, it.tipo == Modelo.HABITO);
            if (it.marcavel && aoMarcar != null) m.setOnClickListener(v -> aoMarcar.run());
            else m.setClickable(false);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(32), dp(32));
            lp.rightMargin = dp(4);
            linha.addView(m, lp);
        } else if (it.tipo == Modelo.NOTA) {
            ImageView i = ico(it.icone, 16, t.mut);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(16), dp(16));
            lp.rightMargin = dp(8);
            lp.gravity = Gravity.TOP;
            linha.addView(i, lp);
        } else {
            int fundo, traco;
            if (tn != 0 && it.tipo != Modelo.RESUMO) { fundo = Tema.mix(tn, t.card, t.escuro ? .38f : .28f); traco = t.escuro ? 0xFFFFFFFF : t.ink; }
            else { fundo = t.accs; traco = t.acc; }
            View c = chip(it.icone.isEmpty() ? "calendar" : it.icone, fundo, traco, 26, 15);
            ((LinearLayout.LayoutParams) c.getLayoutParams()).rightMargin = dp(8);
            linha.addView(c);
        }

        LinearLayout col = new LinearLayout(ctx);
        col.setOrientation(LinearLayout.VERTICAL);
        linha.addView(col, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        TextView titulo = txt(it.titulo, 13, t.tx, it.tipo != Modelo.RESUMO);
        titulo.setMaxLines(it.longo || it.tipo == Modelo.TAREFA || it.tipo == Modelo.NOTA ? 3 : 2);
        titulo.setEllipsize(TextUtils.TruncateAt.END);
        titulo.setAlpha(it.feito ? .55f : 1f);
        col.addView(titulo);
        if (!it.meta.isEmpty()) {
            TextView m = txt(it.meta, 11, it.alerta == 2 ? t.atraso : it.alerta == 1 ? t.hoje : t.mut, false);
            m.setMaxLines(2);
            m.setEllipsize(TextUtils.TruncateAt.END);
            m.setAlpha(it.feito ? .55f : 1f);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(1);
            col.addView(m, lp);
        }
        if (it.longo && !it.detalhes.isEmpty()) {
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < it.detalhes.size(); i++) b.append(i > 0 ? "\n" : "").append(it.detalhes.get(i));
            TextView d = txt(b.toString(), 11, t.tx, false);
            d.setMaxLines(12);
            d.setEllipsize(TextUtils.TruncateAt.END);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(3);
            col.addView(d, lp);
        }
        if (!it.foco.isEmpty() && it.tipo != Modelo.RESUMO) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(4);
            col.addView(pilulaFoco(it.foco, it.focoCor, it.focoIcone), lp);
        }

        // direita: círculo de marcar do evento
        if (it.tipo == Modelo.EVENTO && it.marcavel) {
            ImageView m = marca(it.feito, false);
            if (aoMarcar != null) m.setOnClickListener(v -> aoMarcar.run());
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(32), dp(32));
            lp.leftMargin = dp(2);
            linha.addView(m, lp);
        }

        if (aoAbrir != null) { raiz.setOnClickListener(v -> aoAbrir.run()); toque(raiz); }
        raiz.setLayoutParams(lpItem(6));
        return raiz;
    }

    LinearLayout.LayoutParams lpItem(float baixoDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(baixoDp);
        return lp;
    }

    View cabecalho(String texto) {
        TextView v = txt(texto, 10, t.mut, true);
        v.setLetterSpacing(.06f);
        v.setGravity(Gravity.CENTER);
        v.setPadding(0, dp(6), 0, dp(5));
        v.setLayoutParams(lpItem(0));
        return v;
    }

    /** Título da página: ícone, nome, contagem e barra de progresso. */
    View titulo(int pagina, Modelo.Pagina p, String sub2) {
        LinearLayout col = new LinearLayout(ctx);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        LinearLayout lin = new LinearLayout(ctx);
        lin.setOrientation(LinearLayout.HORIZONTAL);
        lin.setGravity(Gravity.CENTER_VERTICAL);
        View c = chip(Modelo.ICONES[pagina], t.accs, t.acc, 26, 15);
        ((LinearLayout.LayoutParams) c.getLayoutParams()).rightMargin = dp(7);
        lin.addView(c);
        lin.addView(txt(p.nome, 16, t.tx, true));
        if (!p.sub.isEmpty()) {
            TextView s = txt(p.sub, 11, t.acc, true);
            s.setBackground(forma(t.accs, 99));
            s.setPadding(dp(8), dp(2), dp(8), dp(2));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.leftMargin = dp(7);
            lin.addView(s, lp);
        }
        col.addView(lin);
        if (sub2 != null && !sub2.isEmpty()) {
            TextView d = txt(sub2, 11, t.mut, false);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.topMargin = dp(4);
            col.addView(d, lp);
        }
        if (p.progresso >= 0) {
            FrameLayout barra = new FrameLayout(ctx);
            barra.setBackground(forma(t.line, 3));
            View f = new View(ctx);
            f.setBackground(forma(t.acc, 3));
            barra.addView(f, new FrameLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(110), dp(5));
            lp.topMargin = dp(7);
            col.addView(barra, lp);
            final int pct = p.progresso;
            barra.post(() -> {
                FrameLayout.LayoutParams q = (FrameLayout.LayoutParams) f.getLayoutParams();
                q.width = Math.max(pct == 0 ? 0 : dp(5), barra.getWidth() * pct / 100);
                f.setLayoutParams(q);
            });
        }
        col.setPadding(0, 0, 0, dp(8));
        col.setLayoutParams(lpItem(0));
        return col;
    }

    View vazio(String texto) {
        TextView v = txt(texto, 12, t.mut, false);
        v.setGravity(Gravity.CENTER);
        v.setPadding(dp(8), dp(16), dp(8), dp(10));
        v.setLayoutParams(lpItem(0));
        return v;
    }

    /** Botão em forma de pílula (Atualizar, Fechar). */
    View botao(String texto, String icone, Runnable acao) {
        LinearLayout b = new LinearLayout(ctx);
        b.setOrientation(LinearLayout.HORIZONTAL);
        b.setGravity(Gravity.CENTER);
        b.setBackground(forma(t.accs, 99));
        b.setPadding(dp(14), dp(8), dp(14), dp(8));
        if (icone != null) {
            LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(14), dp(14));
            ip.rightMargin = dp(6);
            b.addView(ico(icone, 14, t.acc), ip);
        }
        b.addView(txt(texto, 12, t.acc, true));
        b.setOnClickListener(v -> acao.run());
        b.setClipToOutline(true);
        toque(b);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.CENTER_HORIZONTAL;
        lp.topMargin = dp(6);
        b.setLayoutParams(lp);
        return b;
    }

    TextView rodape(String texto) {
        TextView v = txt(texto, 10, t.mut2, false);
        v.setGravity(Gravity.CENTER);
        v.setPadding(0, dp(8), 0, 0);
        v.setLayoutParams(lpItem(0));
        return v;
    }
}
