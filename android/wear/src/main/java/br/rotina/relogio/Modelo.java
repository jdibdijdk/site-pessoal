package br.rotina.relogio;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;

/** Transforma o resumo do site nas páginas do relógio (sem nada de tela, para poder testar). */
final class Modelo {
    static final int EVENTO = 0, TAREFA = 1, DATA = 2, HABITO = 3, NOTA = 4, RESUMO = 5, CABECALHO = 6, VER = 7, REV = 8, CONTA = 9;
    static final int HOJE = 0, TAREFAS = 1, DATAS = 2, HABITOS = 3, NOTAS = 4, FINANCAS = 5;
    static final String[] NOMES = {"Hoje", "Tarefas", "Datas", "Hábitos", "Notas", "Finanças"};
    static final String[] ICONES = {"home", "tasks", "calendar", "sprout", "note", "wallet"};

    static final class Item {
        int tipo;
        String id = "", titulo = "", meta = "", direita = "", cor = "", icone = "", foco = "", focoCor = "", focoIcone = "";
        String atividade = "", chave = "", dia = ""; // evento: id da atividade e chave da ocorrência; hábito: dia
        boolean feito, marcavel, longo;
        int alerta;        // 0 normal, 1 hoje, 2 atrasada
        int cont = -1;     // CABECALHO: quantos itens tem o grupo
        int destino = -1;  // RESUMO: página que abre ao tocar
        final List<String> detalhes = new ArrayList<>();
        JSONObject bruto;
        boolean temDetalhe() { return bruto != null; }
    }

    static final class Pagina {
        String nome = "", sub = "", vazio = "";
        String nota = "";      // linha pequena logo abaixo do título (ex.: total das contas)
        String[] abas;        // páginas com abas (Tarefas: A fazer | Coisas a ver)
        int aba;
        int progresso = -1;   // 0..100 ou -1 sem barra
        int rolarPara = 0;    // índice do item que abre na tela (o próximo evento)
        final List<Item> itens = new ArrayList<>();
    }

    private static final String[] DIAS = {"Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"};
    private static final String[] DIAS3 = {"Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"};

    /* ---------- datas ---------- */
    static String iso(Calendar c) {
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }
    static String hoje() { return iso(Calendar.getInstance()); }
    private static Calendar cal(String iso) {
        Calendar c = Calendar.getInstance();
        String[] p = iso.split("-");
        c.set(Integer.parseInt(p[0]), Integer.parseInt(p[1]) - 1, Integer.parseInt(p[2]), 12, 0, 0);
        return c;
    }
    static String mais(String iso, int dias) {
        Calendar c = cal(iso);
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
        return DIAS3[cal(iso).get(Calendar.DAY_OF_WEEK) - 1] + ", " + dm(iso);
    }
    static String diaLongo(String iso) {
        return DIAS[cal(iso).get(Calendar.DAY_OF_WEEK) - 1] + ", " + dm(iso);
    }
    static String agora() {
        Calendar c = Calendar.getInstance();
        return String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE));
    }
    private static int min(String hm) {
        String[] p = String.valueOf(hm).split(":");
        try { return Integer.parseInt(p[0]) * 60 + (p.length > 1 ? Integer.parseInt(p[1]) : 0); } catch (Exception e) { return 0; }
    }
    private static String duracao(int m) {
        return m < 60 ? m + "min" : (m / 60) + "h" + (m % 60 != 0 ? String.format(Locale.US, "%02d", m % 60) : "");
    }

    /* ---------- marcações feitas no relógio que o site ainda pode não ter aplicado ---------- */
    static final class Marcas {
        final HashMap<String, Boolean> mapa = new HashMap<>();
        static Marcas de(JSONArray ops, long agora) {
            Marcas m = new Marcas();
            ArrayList<JSONObject> l = new ArrayList<>();
            for (int i = 0; ops != null && i < ops.length(); i++) {
                JSONObject o = ops.optJSONObject(i);
                if (o != null && agora - o.optLong("at") < 20L * 60 * 1000) l.add(o);
            }
            java.util.Collections.sort(l, (a, b) -> Long.compare(a.optLong("at"), b.optLong("at")));
            for (JSONObject o : l) m.mapa.put(chave(o), o.optBoolean("v"));
            return m;
        }
        static String chave(JSONObject o) {
            String t = o.optString("t");
            return "ev".equals(t) ? "ev|" + o.optString("a") + "|" + o.optString("k") : "hb".equals(t) ? "hb|" + o.optString("id") + "|" + o.optString("d") : "ver".equals(t) ? "ver|" + o.optString("id") : "task|" + o.optString("id");
        }
        boolean tem(String k) { return mapa.containsKey(k); }
        boolean valor(String k) { return Boolean.TRUE.equals(mapa.get(k)); }
    }

    private static void enfeite(Item l, JSONObject x) {
        l.cor = x.optString("c");
        l.foco = x.optString("fo");
        l.focoCor = x.optString("fc");
        l.focoIcone = x.optString("fi");
    }

    private static JSONArray arr(JSONObject s, String k) {
        JSONArray a = s == null ? null : s.optJSONArray(k);
        return a != null ? a : new JSONArray();
    }

    /** Evento: degradê da categoria; com mais de 3 horas leva todas as informações, como o cartão da grade do site. */
    static Item evento(JSONObject x, Marcas m, boolean marcavel) {
        Item l = new Item();
        l.tipo = EVENTO;
        l.titulo = x.optString("t");
        l.atividade = x.optString("a");
        l.chave = x.optString("k");
        l.icone = x.optString("i", "calendar");
        l.bruto = x;
        enfeite(l, x);
        String key = "ev|" + l.atividade + "|" + l.chave;
        l.feito = m.tem(key) ? m.valor(key) : x.optInt("x") == 1;
        l.marcavel = marcavel && x.optInt("sh") != 1 && !l.atividade.isEmpty();
        String hora = x.optString("s") + "–" + x.optString("e"), pl = x.optString("pl"), cn = x.optString("cn");
        l.meta = hora + (!pl.isEmpty() ? " · " + pl : !cn.isEmpty() ? " · " + cn : "");
        int dur = min(x.optString("e")) - min(x.optString("s"));
        if (dur > 180) {
            l.longo = true;
            String tipo = "";
            JSONArray f = x.optJSONArray("f");
            for (int i = 0; f != null && i < f.length(); i++) {
                JSONArray q = f.optJSONArray(i);
                if (q != null && "Tipo".equals(q.optString(1))) tipo = q.optString(2);
            }
            boolean semana = false;
            for (int i = 0; f != null && i < f.length(); i++) {
                JSONArray q = f.optJSONArray(i);
                if (q != null && "Horário".equals(q.optString(1)) && q.optString(2).contains("toda semana")) semana = true;
            }
            l.detalhes.add(duracao(dur) + (tipo.isEmpty() ? "" : " · " + tipo) + (semana ? " · toda semana" : ""));
            String cp = x.optString("cat", cn), dc = x.optString("dc"), te = x.optString("te");
            if (!cp.isEmpty()) l.detalhes.add(cp);
            if (!dc.isEmpty() && !cp.contains(dc)) l.detalhes.add(dc);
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

    static Item tarefa(JSONObject x, Marcas m, String T) {
        Item l = new Item();
        l.tipo = TAREFA;
        l.id = x.optString("id");
        l.titulo = x.optString("t");
        l.icone = x.optString("i");
        l.bruto = x;
        enfeite(l, x);
        l.marcavel = !l.id.isEmpty();
        l.feito = m.tem("task|" + l.id) && m.valor("task|" + l.id);
        String d = x.optString("d"), cn = x.optString("cn"), q = "";
        if (!d.isEmpty()) {
            boolean atrasada = d.compareTo(T) < 0;
            q = atrasada ? "Atrasada" : dia(d, T);
            l.alerta = atrasada ? 2 : d.equals(T) ? 1 : 0;
        }
        if (!x.optString("tm").isEmpty()) q += " " + x.optString("tm");
        q = q.trim();
        l.meta = (q + (cn.isEmpty() ? "" : (q.isEmpty() ? "" : " · ") + cn)).trim();
        return l;
    }

    private static Item cabecalho(String texto, int cont, int alerta) {
        Item l = new Item();
        l.tipo = CABECALHO;
        l.titulo = texto;
        l.cont = cont;
        l.alerta = alerta;
        return l;
    }

    private static Item resumo(String texto, String icone, int destino) {
        Item l = new Item();
        l.tipo = RESUMO;
        l.titulo = texto;
        l.icone = icone;
        l.destino = destino;
        return l;
    }

    static int contaPendentes(JSONObject s, Marcas m, int pagina, String T) {
        int n = 0;
        if (pagina == TAREFAS) {
            JSONArray tk = arr(s, "tk");
            for (int i = 0; i < tk.length(); i++) {
                JSONObject x = tk.optJSONObject(i);
                if (x != null && !(m.tem("task|" + x.optString("id")) && m.valor("task|" + x.optString("id")))) n++;
            }
        }
        return n;
    }

    static Pagina pagina(int n, JSONObject s, Marcas m) { return pagina(n, s, m, 0); }

    /** Monta uma das páginas; `aba` vale para Tarefas (0 = A fazer, 1 = Coisas a ver). */
    static Pagina pagina(int n, JSONObject s, Marcas m, int aba) {
        Pagina r = new Pagina();
        String T = hoje(), A = agora();
        r.nome = NOMES[n];
        JSONArray ev = arr(s, "ev"), tk = arr(s, "tk"), dt = arr(s, "dt"), hb = arr(s, "hb"), nt = arr(s, "nt"), rv = arr(s, "rv"), ver = arr(s, "ver"), fin = arr(s, "fin");
        switch (n) {
            case HOJE: {
                int total = 0, feitos = 0;
                boolean achou = false;
                for (int i = 0; i < ev.length(); i++) {
                    JSONObject x = ev.optJSONObject(i);
                    if (x == null || !T.equals(x.optString("d"))) continue;
                    Item it = evento(x, m, true);
                    total++;
                    if (it.feito) feitos++;
                    else if (!achou && x.optString("e").compareTo(A) >= 0) { achou = true; r.rolarPara = r.itens.size(); }
                    r.itens.add(it);
                }
                ArrayList<Item> revs = new ArrayList<>();
                for (int i = 0; i < rv.length(); i++) {
                    JSONObject x = rv.optJSONObject(i);
                    if (x == null) continue;
                    Item it = new Item();
                    it.tipo = REV;
                    it.titulo = x.optString("t");
                    it.cor = x.optString("c");
                    it.icone = "repeat";
                    String q = "D+" + x.optInt("n") + (x.optInt("m") > 0 ? " · " + x.optInt("m") + " min" : "");
                    if (x.optString("d").compareTo(T) < 0) { q += " · atrasada"; it.alerta = 2; }
                    it.meta = q;
                    revs.add(it);
                }
                if (!revs.isEmpty()) { r.itens.add(cabecalho("Revisões", revs.size(), 0)); r.itens.addAll(revs); }
                int nt0 = 0;
                for (int i = 0; i < tk.length(); i++) {
                    JSONObject x = tk.optJSONObject(i);
                    if (x == null || x.optString("d").isEmpty() || x.optString("d").compareTo(T) > 0) continue;
                    if (!(m.tem("task|" + x.optString("id")) && m.valor("task|" + x.optString("id")))) nt0++;
                }
                int nh = 0, hf = 0;
                for (int i = 0; i < hb.length(); i++) {
                    JSONObject x = hb.optJSONObject(i);
                    if (x == null) continue;
                    String k = "hb|" + x.optString("id") + "|" + T;
                    boolean ok = m.tem(k) ? m.valor(k) : x.optInt("ok") == 1;
                    nh++; total++;
                    if (ok) { hf++; feitos++; }
                }
                if (nt0 > 0) r.itens.add(resumo(nt0 + (nt0 == 1 ? " tarefa para hoje" : " tarefas para hoje"), "tasks", TAREFAS));
                if (nh > 0) r.itens.add(resumo("Hábitos: " + hf + " de " + nh, "sprout", HABITOS));
                String A1 = mais(T, 1);
                int nx = 0, tot = 0;
                for (int i = 0; i < ev.length(); i++) { JSONObject x = ev.optJSONObject(i); if (x != null && A1.equals(x.optString("d"))) tot++; }
                for (int i = 0; i < ev.length() && nx < 4; i++) {
                    JSONObject x = ev.optJSONObject(i);
                    if (x == null || !A1.equals(x.optString("d"))) continue;
                    if (nx == 0) r.itens.add(cabecalho("Amanhã", tot, 0));
                    r.itens.add(evento(x, m, false));
                    nx++;
                }
                if (total > 0) { r.progresso = feitos * 100 / total; r.sub = feitos + "/" + total; }
                r.vazio = "Nada marcado para hoje.";
                break;
            }
            case TAREFAS: {
                String[] nomes = {"Atrasadas", "Hoje", "Próximos 7 dias", "Depois", "Sem prazo"};
                ArrayList<ArrayList<Item>> g = new ArrayList<>();
                for (int i = 0; i < nomes.length; i++) g.add(new ArrayList<Item>());
                int pend = 0;
                for (int i = 0; i < tk.length(); i++) {
                    JSONObject x = tk.optJSONObject(i);
                    if (x == null) continue;
                    Item it = tarefa(x, m, T);
                    if (!it.feito) pend++;
                    String d = x.optString("d");
                    int q = d.isEmpty() ? 4 : d.compareTo(T) < 0 ? 0 : d.equals(T) ? 1 : d.compareTo(mais(T, 7)) <= 0 ? 2 : 3;
                    g.get(q).add(it);
                }
                ArrayList<Item> vs = new ArrayList<>();
                for (int i = 0; i < ver.length(); i++) {
                    JSONObject x = ver.optJSONObject(i);
                    if (x == null) continue;
                    Item it = new Item();
                    it.tipo = VER;
                    it.id = x.optString("id");
                    it.titulo = x.optString("t");
                    it.marcavel = !it.id.isEmpty();
                    it.feito = m.tem("ver|" + it.id) && m.valor("ver|" + it.id);
                    String d = x.optString("d");
                    it.meta = ("Ext".equals(x.optString("o")) ? "Extracurricular" : "Faculdade") + (d.isEmpty() ? "" : " · " + dia(d, T));
                    it.alerta = 0;
                    vs.add(it);
                }
                int vp = 0;
                for (Item it : vs) if (!it.feito) vp++;
                r.abas = new String[]{"A fazer (" + pend + ")", "Coisas a ver (" + vp + ")"};
                r.aba = aba == 1 ? 1 : 0;
                if (r.aba == 0) {
                    for (int q = 0; q < nomes.length; q++) {
                        if (g.get(q).isEmpty()) continue;
                        r.itens.add(cabecalho(nomes[q], g.get(q).size(), q == 0 ? 2 : 0));
                        r.itens.addAll(g.get(q));
                    }
                    r.vazio = "Nenhuma tarefa pendente.";
                } else {
                    r.itens.addAll(vs);
                    r.vazio = "Nada a ver por enquanto.";
                }
                break;
            }
            case DATAS: {
                String ult = "";
                for (int i = 0; i < dt.length(); i++) {
                    JSONObject x = dt.optJSONObject(i);
                    if (x == null) continue;
                    String d = x.optString("d");
                    if (d.compareTo(T) < 0) continue;
                    if (!d.equals(ult)) { r.itens.add(cabecalho(dia(d, T), -1, d.equals(T) ? 1 : 0)); ult = d; }
                    Item it = new Item();
                    it.tipo = DATA;
                    it.titulo = x.optString("t");
                    it.cor = x.optString("c");
                    it.icone = "calendar";
                    it.bruto = null;
                    StringBuilder q = new StringBuilder();
                    for (String p : new String[]{x.optString("tm"), x.optString("k"), x.optString("pc")}) if (!p.isEmpty()) q.append(q.length() > 0 ? " · " : "").append(p);
                    it.meta = q.toString();
                    it.alerta = d.equals(T) ? 1 : 0;
                    r.itens.add(it);
                }
                if (!r.itens.isEmpty()) r.sub = String.valueOf(dt.length());
                r.vazio = "Nenhuma data por vir.";
                break;
            }
            case HABITOS: {
                int nh = 0, ok = 0;
                for (int i = 0; i < hb.length(); i++) {
                    JSONObject x = hb.optJSONObject(i);
                    if (x == null) continue;
                    String k = "hb|" + x.optString("id") + "|" + T;
                    Item it = new Item();
                    it.tipo = HABITO;
                    it.id = x.optString("id");
                    it.dia = T;
                    it.titulo = x.optString("t");
                    it.feito = m.tem(k) ? m.valor(k) : x.optInt("ok") == 1;
                    it.marcavel = !it.id.isEmpty();
                    String q = x.optString("tm");
                    if (x.optInt("m") > 0) q += (q.isEmpty() ? "" : " · ") + x.optInt("m") + " min";
                    it.meta = q;
                    nh++;
                    if (it.feito) ok++;
                    r.itens.add(it);
                }
                if (nh > 0) { r.progresso = ok * 100 / nh; r.sub = ok + "/" + nh; }
                r.vazio = "Nenhum hábito para hoje.";
                break;
            }
            case FINANCAS: {
                String ult = "";
                double total = 0;
                int nc = 0;
                for (int i = 0; i < fin.length(); i++) {
                    JSONObject x = fin.optJSONObject(i);
                    if (x == null) continue;
                    String d = x.optString("d");
                    if (!d.equals(ult)) { r.itens.add(cabecalho(dia(d, T), -1, d.equals(T) ? 1 : 0)); ult = d; }
                    Item it = new Item();
                    it.tipo = CONTA;
                    it.titulo = x.optString("t");
                    it.cor = x.optString("c");
                    it.icone = "wallet";
                    it.direita = x.optString("v");
                    it.meta = dm(d);
                    it.alerta = d.equals(T) ? 1 : 0;
                    total += x.optDouble("a", 0);
                    nc++;
                    r.itens.add(it);
                }
                if (nc > 0) {
                    r.sub = String.valueOf(nc);
                    r.nota = "R$ " + String.format(new Locale("pt", "BR"), "%,.2f", total) + " em 20 dias";
                }
                r.vazio = "Nenhuma conta nos próximos 20 dias.";
                break;
            }
            default: {
                for (int i = 0; i < nt.length(); i++) {
                    JSONObject x = nt.optJSONObject(i);
                    if (x == null) continue;
                    Item it = new Item();
                    it.tipo = NOTA;
                    it.id = x.optString("id");
                    it.titulo = x.optString("t");
                    it.cor = x.optString("c");
                    it.icone = x.optString("i", "note");
                    it.bruto = x;
                    enfeite(it, x);
                    long u = x.optLong("u");
                    String q = x.optString("k");
                    if (u > 0) { Calendar c = Calendar.getInstance(); c.setTimeInMillis(u); q += (q.isEmpty() ? "" : " · ") + dm(iso(c)); }
                    it.meta = q;
                    r.itens.add(it);
                }
                r.vazio = "Nenhuma nota ainda.";
            }
        }
        return r;
    }
}
