package br.rotina.relogio;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.Html;
import android.view.Gravity;
import android.view.GestureDetector;
import android.view.HapticFeedbackConstants;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * App do relógio: seis páginas (Hoje, Tarefas, Datas, Hábitos, Notas, Finanças) com as mesmas cores, fonte e degradê do site.
 * Arrastar para os lados troca de página; o aro/coroa rola a lista; tocar num cartão abre os detalhes.
 */
public class MainActivity extends Activity {
    private static final long ATUALIZA_A_CADA = 90_000;

    private final Handler h = new Handler(Looper.getMainLooper());
    private FrameLayout raiz;
    private ScrollView rolagem;
    private Ui ui;
    private Tema tema;
    private JSONObject snap;
    private int pagina = Modelo.HOJE, abaTarefas;
    private boolean redonda, baixando, aberta, detalheAberto, refazer, primeira = true;
    private GestureDetector gestos;
    private final Runnable ciclo = new Runnable() {
        @Override public void run() {
            atualizar();
            h.postDelayed(this, ATUALIZA_A_CADA);
        }
    };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        redonda = getResources().getConfiguration().isScreenRound();
        raiz = new FrameLayout(this);
        raiz.setFocusable(true);
        raiz.setFocusableInTouchMode(true);
        setContentView(raiz);
        gestos = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onFling(MotionEvent a, MotionEvent c, float vx, float vy) {
                if (a == null || c == null) return false;
                float dx = c.getX() - a.getX(), dy = c.getY() - a.getY();
                if (Math.abs(dx) < dp(50) || Math.abs(dx) < Math.abs(dy) * 1.6f || Math.abs(vx) < Math.abs(vy)) return false;
                final boolean dir = dx > 0;
                h.post(() -> {
                    if (detalheAberto) { if (dir) fecharDetalhe(); }
                    else if (!dir && pagina < Modelo.NOMES.length - 1) irPara(pagina + 1);
                    else if (dir && pagina > Modelo.HOJE) irPara(pagina - 1);
                    else if (dir) finish();
                });
                return true;
            }
        });
        snap = Dados.cache(this);
        render();
    }

    @Override protected void onResume() {
        super.onResume();
        aberta = true;
        if (System.currentTimeMillis() - Dados.baixadoEm(this) > 30_000) atualizar();
        else if (primeira) render();
        primeira = false;
        h.removeCallbacks(ciclo);
        h.postDelayed(ciclo, ATUALIZA_A_CADA);
        raiz.requestFocus();
    }

    @Override protected void onPause() {
        super.onPause();
        aberta = false;
        h.removeCallbacks(ciclo);
    }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    /* ---------------- dados ---------------- */

    private void atualizar() {
        if (baixando) return;
        baixando = true;
        new Thread(() -> {
            boolean ok = Dados.baixar(getApplicationContext());
            h.post(() -> {
                baixando = false;
                if (!aberta && !ok) return;
                snap = Dados.cache(this);
                if (detalheAberto) refazer = true; else render();
            });
        }).start();
        if (snap == null) render(); // mostra "Baixando…" na primeira vez
    }

    private Modelo.Marcas marcas() { return Modelo.Marcas.de(Dados.ops(this), System.currentTimeMillis()); }

    private void marcar(Modelo.Item it, View origem) {
        JSONObject op = new JSONObject();
        try {
            if (it.tipo == Modelo.TAREFA) { op.put("t", "task").put("id", it.id).put("v", !it.feito); }
            else if (it.tipo == Modelo.EVENTO) { op.put("t", "ev").put("a", it.atividade).put("k", it.chave).put("v", !it.feito); }
            else if (it.tipo == Modelo.HABITO) { op.put("t", "hb").put("id", it.id).put("d", it.dia).put("v", !it.feito); }
            else if (it.tipo == Modelo.VER) { op.put("t", "ver").put("id", it.id).put("v", !it.feito); }
            else return;
        } catch (Exception e) { return; }
        Dados.marcar(this, op);
        (origem != null ? origem : raiz).performHapticFeedback(HapticFeedbackConstants.CONFIRM);
        new Thread(() -> Dados.enviar(getApplicationContext())).start();
        render();
    }

    /* ---------------- tela ---------------- */

    private void irPara(int n) {
        pagina = n;
        raiz.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        render(0);
    }

    private void render() {
        render(rolagem != null ? rolagem.getScrollY() : 0);
    }

    private void render(int y) {
        refazer = false;
        detalheAberto = false;
        detalhe = null;
        tema = Tema.de(snap);
        JSONObject mapa = snap != null ? snap.optJSONObject("ic") : null;
        ui = new Ui(this, tema, mapa);
        getWindow().setBackgroundDrawable(new ColorDrawable(tema.bg));
        raiz.setBackgroundColor(tema.bg);
        raiz.removeAllViews();

        int w = getResources().getDisplayMetrics().widthPixels, hh = getResources().getDisplayMetrics().heightPixels;
        int lado = redonda ? Math.round(w * .055f) : dp(6);
        int topo = redonda ? Math.round(hh * .095f) : dp(6);
        int fundo = redonda ? Math.round(hh * .27f) : dp(48);

        rolagem = new ScrollView(this) {
            @Override public boolean onGenericMotionEvent(MotionEvent e) { return girar(e) || super.onGenericMotionEvent(e); }
        };
        rolagem.setVerticalScrollBarEnabled(false);
        rolagem.setOverScrollMode(View.OVER_SCROLL_NEVER);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setPadding(lado, topo, lado, fundo);
        rolagem.addView(col, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        raiz.addView(rolagem, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        if (snap == null) vazioInicial(col);
        else conteudo(col, y);

        raiz.addView(escurecer(true), new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(redonda ? 22 : 8), Gravity.TOP));
        raiz.addView(escurecer(false), new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(redonda ? 62 : 50), Gravity.BOTTOM));
        raiz.addView(faixa(), faixaParams());
        raiz.requestFocus();
    }

    private View escurecer(boolean cima) {
        View v = new View(this);
        // embaixo fica sólido atrás dos ícones de página e só depois esmaece, para o texto não aparecer por trás deles
        int[] cores = cima ? new int[]{tema.bg, Tema.alfa(tema.bg, 0)} : new int[]{tema.bg, tema.bg, Tema.alfa(tema.bg, 0)};
        GradientDrawable g = new GradientDrawable(cima ? GradientDrawable.Orientation.TOP_BOTTOM : GradientDrawable.Orientation.BOTTOM_TOP, cores);
        if (!cima) g.setColors(cores, new float[]{0f, .62f, 1f});
        v.setBackground(g);
        v.setClickable(false);
        return v;
    }

    private FrameLayout.LayoutParams faixaParams() {
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        lp.bottomMargin = dp(redonda ? 17 : 4);
        return lp;
    }

    /** Fileira de ícones no rodapé: a página atual fica em destaque com o sublinhado do site, sem círculo colorido. */
    private View faixa() {
        LinearLayout f = new LinearLayout(this);
        f.setOrientation(LinearLayout.HORIZONTAL);
        f.setGravity(Gravity.CENTER);
        for (int i = 0; i < Modelo.NOMES.length; i++) {
            final int n = i;
            boolean on = i == pagina;
            LinearLayout c = new LinearLayout(this);
            c.setOrientation(LinearLayout.VERTICAL);
            c.setGravity(Gravity.CENTER_HORIZONTAL);
            c.addView(ui.ico(Modelo.ICONES[i], 13, on ? tema.tx : tema.mut2), new LinearLayout.LayoutParams(dp(13), dp(13)));
            View u = new View(this);
            u.setBackground(ui.forma(on ? tema.acc : Color.TRANSPARENT, 2));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(13), dp(2));
            lp.topMargin = dp(3);
            c.addView(u, lp);
            c.setPadding(dp(4), dp(4), dp(4), dp(2));
            c.setContentDescription(Modelo.NOMES[i]);
            c.setOnClickListener(v -> { if (n != pagina) irPara(n); });
            f.addView(c, new LinearLayout.LayoutParams(dp(21), ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        return f;
    }

    private void vazioInicial(LinearLayout col) {
        TextView t = ui.txt(baixando ? "Baixando…" : "Sem dados ainda", 15, tema.tx, true);
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(20), 0, dp(4));
        col.addView(t, ui.lpItem(0));
        String erro = Dados.erro(this);
        col.addView(ui.vazio(baixando ? "Buscando a agenda no site da Rotina."
                : "Abra a Rotina no celular com o Firebase conectado para enviar a agenda."
                + (erro.isEmpty() ? "" : "\n\n(" + erro + ")")));
        if (!baixando) col.addView(ui.botao("Tentar de novo", "refresh", true, this::atualizar));
    }

    private void conteudo(LinearLayout col, int y) {
        Modelo.Marcas m = marcas();
        Modelo.Pagina p = Modelo.pagina(pagina, snap, m, abaTarefas);
        col.addView(ui.titulo(pagina, p, pagina == Modelo.HOJE ? Modelo.diaLongo(Modelo.hoje()) : null));
        if (p.abas != null) col.addView(ui.abas(p.abas, p.aba, n -> { abaTarefas = n; render(0); }));
        if (p.itens.isEmpty()) col.addView(ui.vazio(p.vazio));
        View alvo = null;
        for (int i = 0; i < p.itens.size(); i++) {
            final Modelo.Item it = p.itens.get(i);
            View v;
            if (it.tipo == Modelo.CABECALHO) {
                v = ui.cabecalho(it);
            } else if (it.tipo == Modelo.RESUMO) {
                v = ui.cartao(it, () -> { if (it.destino >= 0) irPara(it.destino); }, null);
            } else {
                final View[] ref = new View[1];
                Runnable abrir = it.temDetalhe() ? () -> detalhe(it) : null;
                Runnable marcar = it.marcavel ? () -> marcar(it, ref[0]) : null;
                v = ui.cartao(it, abrir, marcar);
                ref[0] = v;
            }
            col.addView(v);
            if (i == p.rolarPara) alvo = v;
        }
        col.addView(ui.rodape(rodapeTexto()));
        col.addView(ui.botao(baixando ? "Atualizando…" : "Atualizar", "refresh", false, this::atualizar));
        final View alvoF = alvo;
        final int yF = y;
        rolagem.post(() -> {
            if (yF > 0) rolagem.scrollTo(0, yF);
            else if (alvoF != null && pagina == Modelo.HOJE && p.rolarPara > 0) rolagem.scrollTo(0, Math.max(0, alvoF.getTop() - dp(34)));
        });
    }

    private String rodapeTexto() {
        long t = Dados.baixadoEm(this);
        String s = t == 0 ? "" : "Atualizado " + haQuanto(System.currentTimeMillis() - t);
        if (Dados.pendente(this)) s += (s.isEmpty() ? "" : "\n") + "Marcações aguardando envio";
        else if (!Dados.erro(this).isEmpty()) s += (s.isEmpty() ? "" : "\n") + "Sem conexão agora";
        return s;
    }

    private static String haQuanto(long ms) {
        long min = ms / 60000;
        if (min < 1) return "agora";
        if (min < 60) return "há " + min + " min";
        long h = min / 60;
        return h < 24 ? "há " + h + " h" : "há " + (h / 24) + " d";
    }

    /* ---------------- aro / coroa ---------------- */

    private boolean girar(MotionEvent e) {
        if (e.getAction() == MotionEvent.ACTION_SCROLL && e.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER)) {
            float d = -e.getAxisValue(MotionEvent.AXIS_SCROLL) * ViewConfiguration.get(this).getScaledVerticalScrollFactor();
            View alvo = detalheAberto && detalhe != null ? detalhe : rolagem;
            if (alvo != null) alvo.scrollBy(0, Math.round(d));
            return true;
        }
        return false;
    }

    @Override public boolean onGenericMotionEvent(MotionEvent e) { return girar(e) || super.onGenericMotionEvent(e); }

    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        gestos.onTouchEvent(e);
        return super.dispatchTouchEvent(e);
    }

    @Override public void onBackPressed() {
        if (detalheAberto) fecharDetalhe(); else super.onBackPressed();
    }

    /* ---------------- detalhe ---------------- */

    private ScrollView detalhe;

    private void detalhe(Modelo.Item it) {
        if (detalheAberto) return;
        detalheAberto = true;
        int w = getResources().getDisplayMetrics().widthPixels, hh = getResources().getDisplayMetrics().heightPixels;
        int lado = redonda ? Math.round(w * .11f) : dp(10);
        ScrollView sv = new ScrollView(this) {
            @Override public boolean onGenericMotionEvent(MotionEvent e) { return girar(e) || super.onGenericMotionEvent(e); }
        };
        sv.setBackgroundColor(tema.bg);
        sv.setVerticalScrollBarEnabled(false);
        sv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(lado, redonda ? Math.round(hh * .14f) : dp(10), lado, redonda ? Math.round(hh * .2f) : dp(20));
        sv.addView(col, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        JSONObject x = it.bruto;
        int tn = Tema.cor(it.cor);
        if (tn != 0) {
            View faixa = new View(this);
            faixa.setBackground(ui.forma(tn, 3));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(36), dp(4));
            lp.bottomMargin = dp(8);
            lp.gravity = Gravity.CENTER_HORIZONTAL;
            col.addView(faixa, lp);
        }
        TextView t = ui.txt(it.titulo, 13.5f, tema.tx, true);
        t.setGravity(Gravity.CENTER);
        col.addView(t, ui.lpItem(2));
        if (!it.meta.isEmpty()) {
            TextView m = ui.txt(it.meta, 10.5f, it.alerta == 2 ? tema.atraso : tema.mut, false);
            m.setGravity(Gravity.CENTER);
            col.addView(m, ui.lpItem(5));
        }
        if (!it.foco.isEmpty()) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.gravity = Gravity.CENTER_HORIZONTAL;
            lp.bottomMargin = dp(6);
            col.addView(ui.pilulaFoco(it.foco, it.focoCor, it.focoIcone), lp);
        }

        JSONArray f = x != null ? x.optJSONArray("f") : null;
        for (int i = 0; f != null && i < f.length(); i++) {
            JSONArray q = f.optJSONArray(i);
            if (q == null || q.optString(2).isEmpty()) continue;
            LinearLayout lin = new LinearLayout(this);
            lin.setOrientation(LinearLayout.HORIZONTAL);
            lin.setGravity(Gravity.TOP);
            LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(13), dp(13));
            ip.topMargin = dp(2);
            ip.rightMargin = dp(7);
            lin.addView(ui.ico(q.optString(0), 13, tema.mut), ip);
            LinearLayout tx = new LinearLayout(this);
            tx.setOrientation(LinearLayout.VERTICAL);
            tx.addView(ui.txt(q.optString(1), 9.5f, tema.mut, false));
            TextView v = ui.txt(q.optString(2), 11.5f, tema.tx, false);
            tx.addView(v);
            lin.addView(tx, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            col.addView(lin, ui.lpItem(5));
        }

        final TextView corpo = ui.txt("", 11.5f, tema.tx, false);
        corpo.setLineSpacing(0f, 1.15f);
        String html = x != null ? x.optString("h") : "";
        if (it.tipo == Modelo.NOTA) html = x != null ? x.optString("s") : "";
        if (!html.isEmpty()) {
            corpo.setText(Html.fromHtml(html, Html.FROM_HTML_MODE_COMPACT));
            LinearLayout.LayoutParams lp = ui.lpItem(8);
            lp.topMargin = dp(4);
            col.addView(corpo, lp);
        }
        if (it.tipo == Modelo.NOTA && !it.id.isEmpty()) {
            if (html.isEmpty()) {
                corpo.setText("Carregando a nota…");
                corpo.setTextColor(tema.mut);
                LinearLayout.LayoutParams lp = ui.lpItem(8);
                lp.topMargin = dp(4);
                col.addView(corpo, lp);
            }
            final String id = it.id;
            new Thread(() -> {
                final String completa = Dados.baixarNota(id);
                h.post(() -> {
                    if (!detalheAberto || detalhe != sv) return;
                    if (completa != null && !completa.isEmpty()) {
                        corpo.setTextColor(tema.tx);
                        corpo.setText(Html.fromHtml(completa, Html.FROM_HTML_MODE_COMPACT));
                    } else if (corpo.getParent() != null && corpo.getText().toString().startsWith("Carregando")) {
                        corpo.setText("A nota completa ainda não foi enviada pelo site. Abra a Rotina no celular para sincronizar.");
                    }
                });
            }).start();
        }

        if (it.marcavel) {
            col.addView(ui.botao(it.feito ? "Desmarcar" : "Marcar como feito", "check", true, () -> {
                fecharDetalhe();
                marcar(it, null);
            }));
        }
        col.addView(ui.botao("Fechar", null, false, this::fecharDetalhe));

        detalhe = sv;
        raiz.addView(sv, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        raiz.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
    }

    private void fecharDetalhe() {
        if (!detalheAberto) return;
        detalheAberto = false;
        if (detalhe != null) { raiz.removeView(detalhe); detalhe = null; }
        if (refazer) render();
        raiz.requestFocus();
    }
}
