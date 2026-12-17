package br.rotina.widgets;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Color;

import org.json.JSONObject;

/** Cores iguais às do site, no claro e no escuro. O tema segue o que estiver escolhido no site (claro, escuro ou automático). */
final class Tema {
    final boolean escuro;
    final int card, tx, mut, mut2, line, line3, acc, accs, accf, pbg, pfg, pbd, aro, ink, ok, okd, soft, atraso, hoje;

    private Tema(boolean e) {
        escuro = e;
        card = e ? 0xFF171B24 : 0xFFFFFFFF;
        tx = e ? 0xFFE8EBF3 : 0xFF18203A;
        mut = e ? 0xFFA4ACBD : 0xFF5B6478;
        mut2 = e ? 0xFF7C8599 : 0xFF8A93A6;
        line = e ? 0xFF242936 : 0xFFE8ECF2;
        line3 = e ? 0xFF323949 : 0xFFD9DFE8;
        acc = e ? 0xFF93ABFF : 0xFF3B57C9;
        accs = e ? 0xFF252E52 : 0xFFE8EDFB;
        accf = e ? 0xFF6A84E2 : 0xFF8EA5EA;
        pbg = e ? 0xFF34437A : 0xFFD3DEF8;
        pfg = e ? 0xFFE4EAFF : 0xFF1B2754;
        pbd = e ? 0xFF4A5B9F : 0xFFB9C9F2;
        aro = e ? 0xFF323949 : 0xFFCDD3DD;
        ink = e ? 0xFFE8EBF3 : 0xFF1E2A5A;
        ok = e ? 0xFF3E8F6A : 0xFF8FD0B0;
        okd = e ? 0xFF5FD39D : 0xFF2F8F63;
        soft = e ? 0xFF181C25 : 0xFFEEF2F7;
        atraso = e ? 0xFFFF9E9E : 0xFFA64448;
        hoje = e ? 0xFFFFC98F : 0xFF8A4A10;
    }

    static Tema de(Context c, JSONObject s) {
        String t = s == null ? "auto" : s.optString("th", "auto");
        boolean sistema = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        return new Tema("dark".equals(t) || (!"light".equals(t) && sistema));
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
