package br.rotina.widgets;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;

/** Monta as linhas de cada widget a partir do resumo: a mesma cor, ícone e Foco que o site mostra em cada item. */
final class Frente {
    static final int NORMAL = 0, RESUMO = 1, TAREFA = 2, HABITO = 3, NOTA = 4, REV = 5, VER = 6;

    static final class Linha {
        boolean titulo, feito, longo;
        boolean rodape; // linha com lugar garantido no fim dos widgets altos
        int tipo = NORMAL;
        int alerta; // 0 normal, 1 hoje, 2 atrasada (cor do texto de prazo)
        String texto = "", meta = "", curto = "", direita = "", link = "";
        String cor = "", icone = "", tipoIcone = "", foco = "", focoCor = "", focoIcone = "";
        final List<String> detalhes = new ArrayList<>();
    }

    String nome = "", sub = "", abrir = "";
    int progresso = -1; // 0..100 ou -1 sem barra
    final List<Linha> linhas = new ArrayList<>();
    String vazio = "";

    private static final String[] DIAS = {"Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"};

    static String hoje() { return iso(Calendar.getInstance()); }
    static String iso(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }
    static String mais(String iso, int dias) {
        Calendar c = Calendar.getInstance();
        String[] p = iso.split("-");
        c.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
        c.add(Calendar.DAY_OF_MONTH, dias);
        return iso(c);
    }
    static String dm(String iso) {
        String[] p = iso.split("-");
        return p.length == 3 ? p[2] + "/" + p[1] : iso;
    }
    static String dia(String iso, String T) {
        if (iso.equals(T)) return "Hoje";
        if (iso.equals(mais(T, 1))) return "Amanhã";
        Calendar c = Calendar.getInstance();
        String[] p = iso.split("-");
        c.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]));
        return DIAS[c.get(Calendar.DAY_OF_WEEK) - 1] + ", " + dm(iso);
    }
    static String agora() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }
    private static String enc(String s) {
        try { return java.net.URLEncoder.encode(s, "UTF-8"); } catch (Exception e) { return s; }
    }
    private static int min(String hm) {
        String[] p = hm.split(":");
        try { return Integer.parseInt(p[0]) * 60 + (p.length > 1 ? Integer.parseInt(p[1]) : 0); } catch (Exception e) { return 0; }
    }
    private static String duracao(int m) {
        return m < 60 ? m + "min" : (m / 60) + "h" + (m % 60 != 0 ? String.format(Locale.US, "%02d", m % 60) : "");
    }

    /** Foco (nome, cor da área e ícone) e cor do item, como o site mostra. */
    private static void enfeite(Linha l, JSONObject x) {
        l.cor = x.optString("c");
        l.foco = x.optString("fo");
        l.focoCor = x.optString("fc");
        l.focoIcone = x.optString("fi");
    }

    /** Evento: linha com degradê da categoria; com mais de 3 horas leva todas as informações, como o cartão da grade. */
    private static Linha evento(JSONObject x, String link) {
        Linha l = new Linha();
        l.texto = x.optString("t");
        l.link = link;
        l.feito = x.optInt("ok") == 1;
        l.icone = x.optString("i", "calendar");
        enfeite(l, x);
        String hora = x.optString("s") + "–" + x.optString("e"), p = x.optString("p"), cn = x.optString("cn");
        l.curto = hora;
        l.meta = hora + (!p.isEmpty() ? " · " + p : !cn.isEmpty() ? " · " + cn : "");
        if (x.optInt("lg") == 1) {
            l.longo = true;
            String kd = x.optString("kd");
            l.detalhes.add(duracao(min(x.optString("e")) - min(x.optString("s"))) + (kd.isEmpty() ? "" : " · " + kd) + (x.optInt("wk") == 1 ? " · toda semana" : ""));
            String cp = x.optString("cp", cn);
            if (!cp.isEmpty()) l.detalhes.add(cp);
            String dc = x.optString("dc");
            if (!dc.isEmpty() && !cp.contains(dc)) l.detalhes.add(dc);
            String te = x.optString("te");
            if (!te.isEmpty()) l.detalhes.add(te);
            JSONArray ob = x.optJSONArray("ob");
            for (int i = 0; ob != null && i < ob.length(); i++) l.detalhes.add("• " + ob.optString(i));
            JSONArray lv = x.optJSONArray("lv");
            if (lv != null && lv.length() > 0) {
                StringBuilder b = new StringBuilder("Levar: ");
                for (int i = 0; i < lv.length(); i++) b.append(i > 0 ? ", " : "").append(lv.optString(i));
                l.detalhes.add(b.toString());
            }
        }
        return l;
    }

    static Frente montar(String f, JSONObject s) {
        Frente r = new Frente();
        String T = hoje();
        JSONArray ev = s.optJSONArray("ev"), tasks = s.optJSONArray("tasks"), habits = s.optJSONArray("habits"),
                notes = s.optJSONArray("notes"), bills = s.optJSONArray("bills"), rv = s.optJSONArray("rv"), ver = s.optJSONArray("ver");
        if (ev == null) ev = new JSONArray();
        if (tasks == null) tasks = new JSONArray();
        if (habits == null) habits = new JSONArray();
        if (notes == null) notes = new JSONArray();
        if (bills == null) bills = new JSONArray();
        if (rv == null) rv = new JSONArray();
        if (ver == null) ver = new JSONArray();
        switch (f) {
            case "hoje": {
                r.nome = "Hoje"; r.abrir = "?tab=painel";
                int total = 0, feitos = 0, quantos = 0;
                for (int i = 0; i < ev.length(); i++) {
                    JSONObject x = ev.optJSONObject(i);
                    if (x == null || !T.equals(x.optString("d"))) continue;
                    total++;
                    if (x.optInt("ok") == 1) { feitos++; continue; }
                    if (x.optString("e").compareTo(agora()) < 0) continue;
                    if (quantos < 4) { r.linhas.add(evento(x, "?tab=semana&d=" + T)); quantos++; }
                }
                int nr = 0;
                for (int i = 0; i < rv.length() && nr < 2; i++) {
                    JSONObject x = rv.optJSONObject(i);
                    if (x == null) continue;
                    Linha l = new Linha();
                    l.tipo = REV; l.texto = x.optString("t"); l.icone = "repeat"; l.cor = x.optString("c"); l.link = "?tab=revisoes";
                    String q = "D+" + x.optInt("n") + (x.optInt("m") > 0 ? " · " + x.optInt("m") + " min" : "");
                    if (x.optString("d").compareTo(T) < 0) { q += " · atrasada"; l.alerta = 2; }
                    l.meta = "Revisão " + q; l.curto = q;
                    l.rodape = nr == 0;
                    r.linhas.add(l); nr++;
                }
                if (rv.length() > nr) r.linhas.add(resumo((rv.length() - nr) + (rv.length() - nr == 1 ? " revisão a mais" : " revisões a mais"), "repeat", "?tab=revisoes"));
                int nt = 0;
                for (int i = 0; i < tasks.length(); i++) {
                    JSONObject x = tasks.optJSONObject(i);
                    if (x != null && !x.optString("d").isEmpty() && x.optString("d").compareTo(T) <= 0) nt++;
                }
                int nh = 0, hf = 0;
                for (int i = 0; i < habits.length(); i++) {
                    JSONObject x = habits.optJSONObject(i);
                    if (x == null || !T.equals(x.optString("d"))) continue;
                    nh++; total++;
                    if (x.optInt("ok") == 1) { hf++; feitos++; }
                }
                if (nt > 0) r.linhas.add(resumo(nt + (nt == 1 ? " tarefa para hoje" : " tarefas para hoje"), "tasks", "?tab=tarefas"));
                if (nh > 0) r.linhas.add(resumo("Hábitos: " + hf + " de " + nh, "sprout", "?tab=habitos"));
                if (total > 0) { r.progresso = feitos * 100 / total; r.sub = feitos + "/" + total; }
                r.vazio = "Nada pendente hoje.";
                break;
            }
            case "semana": {
                r.nome = "Semana"; r.abrir = "?tab=semana";
                for (int k = 0; k < 2; k++) {
                    String d = mais(T, k);
                    int tot = 0;
                    for (int i = 0; i < ev.length(); i++) {
                        JSONObject x = ev.optJSONObject(i);
                        if (x != null && d.equals(x.optString("d"))) tot++;
                    }
                    Linha h = new Linha();
                    h.titulo = true; h.texto = dia(d, T) + (tot > 0 ? " · " + tot : ""); h.link = "?tab=semana&d=" + d;
                    r.linhas.add(h);
                    int n = 0;
                    for (int i = 0; i < ev.length() && n < (k == 0 ? 3 : 2); i++) {
                        JSONObject x = ev.optJSONObject(i);
                        if (x == null || !d.equals(x.optString("d"))) continue;
                        n++;
                        r.linhas.add(evento(x, "?tab=semana&d=" + d));
                    }
                    if (n == 0) r.linhas.add(resumo("Sem eventos", "calendar", "?tab=semana&d=" + d));
                }
                break;
            }
            case "tarefas": {
                r.nome = "Tarefas"; r.abrir = "?tab=tarefas";
                String[] nomes = {"Atrasadas", "Hoje", "Próximos 7 dias", "Depois", "Sem prazo"};
                List<List<Linha>> g = new ArrayList<>();
                for (int i = 0; i < nomes.length; i++) g.add(new ArrayList<Linha>());
                String sete = mais(T, 7);
                for (int i = 0; i < tasks.length(); i++) {
                    JSONObject x = tasks.optJSONObject(i);
                    if (x == null) continue;
                    Linha l = new Linha();
                    l.tipo = TAREFA; l.texto = x.optString("t"); l.link = "?tab=tarefas";
                    enfeite(l, x);
                    String d = x.optString("d"), cn = x.optString("cn"), m = "";
                    if (!d.isEmpty()) {
                        boolean atrasada = d.compareTo(T) < 0;
                        m = atrasada ? "Atrasada" : dia(d, T);
                        l.alerta = atrasada ? 2 : d.equals(T) ? 1 : 0;
                    }
                    if (!x.optString("h").isEmpty()) m += " " + x.optString("h");
                    l.curto = m.trim();
                    l.meta = (m.trim() + (cn.isEmpty() ? "" : (m.isEmpty() ? "" : " · ") + cn)).trim();
                    g.get(d.isEmpty() ? 4 : d.compareTo(T) < 0 ? 0 : d.equals(T) ? 1 : d.compareTo(sete) <= 0 ? 2 : 3).add(l);
                }
                if (tasks.length() > 0) r.sub = String.valueOf(tasks.length());
                int limite = ver.length() > 0 ? 6 : 12, mostradas = 0;
                for (int q = 0; q < nomes.length && mostradas < limite; q++) {
                    if (g.get(q).isEmpty()) continue;
                    Linha h = new Linha();
                    h.titulo = true; h.alerta = q == 0 ? 2 : 0; h.link = "?tab=tarefas";
                    h.texto = nomes[q] + " · " + g.get(q).size();
                    r.linhas.add(h);
                    for (int i = 0; i < g.get(q).size() && mostradas < limite; i++, mostradas++) r.linhas.add(g.get(q).get(i));
                }
                if (ver.length() > 0) {
                    Linha h = new Linha();
                    h.titulo = true; h.rodape = true; h.link = "?tab=tarefas&sub=ver"; h.texto = "Coisas a ver · " + ver.length();
                    r.linhas.add(h);
                    for (int i = 0; i < ver.length() && i < 4; i++) {
                        JSONObject x = ver.optJSONObject(i);
                        if (x == null) continue;
                        Linha l = new Linha();
                        l.tipo = VER; l.texto = x.optString("t"); l.icone = "eye"; l.link = "?tab=tarefas&sub=ver";
                        String d = x.optString("d");
                        String o = "Ext".equals(x.optString("o")) ? "Extracurricular" : "Faculdade";
                        l.meta = o + (d.isEmpty() ? "" : " · " + dia(d, T)); l.curto = d.isEmpty() ? o : dia(d, T);
                        l.rodape = i == 0;
                        r.linhas.add(l);
                    }
                }
                r.vazio = "Nenhuma tarefa pendente.";
                break;
            }
            case "habitos": {
                r.nome = "Hábitos"; r.abrir = "?tab=habitos";
                int n = 0, ok = 0;
                for (int i = 0; i < habits.length(); i++) {
                    JSONObject x = habits.optJSONObject(i);
                    if (x == null || !T.equals(x.optString("d"))) continue;
                    n++;
                    boolean feito = x.optInt("ok") == 1;
                    if (feito) ok++;
                    if (r.linhas.size() < 10) {
                        String m = x.optString("s");
                        if (m.isEmpty() && x.optInt("m") > 0) m = x.optInt("m") + " min";
                        Linha l = new Linha();
                        l.tipo = HABITO; l.texto = x.optString("t"); l.meta = m; l.curto = m; l.feito = feito; l.link = "?tab=habitos";
                        r.linhas.add(l);
                    }
                }
                if (n > 0) { r.progresso = ok * 100 / n; r.sub = ok + "/" + n; }
                r.vazio = "Nenhum hábito para hoje.";
                break;
            }
            case "notas": {
                r.nome = "Notas"; r.abrir = "?tab=notas";
                for (int i = 0; i < notes.length() && r.linhas.size() < 8; i++) {
                    JSONObject x = notes.optJSONObject(i);
                    if (x == null) continue;
                    long u = x.optLong("u");
                    String m = "";
                    if (u > 0) { Calendar c = Calendar.getInstance(); c.setTimeInMillis(u); m = dm(iso(c)); }
                    Linha l = new Linha();
                    l.tipo = NOTA; l.texto = x.optString("t"); l.meta = m; l.curto = m; l.link = "?nota=" + enc(x.optString("id"));
                    enfeite(l, x);
                    l.tipoIcone = x.optString("i", "note");
                    r.linhas.add(l);
                }
                r.vazio = "Nenhuma nota ainda.";
                break;
            }
            default: { // fin
                r.nome = "Finanças"; r.abrir = "?tab=fin";
                for (int i = 0; i < bills.length() && r.linhas.size() < 10; i++) {
                    JSONObject x = bills.optJSONObject(i);
                    if (x == null) continue;
                    String d = x.optString("d");
                    Linha l = new Linha();
                    l.texto = x.optString("t"); l.icone = "wallet"; l.cor = x.optString("c"); l.link = "?tab=fin";
                    l.meta = dia(d, T); l.curto = l.meta; l.direita = x.optString("v");
                    l.alerta = d.compareTo(T) < 0 ? 2 : d.equals(T) ? 1 : 0;
                    r.linhas.add(l);
                }
                if (bills.length() > 0) r.sub = String.valueOf(bills.length());
                r.vazio = "Nenhuma conta nos próximos dias.";
            }
        }
        return r;
    }

    private static Linha resumo(String texto, String icone, String link) {
        Linha l = new Linha();
        l.tipo = RESUMO; l.texto = texto; l.icone = icone; l.link = link;
        return l;
    }
}
