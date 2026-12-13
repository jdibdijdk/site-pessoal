package br.rotina.relogio;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.ProtocolException;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Fala com o mesmo Firestore do site: baixa o resumo do relógio (rotina/&lt;chave&gt;_watch), a nota inteira
 * (rotina/&lt;chave&gt;_wn_&lt;id&gt;) e devolve as marcações feitas no relógio em rotina/&lt;chave&gt;_wcmd, que o site aplica sozinho.
 */
final class Dados {
    static final String PROJETO = "site-pessoal-b4b19";
    static final String API_KEY = "AIzaSyBU4owCJwloUlcfTP-cOeHjEo5hyzMH2tU";
    static final String CHAVE = "hRM2z3YEF6yPtTwKQyFMIAQs551d6Jwh";
    private static final String BASE = "https://firestore.googleapis.com/v1/projects/" + PROJETO + "/databases/(default)/documents/rotina/";
    private static final long SETE_DIAS = 7L * 24 * 3600 * 1000;

    private Dados() {}

    private static String url(String nome) { return BASE + CHAVE + "_" + nome; }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("relogio", Context.MODE_PRIVATE); }

    /** Última cópia guardada (ou null). */
    static JSONObject cache(Context c) {
        String s = prefs(c).getString("json", null);
        if (s == null) return null;
        try { return new JSONObject(s); } catch (Exception e) { return null; }
    }

    static long baixadoEm(Context c) { return prefs(c).getLong("baixado", 0); }

    private static String ler(HttpURLConnection con) throws Exception {
        InputStream in = con.getInputStream();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[8192];
        int n;
        while ((n = in.read(b)) > 0) out.write(b, 0, n);
        return out.toString(StandardCharsets.UTF_8.name());
    }

    private static String campo(String doc, String nome) throws Exception {
        return new JSONObject(doc).getJSONObject("fields").getJSONObject(nome).getString("stringValue");
    }

    /** Baixa o resumo; devolve true se deu certo. Roda fora da linha principal. */
    static boolean baixar(Context c) {
        enviar(c); // marcações que ficaram sem enviar saem primeiro
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(url("watch") + "?key=" + API_KEY).openConnection();
            con.setConnectTimeout(10000);
            con.setReadTimeout(20000);
            if (con.getResponseCode() != 200) { prefs(c).edit().putString("erro", "HTTP " + con.getResponseCode()).apply(); return false; }
            String json = campo(ler(con), "json");
            new JSONObject(json); // confere se é válido antes de guardar
            prefs(c).edit().putString("json", json).putLong("baixado", System.currentTimeMillis()).remove("erro").apply();
            return true;
        } catch (Exception e) {
            prefs(c).edit().putString("erro", String.valueOf(e.getMessage())).apply();
            return false;
        } finally {
            if (con != null) con.disconnect();
        }
    }

    static String erro(Context c) { return prefs(c).getString("erro", ""); }

    /** HTML da nota inteira (ou null se o site ainda não enviou). */
    static String baixarNota(String id) {
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(url("wn_" + URLEncoder.encode(id, "UTF-8")) + "?key=" + API_KEY).openConnection();
            con.setConnectTimeout(10000);
            con.setReadTimeout(20000);
            if (con.getResponseCode() != 200) return null;
            return campo(ler(con), "h");
        } catch (Exception e) {
            return null;
        } finally {
            if (con != null) con.disconnect();
        }
    }

    /* ---------- marcações feitas no relógio ---------- */

    static synchronized JSONArray ops(Context c) {
        try { return new JSONArray(prefs(c).getString("ops", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    /** Guarda a marcação (tarefa, evento ou hábito) e tenta enviar. Devolve o instante usado como ordem. */
    static synchronized long marcar(Context c, JSONObject op) {
        try {
            long ultimo = prefs(c).getLong("ultimoAt", 0);
            long at = Math.max(System.currentTimeMillis(), ultimo + 1);
            op.put("at", at);
            JSONArray antigas = ops(c), novas = new JSONArray();
            long corte = System.currentTimeMillis() - SETE_DIAS;
            int ini = Math.max(0, antigas.length() - 59);
            for (int i = ini; i < antigas.length(); i++) {
                JSONObject o = antigas.optJSONObject(i);
                if (o != null && o.optLong("at") > corte) novas.put(o);
            }
            novas.put(op);
            prefs(c).edit().putString("ops", novas.toString()).putLong("ultimoAt", at).putBoolean("pendente", true).apply();
            return at;
        } catch (Exception e) {
            return 0;
        }
    }

    static boolean pendente(Context c) { return prefs(c).getBoolean("pendente", false); }

    /** Envia a lista de marcações para o site; true se não há nada pendente. */
    static boolean enviar(Context c) {
        if (!pendente(c)) return true;
        HttpURLConnection con = null;
        try {
            long versao = prefs(c).getLong("ultimoAt", 0);
            String json = ops(c).toString();
            JSONObject f = new JSONObject();
            f.put("json", new JSONObject().put("stringValue", json));
            f.put("updated", new JSONObject().put("integerValue", String.valueOf(System.currentTimeMillis())));
            byte[] corpo = new JSONObject().put("fields", f).toString().getBytes(StandardCharsets.UTF_8);
            String u = url("wcmd") + "?key=" + API_KEY + "&updateMask.fieldPaths=json&updateMask.fieldPaths=updated";
            con = (HttpURLConnection) new URL(u).openConnection();
            try {
                con.setRequestMethod("PATCH");
            } catch (ProtocolException e) {
                con.setRequestMethod("POST");
                con.setRequestProperty("X-HTTP-Method-Override", "PATCH");
            }
            con.setConnectTimeout(10000);
            con.setReadTimeout(15000);
            con.setDoOutput(true);
            con.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            OutputStream o = con.getOutputStream();
            o.write(corpo);
            o.close();
            int cod = con.getResponseCode();
            if (cod >= 200 && cod < 300) {
                // se outra marcação entrou durante o envio, continua pendente
                if (prefs(c).getLong("ultimoAt", 0) == versao) prefs(c).edit().putBoolean("pendente", false).apply();
                return true;
            }
            return false;
        } catch (Exception e) {
            return false;
        } finally {
            if (con != null) con.disconnect();
        }
    }
}
