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
    private static final int[] LINHA = {R.id.r0, R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5};
    private static final int[] CONTEUDO = {R.id.r0l, R.id.r1l, R.id.r2l, R.id.r3l, R.id.r4l, R.id.r5l};
    private static final int[] DEGRADE = {R.id.r0g, R.id.r1g, R.id.r2g, R.id.r3g, R.id.r4g, R.id.r5g};
    private static final int[] FAIXA = {R.id.r0b, R.id.r1b, R.id.r2b, R.id.r3b, R.id.r4b, R.id.r5b};
    private static final int[] CHIP = {R.id.r0c, R.id.r1c, R.id.r2c, R.id.r3c, R.id.r4c, R.id.r5c};
    private static final int[] CHIPFUNDO = {R.id.r0cb, R.id.r1cb, R.id.r2cb, R.id.r3cb, R.id.r4cb, R.id.r5cb};
    private static final int[] ICONE = {R.id.r0i, R.id.r1i, R.id.r2i, R.id.r3i, R.id.r4i, R.id.r5i};
    private static final int[] TEXTO = {R.id.r0t, R.id.r1t, R.id.r2t, R.id.r3t, R.id.r4t, R.id.r5t};
    private static final int[] META = {R.id.r0m, R.id.r1m, R.id.r2m, R.id.r3m, R.id.r4m, R.id.r5m};
    private static final int[] DETALHE = {R.id.r0x, R.id.r1x, R.id.r2x, R.id.r3x, R.id.r4x, R.id.r5x};
    private static final int[] PILULA = {R.id.r0p, R.id.r1p, R.id.r2p, R.id.r3p, R.id.r4p, R.id.r5p};
    private static final int[] PILULAFUNDO = {R.id.r0pb, R.id.r1pb, R.id.r2pb, R.id.r3pb, R.id.r4pb, R.id.r5pb};
    private static final int[] PILULAICONE = {R.id.r0pi, R.id.r1pi, R.id.r2pi, R.id.r3pi, R.id.r4pi, R.id.r5pi};
    private static final int[] PILULATEXTO = {R.id.r0pf, R.id.r1pf, R.id.r2pf, R.id.r3pf, R.id.r4pf, R.id.r5pf};
    private static final int[] DIREITA = {R.id.r0e, R.id.r1e, R.id.r2e, R.id.r3e, R.id.r4e, R.id.r5e};
    private static final int[] TIPO = {R.id.r0k, R.id.r1k, R.id.r2k, R.id.r3k, R.id.r4k, R.id.r5k};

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
    private static int altura(Frente.Linha l, boolean compacto, boolean comFoco, int detalhes) {
        if (l.titulo) return 24;
        if (compacto) return 40;
        int h = 54 + (comFoco && !l.foco.isEmpty() ? 21 : 0);
        if (l.longo) h += 16 * detalhes + 4;
        return h;
    }

    /** Um widget por vez: a quantidade de linhas acompanha o tamanho (4x3, 2x2, 2x1…). */
    static void desenharUm(Context c, AppWidgetManager m, int wid, Class<?> cls, String frente) {
        int[] ids = {wid};
        Bundle op = m.getAppWidgetOptions(wid);
        int hDp = op.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 110);
        boolean compacto = hDp < 130, comFoco = hDp >= 190;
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
        v.setInt(R.id.hcb, "setColorFilter", t.accs);
        v.setImageViewBitmap(R.id.ico, Icones.icone(mapa, iconeDaFrente(frente), px(c, 17), t.acc));
        v.setImageViewBitmap(R.id.refresh, Icones.icone(null, "refresh", px(c, 18), t.mut));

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
        if (!f.sub.isEmpty() && !compacto) {
            v.setViewVisibility(R.id.subw, View.VISIBLE);
            v.setInt(R.id.subb, "setColorFilter", t.accs);
            v.setTextColor(R.id.sub, t.acc);
            v.setTextViewText(R.id.sub, f.sub);
        } else v.setViewVisibility(R.id.subw, View.GONE);
        if (f.progresso >= 0 && !compacto) {
            v.setViewVisibility(R.id.barw, View.VISIBLE);
            v.setViewVisibility(R.id.bar_l, t.escuro ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.bar_d, t.escuro ? View.VISIBLE : View.GONE);
            v.setProgressBar(t.escuro ? R.id.bar_d : R.id.bar_l, 100, f.progresso, false);
        } else v.setViewVisibility(R.id.barw, View.GONE);

        boolean vazio = f.linhas.isEmpty();
        v.setViewVisibility(R.id.empty, vazio ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.empty, f.vazio);

        // quantas linhas cabem (e quantas linhas de detalhe, nos eventos de mais de 3 horas)
        int orcamento = hDp - 66 - (f.progresso >= 0 && !compacto ? 12 : 0), usado = 0, mostrar = 0;
        int[] det = new int[LINHA.length];
        for (int i = 0; i < f.linhas.size() && i < LINHA.length; i++) {
            Frente.Linha l = f.linhas.get(i);
            int d = l.longo ? Math.max(0, Math.min(l.detalhes.size(), (orcamento - usado - 76) / 15)) : 0;
            int h = altura(l, compacto, comFoco, d);
            if (mostrar > 0 && usado + h > orcamento) break;
            det[i] = d; usado += h; mostrar++;
        }

        for (int i = 0; i < LINHA.length; i++) {
            if (i >= mostrar) { v.setViewVisibility(LINHA[i], View.GONE); continue; }
            Frente.Linha l = f.linhas.get(i);
            v.setViewVisibility(LINHA[i], View.VISIBLE);
            v.setTextViewText(TEXTO[i], l.texto);
            if (!site.isEmpty()) v.setOnClickPendingIntent(LINHA[i], abrir(c, site + l.link, base + 10 + i));

            if (l.titulo) { // cabeçalho do dia
                v.setInt(LINHA[i], "setBackgroundResource", 0);
                v.setViewPadding(CONTEUDO[i], px(c, 2), px(c, 4), px(c, 2), 0);
                for (int id : new int[]{DEGRADE[i], FAIXA[i], CHIP[i], META[i], DETALHE[i], PILULA[i], DIREITA[i], TIPO[i]}) v.setViewVisibility(id, View.GONE);
                v.setTextViewTextSize(TEXTO[i], android.util.TypedValue.COMPLEX_UNIT_SP, 11);
                v.setTextColor(TEXTO[i], t.mut);
                v.setInt(TEXTO[i], "setMaxLines", 1);
                v.setFloat(TEXTO[i], "setAlpha", 1f);
                continue;
            }

            v.setInt(LINHA[i], "setBackgroundResource", t.escuro ? R.drawable.w_row_d : R.drawable.w_row_l);
            v.setViewPadding(CONTEUDO[i], px(c, 14), px(c, compacto ? 5 : 8), px(c, 10), px(c, compacto ? 5 : 8));
            v.setTextViewTextSize(TEXTO[i], android.util.TypedValue.COMPLEX_UNIT_SP, 14);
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
                v.setImageViewBitmap(TIPO[i], Icones.icone(mapa, l.tipoIcone, px(c, 16), t.mut));
            } else {
                v.setViewVisibility(TIPO[i], View.GONE);
                v.setViewVisibility(CHIP[i], View.VISIBLE);
                if (l.tipo == Frente.TAREFA || l.tipo == Frente.HABITO) {
                    v.setViewVisibility(CHIPFUNDO[i], View.GONE);
                    v.setImageViewBitmap(ICONE[i], Icones.marca(px(c, 24), l.tipo == Frente.HABITO && l.feito, t.escuro ? 0xFF323949 : 0xFFCDD3DD, t.escuro ? t.ok : t.okd));
                } else {
                    v.setViewVisibility(CHIPFUNDO[i], View.VISIBLE);
                    int fundo, traco;
                    if (tn != 0 && l.tipo != Frente.RESUMO) { fundo = Tema.mix(tn, t.card, t.escuro ? .38f : .28f); traco = t.escuro ? 0xFFFFFFFF : t.ink; }
                    else { fundo = t.accs; traco = t.acc; }
                    v.setInt(CHIPFUNDO[i], "setColorFilter", fundo);
                    v.setImageViewBitmap(ICONE[i], Icones.icone(mapa, l.icone.isEmpty() ? "calendar" : l.icone, px(c, 17), traco));
                }
            }

            // segunda linha: horário e local (ou prazo e categoria); nos widgets baixos vira só o texto da direita
            int corMeta = l.alerta == 2 ? t.atraso : l.alerta == 1 ? t.hoje : t.mut;
            if (compacto) {
                v.setViewVisibility(META[i], View.GONE);
                String dir = !l.direita.isEmpty() ? l.direita : l.curto;
                v.setViewVisibility(DIREITA[i], dir.isEmpty() ? View.GONE : View.VISIBLE);
                v.setTextViewText(DIREITA[i], dir);
                v.setTextColor(DIREITA[i], !l.direita.isEmpty() ? t.tx : corMeta);
            } else {
                v.setViewVisibility(META[i], l.meta.isEmpty() ? View.GONE : View.VISIBLE);
                v.setTextViewText(META[i], l.meta);
                v.setTextColor(META[i], corMeta);
                v.setViewVisibility(DIREITA[i], l.direita.isEmpty() ? View.GONE : View.VISIBLE);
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
                v.setImageViewBitmap(PILULAICONE[i], Icones.icone(mapa, l.focoIcone.isEmpty() ? "tag" : l.focoIcone, px(c, 11), t.focoTexto(fc)));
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
