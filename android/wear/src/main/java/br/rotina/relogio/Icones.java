package br.rotina.relogio;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Desenha os mesmos ícones do site (traço de 1,7 em grade 24x24) a partir do desenho SVG que o resumo traz. */
final class Icones {
    private static final HashMap<String, String> BASE = new HashMap<>();
    private static final HashMap<String, Bitmap> CACHE = new HashMap<>();

    static {
        BASE.put("home", "<path d=\"M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z\"/><path d=\"M9 22V12h6v10\"/>");
        BASE.put("calendar", "<rect x=\"3\" y=\"4\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M16 2v4M8 2v4M3 10h18\"/>");
        BASE.put("tasks", "<path d=\"M9 11l3 3L22 4\"/><path d=\"M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11\"/>");
        BASE.put("sprout", "<path d=\"M12 21v-9\"/><path d=\"M12 12c0-4 3-6 7-6 0 4-3 6-7 6z\"/><path d=\"M12 15c0-3-2.2-4.5-5.5-4.5 0 3 2.2 4.5 5.5 4.5z\"/>");
        BASE.put("note", "<path d=\"M15 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V8z\"/><path d=\"M15 3v5h5M8 13h8M8 17h5\"/>");
        BASE.put("wallet", "<path d=\"M20 12V8a2 2 0 00-2-2H5a2 2 0 010-4h12\"/><path d=\"M4 6v12a2 2 0 002 2h14v-4\"/><path d=\"M18 12a2 2 0 000 4h4v-4z\"/>");
        BASE.put("check", "<path d=\"M20 6L9 17l-5-5\"/>");
        BASE.put("refresh", "<path d=\"M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5\"/>");
        BASE.put("help", "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.5 9a2.5 2.5 0 015 .5c0 1.5-2.5 2-2.5 3.5M12 17h.01\"/>");
        BASE.put("list", "<path d=\"M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01\"/>");
        BASE.put("pulse", "<path d=\"M22 12h-4l-3 9L9 3l-3 9H2\"/>");
        BASE.put("pill", "<path d=\"M10.5 20.5L20.5 10.5a4.95 4.95 0 10-7-7L3.5 13.5a4.95 4.95 0 107 7z\"/><path d=\"M8.5 8.5l7 7\"/>");
        BASE.put("grid", "<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>");
        BASE.put("repeat", "<path d=\"M17 1l4 4-4 4\"/><path d=\"M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4\"/><path d=\"M21 13v2a4 4 0 01-4 4H3\"/>");
        BASE.put("eye", "<path d=\"M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>");
        BASE.put("tag", "<path d=\"M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L2 12V2h10l8.6 8.6a2 2 0 010 2.8z\"/><circle cx=\"7\" cy=\"7\" r=\"1.5\"/>");
    }

    private static final Pattern ELEM = Pattern.compile("<(path|circle|ellipse|rect)\\b([^>]*?)/?>");
    private static final Pattern ATTR = Pattern.compile("([\\w:-]+)=\"([^\"]*)\"");
    private static final Pattern GIRO = Pattern.compile("rotate\\(\\s*([-\\d.]+)[ ,]+([-\\d.]+)[ ,]+([-\\d.]+)\\s*\\)");

    private Icones() {}

    /** Ícone pelo nome (o do site) em px x px, na cor dada; null se o resumo não trouxe o desenho. */
    static synchronized Bitmap icone(JSONObject mapa, String nome, int px, int cor) {
        if (nome == null || nome.isEmpty() || px < 4) return null;
        String chave = nome + "|" + px + "|" + cor;
        Bitmap b = CACHE.get(chave);
        if (b != null) return b;
        Bitmap r = null;
        try {
            if (nome.startsWith("e:")) {
                r = emoji(nome.substring(2), px);
            } else {
                String svg = mapa != null ? mapa.optString(nome, "") : "";
                if (svg.isEmpty()) svg = BASE.get(nome);
                if (svg != null && !svg.isEmpty()) {
                    r = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
                    Canvas cv = new Canvas(r);
                    cv.scale(px / 24f, px / 24f);
                    desenhar(cv, svg, cor);
                }
            }
        } catch (Exception e) {
            r = null;
        }
        if (r != null) {
            if (CACHE.size() > 160) CACHE.clear();
            CACHE.put(chave, r);
        }
        return r;
    }

    /** Círculo de marcar (como o do app): aro vazio, ou cheio com o visto. */
    static synchronized Bitmap marca(int px, boolean feito, int aro, int cheio) {
        String chave = "marca|" + px + "|" + feito + "|" + aro + "|" + cheio;
        Bitmap b = CACHE.get(chave);
        if (b != null) return b;
        Bitmap r = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(r);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float w = px * 0.075f, c = px / 2f;
        if (feito) {
            p.setStyle(Paint.Style.FILL);
            p.setColor(cheio);
            cv.drawCircle(c, c, c - w / 2f, p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(w);
            p.setColor(cheio);
            cv.drawCircle(c, c, c - w / 2f, p);
            cv.save();
            cv.translate(px * 0.2f, px * 0.2f);
            cv.scale(px * 0.6f / 24f, px * 0.6f / 24f);
            desenhar(cv, BASE.get("check"), 0xFFFFFFFF);
            cv.restore();
        } else {
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(w);
            p.setColor(aro);
            cv.drawCircle(c, c, c - w / 2f, p);
        }
        if (CACHE.size() > 160) CACHE.clear();
        CACHE.put(chave, r);
        return r;
    }

    private static Bitmap emoji(String e, int px) {
        Bitmap r = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(r);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTextSize(px * 0.82f);
        p.setTextAlign(Paint.Align.CENTER);
        Paint.FontMetrics fm = p.getFontMetrics();
        cv.drawText(e, px / 2f, px / 2f - (fm.ascent + fm.descent) / 2f, p);
        return r;
    }

    /** Traça o desenho SVG (elementos path, circle, ellipse e rect) na grade 24x24 do canvas. */
    private static void desenhar(Canvas cv, String svg, int cor) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(1.7f);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setColor(cor);
        Matcher m = ELEM.matcher(svg);
        while (m.find()) {
            HashMap<String, String> a = new HashMap<>();
            Matcher am = ATTR.matcher(m.group(2));
            while (am.find()) a.put(am.group(1), am.group(2));
            Path path = new Path();
            String tag = m.group(1);
            if (tag.equals("path")) {
                SvgPath.ler(a.get("d"), new Saida(path));
            } else if (tag.equals("circle")) {
                path.addCircle(num(a, "cx"), num(a, "cy"), num(a, "r"), Path.Direction.CW);
            } else if (tag.equals("ellipse")) {
                float cx = num(a, "cx"), cy = num(a, "cy"), rx = num(a, "rx"), ry = num(a, "ry");
                path.addOval(new RectF(cx - rx, cy - ry, cx + rx, cy + ry), Path.Direction.CW);
            } else {
                float x = num(a, "x"), y = num(a, "y"), w = num(a, "width"), h = num(a, "height");
                float rx = a.containsKey("rx") ? num(a, "rx") : 0f, ry = a.containsKey("ry") ? num(a, "ry") : rx;
                if (rx > 0 || ry > 0) path.addRoundRect(new RectF(x, y, x + w, y + h), rx, ry, Path.Direction.CW);
                else path.addRect(new RectF(x, y, x + w, y + h), Path.Direction.CW);
            }
            String tracejado = a.get("stroke-dasharray");
            if (tracejado != null && !tracejado.trim().isEmpty()) {
                String[] t = tracejado.trim().split("[ ,]+");
                float[] f = new float[t.length % 2 == 0 ? t.length : t.length * 2];
                try {
                    for (int i = 0; i < f.length; i++) f[i] = Float.parseFloat(t[i % t.length]);
                    p.setPathEffect(new DashPathEffect(f, 0));
                } catch (NumberFormatException e) {
                    p.setPathEffect(null);
                }
            } else {
                p.setPathEffect(null);
            }
            cv.save();
            String g = a.get("transform");
            if (g != null) {
                Matcher gm = GIRO.matcher(g);
                if (gm.find()) cv.rotate(Float.parseFloat(gm.group(1)), Float.parseFloat(gm.group(2)), Float.parseFloat(gm.group(3)));
            }
            cv.drawPath(path, p);
            cv.restore();
        }
    }

    private static float num(HashMap<String, String> a, String k) {
        String v = a.get(k);
        if (v == null) return 0f;
        try { return Float.parseFloat(v); } catch (NumberFormatException e) { return 0f; }
    }

    private static final class Saida implements SvgPath.Saida {
        private final Path p;
        Saida(Path p) { this.p = p; }
        @Override public void mover(float x, float y) { p.moveTo(x, y); }
        @Override public void linha(float x, float y) { p.lineTo(x, y); }
        @Override public void cubica(float x1, float y1, float x2, float y2, float x, float y) { p.cubicTo(x1, y1, x2, y2, x, y); }
        @Override public void quadratica(float x1, float y1, float x, float y) { p.quadTo(x1, y1, x, y); }
        @Override public void fechar() { p.close(); }
    }
}
