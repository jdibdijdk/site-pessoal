package br.rotina.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Base dos seis widgets: desenha na hora com a última cópia e depois busca o resumo novo. */
public abstract class BaseWidget extends AppWidgetProvider {
    static final String ATUALIZAR = "br.rotina.widgets.ATUALIZAR";
    static final Class<?>[] TODOS = {HojeWidget.class, SemanaWidget.class, TarefasWidget.class, HabitosWidget.class, NotasWidget.class, FinWidget.class};
    private static final int[] LINHA = {R.id.r0, R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5, R.id.r6, R.id.r7, R.id.r8, R.id.r9};
    private static final int[] CONTEUDO = {R.id.r0l, R.id.r1l, R.id.r2l, R.id.r3l, R.id.r4l, R.id.r5l, R.id.r6l, R.id.r7l, R.id.r8l, R.id.r9l};
    private static final int[] DEGRADE = {R.id.r0g, R.id.r1g, R.id.r2g, R.id.r3g, R.id.r4g, R.id.r5g, R.id.r6g, R.id.r7g, R.id.r8g, R.id.r9g};
    private static final int[] FAIXA = {R.id.r0b, R.id.r1b, R.id.r2b, R.id.r3b, R.id.r4b, R.id.r5b, R.id.r6b, R.id.r7b, R.id.r8b, R.id.r9b};
    private static final int[] CHIP = {R.id.r0c, R.id.r1c, R.id.r2c, R.id.r3c, R.id.r4c, R.id.r5c, R.id.r6c, R.id.r7c, R.id.r8c, R.id.r9c};
    private static final int[] CHIPFUNDO = {R.id.r0cb, R.id.r1cb, R.id.r2cb, R.id.r3cb, R.id.r4cb, R.id.r5cb, R.id.r6cb, R.id.r7cb, R.id.r8cb, R.id.r9cb};
    private static final int[] ICONE = {R.id.r0i, R.id.r1i, R.id.r2i, R.id.r3i, R.id.r4i, R.id.r5i, R.id.r6i, R.id.r7i, R.id.r8i, R.id.r9i};
    private static final int[] TEXTO = {R.id.r0t, R.id.r1t, R.id.r2t, R.id.r3t, R.id.r4t, R.id.r5t, R.id.r6t, R.id.r7t, R.id.r8t, R.id.r9t};
    private static final int[] META = {R.id.r0m, R.id.r1m, R.id.r2m, R.id.r3m, R.id.r4m, R.id.r5m, R.id.r6m, R.id.r7m, R.id.r8m, R.id.r9m};
    private static final int[] DETALHE = {R.id.r0x, R.id.r1x, R.id.r2x, R.id.r3x, R.id.r4x, R.id.r5x, R.id.r6x, R.id.r7x, R.id.r8x, R.id.r9x};
    private static final int[] PILULA = {R.id.r0p, R.id.r1p, R.id.r2p, R.id.r3p, R.id.r4p, R.id.r5p, R.id.r6p, R.id.r7p, R.id.r8p, R.id.r9p};
    private static final int[] PILULAFUNDO = {R.id.r0pb, R.id.r1pb, R.id.r2pb, R.id.r3pb, R.id.r4pb, R.id.r5pb, R.id.r6pb, R.id.r7pb, R.id.r8pb, R.id.r9pb};
    private static final int[] PILULAICONE = {R.id.r0pi, R.id.r1pi, R.id.r2pi, R.id.r3pi, R.id.r4pi, R.id.r5pi, R.id.r6pi, R.id.r7pi, R.id.r8pi, R.id.r9pi};
    private static final int[] PILULATEXTO = {R.id.r0pf, R.id.r1pf, R.id.r2pf, R.id.r3pf, R.id.r4pf, R.id.r5pf, R.id.r6pf, R.id.r7pf, R.id.r8pf, R.id.r9pf};
    private static final int[] DIREITA = {R.id.r0e, R.id.r1e, R.id.r2e, R.id.r3e, R.id.r4e, R.id.r5e, R.id.r6e, R.id.r7e, R.id.r8e, R.id.r9e};
    private static final int[] TIPO = {R.id.r0k, R.id.r1k, R.id.r2k, R.id.r3k, R.id.r4k, R.id.r5k, R.id.r6k, R.id.r7k, R.id.r8k, R.id.r9k};

    abstract String frente();

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        desenhar(c, getClass(), frente());
        buscar(c);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        if (ATUALIZAR.equals(i.getAction())) buscar(c);
    }

    /** Busca o resumo fora da linha principal e redesenha todos os widgets. */
    private void buscar(Context c) {
        final Context app = c.getApplicationContext();
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                Dados.baixar(app);
                redesenharTodos(app);
            } finally {
                pr.finish();
            }
        }).start();
    }

    static void redesenharTodos(Context c) {
        String[] f = {"hoje", "semana", "tarefas", "habitos", "notas", "fin"};
        for (int i = 0; i < TODOS.length; i++) desenhar(c, TODOS[i], f[i]);
    }

    static String iconeDaFrente(String f) {
        switch (f) {
            case "semana": return "calendar";
            case "tarefas": return "tasks";
            case "habitos": return "sprout";
            case "notas": return "note";
            case "fin": return "wallet";
            default: return "home";
        }
    }

    private static int px(Context c, float dp) { return Math.round(dp * c.getResources().getDisplayMetrics().density); }

    private static int gradeDe(int pct) {
        switch (pct) {
            case 42: return R.drawable.w_grad_42;
            case 30: return R.drawable.w_grad_30;
            case 26: return R.drawable.w_grad_26;
            default: return R.drawable.w_grad_15;
        }
    }

    private static PendingIntent abrir(Context c, String url, int req) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle op) {
        desenhar(c, getClass(), frente());
    }

    static void desenhar(Context c, Class<?> cls, String frente) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, cls))) desenharUm(c, m, id, cls, frente);
    }


    /** Altura estimada (dp) de uma linha, para saber quantas cabem no tamanho do widget. */
    private static int altura(Frente.Linha l, boolean compacto, boolean linhaUnica, boolean comFoco, int detalhes, int wDp) {
        if (l.titulo) return 22;
        if (linhaUnica) return 36;
        if (compacto) return 43;
        int h = 47 + (comFoco && !l.foco.isEmpty() ? 18 : 0);
        if (l.longo) {
            int cpl = Math.max(18, (wDp - 90) * 10 / 63), cpt = Math.max(14, (wDp - 90) * 10 / 73); // caracteres por linha (11sp e 13sp)
            h += 18 * (Math.min(3, (l.texto.length() + cpt - 1) / cpt) - 1);
            for (int k = 0; k < detalhes; k++) h += 15 * Math.max(1, (l.detalhes.get(k).length() + cpl - 1) / cpl);
            if (detalhes > 0) h += 4;
        }
        return h;
    }

    /** A mensagem de "nada aqui" só cabe em widgets que têm espaço para linhas. */
    private static boolean orcamentoVazio(int hDp, Frente f) { return hDp - 58 >= 30; }

    /** Um widget por vez: a quantidade de linhas acompanha o tamanho (4x3, 2x2, 2x1…). */
    static void desenharUm(Context c, AppWidgetManager m, int wid, Class<?> cls, String frente) {
        int[] ids = {wid};
        Bundle op = m.getAppWidgetOptions(wid);
        int hDp = op.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110);
        int wDp = op.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250);
        boolean compacto = hDp < 130, comFoco = hDp >= 240, estreito = wDp < 200, linhaUnica = compacto && !estreito;
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        JSONObject s = Dados.cache(c);
        Tema t = Tema.de(c, s);
        JSONObject mapa = s != null ? s.optJSONObject("ic") : null;
        String site = Dados.site(c);
        int base = frente.hashCode() & 0xffff;

        // cores do site no claro ou no escuro (o que estiver escolhido no site)
        v.setInt(R.id.root, "setBackgroundResource", t.escuro ? R.drawable.w_bg_d : R.drawable.w_bg_l);
        v.setTextColor(R.id.title, t.tx);
        v.setTextColor(R.id.empty, t.mut);
        v.setImageViewBitmap(R.id.ico, Icones.icone(mapa, iconeDaFrente(frente), px(c, 16), t.mut));
        v.setImageViewBitmap(R.id.refresh, Icones.icone(null, "refresh", px(c, 14), t.mut2));

        Intent atu = new Intent(c, cls).setAction(ATUALIZAR);
        v.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, base, atu, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        if (s == null) {
            v.setTextViewText(R.id.title, "Rotina");
            v.setViewVisibility(R.id.subw, View.GONE);
            v.setTextViewText(R.id.empty, "Abra o site da Rotina com o Firebase conectado para preparar o widget.");
            v.setViewVisibility(R.id.empty, View.VISIBLE);
            for (int id : LINHA) v.setViewVisibility(id, View.GONE);
            v.setViewVisibility(R.id.barw, View.GONE);
            v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, base + 1,
                    new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE));
            m.updateAppWidget(ids, v);
            return;
        }

        Frente f = Frente.montar(frente, s);
        v.setTextViewText(R.id.title, f.nome);
        // contador neutro (como o do site): fundo suave, borda fina e texto cinza
        if (!f.sub.isEmpty() && !compacto) {
            v.setViewVisibility(R.id.subw, View.VISIBLE);
            v.setInt(R.id.subw, "setBackgroundResource", t.escuro ? R.drawable.w_cnt_d : R.drawable.w_cnt_l);
            v.setTextColor(R.id.sub, t.mut);
            v.setTextViewText(R.id.sub, f.sub);
        } else v.setViewVisibility(R.id.subw, View.GONE);
        if (f.progresso >= 0 && !compacto) {
            v.setViewVisibility(R.id.barw, View.VISIBLE);
            v.setViewVisibility(R.id.bar_l, t.escuro ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.bar_d, t.escuro ? View.VISIBLE : View.GONE);
            v.setProgressBar(t.escuro ? R.id.bar_d : R.id.bar_l, 100, f.progresso, false);
        } else v.setViewVisibility(R.id.barw, View.GONE);

        // widgets baixos não têm espaço para os cabeçalhos de grupo e de dia
        if (compacto) {
            for (int i = f.linhas.size() - 1; i >= 0; i--) if (f.linhas.get(i).titulo) f.linhas.remove(i);
        }

        boolean vazio = f.linhas.isEmpty() && orcamentoVazio(hDp, f);
        v.setViewVisibility(R.id.empty, vazio ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.empty, f.vazio);

        // quantas linhas cabem (e quantas linhas de detalhe, nos eventos de mais de 3 horas)
        int orcamento = hDp - 58 - (f.progresso >= 0 && !compacto ? 10 : 0);
        // o rodapé (ex.: a primeira "coisa a ver") tem lugar garantido nos widgets altos
        int iRod = -1, reserva = 0;
        for (int i = 0; i < f.linhas.size(); i++) if (f.linhas.get(i).rodape) { if (iRod < 0) iRod = i; if (hDp >= 340) reserva += altura(f.linhas.get(i), compacto, linhaUnica, comFoco, 0, wDp); }
        java.util.ArrayList<Frente.Linha> exibir = new java.util.ArrayList<>();
        boolean semLinhas = orcamento < 30; // 2x1: só cabeçalho
        int[] det = new int[LINHA.length];
        int usado = 0;
        for (int i = 0; i < f.linhas.size() && exibir.size() < LINHA.length && !semLinhas; i++) {
            Frente.Linha l = f.linhas.get(i);
            int limite = orcamento - (iRod >= 0 && i < iRod ? reserva : 0);
            int d = 0, h = altura(l, compacto, linhaUnica, comFoco, 0, wDp);
            if (l.longo && !compacto) {
                for (int k = l.detalhes.size(); k >= 0; k--) {
                    int hk = altura(l, compacto, linhaUnica, comFoco, k, wDp);
                    if (k == 0 || usado + hk <= limite) { d = k; h = hk; break; }
                }
            }
            if (!exibir.isEmpty() && usado + h > limite) { if (iRod >= 0 && i < iRod) {
                    while (!exibir.isEmpty() && exibir.get(exibir.size() - 1).titulo) { usado -= 22; exibir.remove(exibir.size() - 1); }
                    i = iRod - 1; continue;
                }
                break;
            }
            det[exibir.size()] = d; usado += h; exibir.add(l);
        }
        // um cabeçalho de grupo nunca fica sozinho no fim
        if (exibir.size() > 1 && exibir.get(exibir.size() - 1).titulo) exibir.remove(exibir.size() - 1);
        int mostrar = exibir.size();

        for (int i = 0; i < LINHA.length; i++) {
            if (i >= mostrar) { v.setViewVisibility(LINHA[i], View.GONE); continue; }
            Frente.Linha l = exibir.get(i);
            v.setViewVisibility(LINHA[i], View.VISIBLE);
            v.setTextViewText(TEXTO[i], l.texto);
            if (!site.isEmpty()) v.setOnClickPendingIntent(LINHA[i], abrir(c, site + l.link, base + 10 + i));

            if (l.titulo) { // cabeçalho de grupo ou de dia: texto simples cinza com a contagem; vermelho nas atrasadas
                v.setInt(LINHA[i], "setBackgroundResource", 0);
                v.setViewPadding(CONTEUDO[i], px(c, 2), px(c, 3), px(c, 2), 0);
                for (int id : new int[]{DEGRADE[i], FAIXA[i], CHIP[i], META[i], DETALHE[i], PILULA[i], DIREITA[i], TIPO[i]}) v.setViewVisibility(id, View.GONE);
                v.setTextViewTextSize(TEXTO[i], android.util.TypedValue.COMPLEX_UNIT_SP, 11);
                v.setTextColor(TEXTO[i], l.alerta == 2 ? t.atraso : t.mut);
                v.setInt(TEXTO[i], "setMaxLines", 1);
                v.setFloat(TEXTO[i], "setAlpha", 1f);
                continue;
            }

            v.setInt(LINHA[i], "setBackgroundResource", t.escuro ? R.drawable.w_row_d : R.drawable.w_row_l);
            v.setViewPadding(CONTEUDO[i], px(c, 11), px(c, compacto ? 3 : 5), px(c, 8), px(c, compacto ? 3 : 5));
            v.setTextViewTextSize(TEXTO[i], android.util.TypedValue.COMPLEX_UNIT_SP, 13);
            v.setTextColor(TEXTO[i], t.tx);
            v.setInt(TEXTO[i], "setMaxLines", l.longo && !compacto ? 3 : 1);
            // sem setTextColor no feito: só a opacidade muda, como a linha riscada do site
            v.setFloat(TEXTO[i], "setAlpha", l.feito ? 0.55f : 1f);

            // degradê e faixa da cor (categoria, serviço, área do Foco): igual ao .tn do site
            int tn = Tema.cor(l.cor);
            if (l.tipo == Frente.HABITO && l.feito) tn = t.ok;
            if (tn != 0) {
                v.setViewVisibility(DEGRADE[i], View.VISIBLE);
                v.setImageViewResource(DEGRADE[i], gradeDe(t.degrade(tn)));
                v.setInt(DEGRADE[i], "setColorFilter", tn);
                v.setViewVisibility(FAIXA[i], View.VISIBLE);
                v.setInt(FAIXA[i], "setColorFilter", tn);
            } else {
                v.setViewVisibility(DEGRADE[i], View.GONE);
                v.setViewVisibility(FAIXA[i], View.GONE);
            }

            // ícone à esquerda: o do site (evento/categoria), ou o círculo de marcar das tarefas e hábitos
            if (l.tipo == Frente.NOTA) {
                v.setViewVisibility(CHIP[i], View.GONE);
                v.setViewVisibility(TIPO[i], View.VISIBLE);
                v.setImageViewBitmap(TIPO[i], Icones.icone(mapa, l.tipoIcone, px(c, 15), t.mut));
            } else {
                v.setViewVisibility(TIPO[i], View.GONE);
                v.setViewVisibility(CHIP[i], View.VISIBLE);
                if (l.tipo == Frente.TAREFA || l.tipo == Frente.HABITO) {
                    v.setViewVisibility(CHIPFUNDO[i], View.GONE);
                    v.setImageViewBitmap(ICONE[i], Icones.marca(px(c, 20), l.tipo == Frente.HABITO && l.feito, t.aro, t.escuro ? t.ok : t.okd));
                } else {
                    v.setViewVisibility(CHIPFUNDO[i], View.VISIBLE);
                    int fundo, traco;
                    if (tn != 0 && l.tipo != Frente.RESUMO) { fundo = Tema.mix(tn, t.card, t.escuro ? .38f : .28f); traco = t.escuro ? 0xFFFFFFFF : t.ink; }
                    else { fundo = t.soft; traco = t.mut; } // sem cor: cinza neutro, sem azul
                    v.setInt(CHIPFUNDO[i], "setColorFilter", fundo);
                    v.setImageViewBitmap(ICONE[i], Icones.icone(mapa, l.icone.isEmpty() ? "calendar" : l.icone, px(c, 15), traco));
                }
            }

            // segunda linha: horário e local (ou prazo e categoria); nos widgets baixos vira só o texto da direita
            int corMeta = l.alerta == 2 ? t.atraso : l.alerta == 1 ? t.hoje : t.mut;
            if (linhaUnica) {
                v.setViewVisibility(META[i], View.GONE);
                String dir = !l.direita.isEmpty() ? l.direita : l.curto;
                v.setViewVisibility(DIREITA[i], dir.isEmpty() ? View.GONE : View.VISIBLE);
                v.setTextViewText(DIREITA[i], dir);
                v.setTextColor(DIREITA[i], !l.direita.isEmpty() ? t.tx : corMeta);
            } else {
                // widget estreito: o valor da direita passa para a segunda linha
                String meta = estreito && !l.direita.isEmpty() ? (l.meta.isEmpty() ? "" : l.meta + " · ") + l.direita : l.meta;
                v.setViewVisibility(META[i], meta.isEmpty() ? View.GONE : View.VISIBLE);
                v.setTextViewText(META[i], meta);
                v.setTextColor(META[i], corMeta);
                boolean dir = !estreito && !l.direita.isEmpty();
                v.setViewVisibility(DIREITA[i], dir ? View.VISIBLE : View.GONE);
                v.setTextViewText(DIREITA[i], l.direita);
                v.setTextColor(DIREITA[i], t.tx);
            }

            // evento de mais de 3 horas: todas as informações
            if (l.longo && !compacto && det[i] > 0) {
                StringBuilder b = new StringBuilder();
                for (int k = 0; k < det[i]; k++) b.append(k > 0 ? "\n" : "").append(l.detalhes.get(k));
                v.setViewVisibility(DETALHE[i], View.VISIBLE);
                v.setTextViewText(DETALHE[i], b.toString());
                v.setTextColor(DETALHE[i], t.tx);
                v.setInt(DETALHE[i], "setMaxLines", det[i] + 4);
            } else v.setViewVisibility(DETALHE[i], View.GONE);

            // etiqueta do Foco (cor da grande área e ícone do Foco), como no site
            int fc = Tema.cor(l.focoCor);
            if (comFoco && !compacto && !l.foco.isEmpty()) {
                if (fc == 0) fc = 0xFF5B6B85;
                v.setViewVisibility(PILULA[i], View.VISIBLE);
                v.setInt(PILULAFUNDO[i], "setColorFilter", t.focoFundo(fc));
                v.setImageViewBitmap(PILULAICONE[i], Icones.icone(mapa, l.focoIcone.isEmpty() ? "tag" : l.focoIcone, px(c, 10), t.focoTexto(fc)));
                v.setTextColor(PILULATEXTO[i], t.focoTexto(fc));
                v.setTextViewText(PILULATEXTO[i], l.foco);
            } else v.setViewVisibility(PILULA[i], View.GONE);
        }

        if (!site.isEmpty()) v.setOnClickPendingIntent(R.id.root, abrir(c, site + f.abrir, base + 2));
        else v.setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, base + 1,
                new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE));
        m.updateAppWidget(ids, v);
    }
}
