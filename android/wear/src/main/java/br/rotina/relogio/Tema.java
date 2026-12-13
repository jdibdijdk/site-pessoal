package br.rotina.relogio;

import android.graphics.Color;

import org.json.JSONObject;

/** Cores iguais às do site, no claro e no escuro. O tema segue o escolhido no site; no automático o relógio fica escuro. */
final class Tema {
    final boolean escuro;
    final int bg, card, tx, mut, mut2, line, line3, soft, acc, accs, accf, pbg, pfg, pbd, ink, ok, okd, atraso, hoje, aro;

    private Tema(boolean e) {
        escuro = e;
        bg = e ? 0xFF0F1218 : 0xFFF8FAFC;
        card = e ? 0xFF171B24 : 0xFFFFFFFF;
        tx = e ? 0xFFE8EBF3 : 0xFF18203A;
        mut = e ? 0xFFA4ACBD : 0xFF5B6478;
        mut2 = e ? 0xFF7C8599 : 0xFF8A93A6;
        line = e ? 0xFF242936 : 0xFFE8ECF2;
        line3 = e ? 0xFF323949 : 0xFFD9DFE8;
        soft = e ? 0xFF181C25 : 0xFFEEF2F7;
        acc = e ? 0xFF93ABFF : 0xFF3B57C9;
        accs = e ? 0xFF252E52 : 0xFFE8EDFB;
        accf = e ? 0xFF6A84E2 : 0xFF8EA5EA;          // barras de progresso
        pbg = e ? 0xFF34437A : 0xFFD3DEF8;            // botão principal (paleta pastel do site)
        pfg = e ? 0xFFE4EAFF : 0xFF1B2754;
        pbd = e ? 0xFF4A5B9F : 0xFFB9C9F2;
        ink = e ? 0xFFE8EBF3 : 0xFF1E2A5A;
        ok = e ? 0xFF3E8F6A : 0xFF8FD0B0;
        okd = e ? 0xFF5FD39D : 0xFF2F8F63;
        atraso = e ? 0xFFFF9E9E : 0xFFA64448;
        hoje = e ? 0xFFFFC98F : 0xFF8A4A10;
        aro = e ? 0xFF323949 : 0xFFCDD3DD;            // borda do círculo de marcar
    }

    static Tema de(JSONObject s) {
        String t = s == null ? "auto" : s.optString("th", "auto");
        return new Tema(!"light".equals(t));
    }

    /** "#RRGGBB" para cor; 0 se não for uma cor válida. */
    static int cor(String hex) {
        if (hex == null || !hex.matches("#[0-9a-fA-F]{6}")) return 0;
        return Color.parseColor(hex);
    }

    /** Mistura a sobre b (pa de 0 a 1), sempre opaca, como o color-mix do site. */
    static int mix(int a, int b, float pa) {
        float pb = 1f - pa;
        return Color.rgb(Math.round(Color.red(a) * pa + Color.red(b) * pb), Math.round(Color.green(a) * pa + Color.green(b) * pb), Math.round(Color.blue(a) * pa + Color.blue(b) * pb));
    }

    static int alfa(int cor, int a) { return (cor & 0x00FFFFFF) | (Math.max(0, Math.min(255, a)) << 24); }

    /** Intensidade do degradê em %: 15% no claro, 26% no escuro; cores claras (pastel) pedem mais no claro. */
    int degrade(int cor) {
        if (escuro) return 26;
        float l = (0.299f * Color.red(cor) + 0.587f * Color.green(cor) + 0.114f * Color.blue(cor)) / 255f;
        return l > .82f ? 42 : l > .68f ? 30 : 15;
    }

    /** Fundo da etiqueta do Foco e cor do texto/ícone dela (mesma conta do site). */
    int focoFundo(int fc) { return escuro ? mix(fc, card, .18f) : mix(fc, 0xFFFFFFFF, .11f); }
    int focoTexto(int fc) { return escuro ? mix(fc, 0xFFFFFFFF, .70f) : mix(fc, 0xFF0B1020, .75f); }
}
