package br.rotina.widgets;

/**
 * Lê o atributo "d" de um caminho SVG (os ícones do site) e entrega os traços a um {@link Saida}.
 * Sem nenhuma classe do Android, para poder ser testado no computador.
 * Aceita M L H V C S Q A Z, maiúsculos e minúsculos, com números colados ("a2 2 0 01-2-2").
 */
final class SvgPath {
    interface Saida {
        void mover(float x, float y);
        void linha(float x, float y);
        void cubica(float x1, float y1, float x2, float y2, float x, float y);
        void quadratica(float x1, float y1, float x, float y);
        void fechar();
    }

    private final String d;
    private int i;

    private SvgPath(String d) { this.d = d == null ? "" : d; }

    static void ler(String d, Saida s) { new SvgPath(d).correr(s); }

    private void pular() {
        while (i < d.length()) {
            char c = d.charAt(i);
            if (c == ' ' || c == ',' || c == '\n' || c == '\t' || c == '\r') i++; else break;
        }
    }

    private boolean temNumero() {
        pular();
        if (i >= d.length()) return false;
        char c = d.charAt(i);
        return c == '-' || c == '+' || c == '.' || (c >= '0' && c <= '9');
    }

    private float numero() {
        pular();
        int ini = i, n = d.length();
        if (i < n && (d.charAt(i) == '-' || d.charAt(i) == '+')) i++;
        while (i < n && d.charAt(i) >= '0' && d.charAt(i) <= '9') i++;
        if (i < n && d.charAt(i) == '.') {
            i++;
            while (i < n && d.charAt(i) >= '0' && d.charAt(i) <= '9') i++;
        }
        if (i < n && (d.charAt(i) == 'e' || d.charAt(i) == 'E')) {
            int j = i + 1;
            if (j < n && (d.charAt(j) == '-' || d.charAt(j) == '+')) j++;
            if (j < n && d.charAt(j) >= '0' && d.charAt(j) <= '9') {
                while (j < n && d.charAt(j) >= '0' && d.charAt(j) <= '9') j++;
                i = j;
            }
        }
        if (i == ini) { i = n; return 0f; } // dado quebrado: encerra sem travar
        try { return Float.parseFloat(d.substring(ini, i)); } catch (NumberFormatException e) { i = n; return 0f; }
    }

    private boolean bandeira() {
        pular();
        if (i < d.length() && (d.charAt(i) == '0' || d.charAt(i) == '1')) return d.charAt(i++) == '1';
        i = d.length();
        return false;
    }

    private void correr(Saida s) {
        char cmd = 0, ant = 0;
        float x = 0, y = 0, ix = 0, iy = 0, cx = 0, cy = 0; // posição, início do traço, último ponto de controle
        while (true) {
            pular();
            if (i >= d.length()) break;
            char ch = d.charAt(i);
            if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
                cmd = ch; i++;
                if (cmd == 'Z' || cmd == 'z') { s.fechar(); x = ix; y = iy; ant = 'Z'; continue; }
            } else if (cmd == 0 || cmd == 'Z' || cmd == 'z') {
                break;
            }
            if (!temNumero()) break;
            boolean rel = cmd >= 'a';
            char u = Character.toUpperCase(cmd);
            float ox = rel ? x : 0, oy = rel ? y : 0;
            switch (u) {
                case 'M': {
                    float nx = numero() + ox, ny = numero() + oy;
                    s.mover(nx, ny); x = nx; y = ny; ix = nx; iy = ny;
                    cmd = rel ? 'l' : 'L'; // pares seguintes viram linhas
                    break;
                }
                case 'L': {
                    float nx = numero() + ox, ny = numero() + oy;
                    s.linha(nx, ny); x = nx; y = ny;
                    break;
                }
                case 'H': { float nx = numero() + ox; s.linha(nx, y); x = nx; break; }
                case 'V': { float ny = numero() + oy; s.linha(x, ny); y = ny; break; }
                case 'C': {
                    float x1 = numero() + ox, y1 = numero() + oy, x2 = numero() + ox, y2 = numero() + oy, nx = numero() + ox, ny = numero() + oy;
                    s.cubica(x1, y1, x2, y2, nx, ny); cx = x2; cy = y2; x = nx; y = ny;
                    break;
                }
                case 'S': {
                    float x1 = (ant == 'C' || ant == 'S') ? 2 * x - cx : x, y1 = (ant == 'C' || ant == 'S') ? 2 * y - cy : y;
                    float x2 = numero() + ox, y2 = numero() + oy, nx = numero() + ox, ny = numero() + oy;
                    s.cubica(x1, y1, x2, y2, nx, ny); cx = x2; cy = y2; x = nx; y = ny;
                    break;
                }
                case 'Q': {
                    float x1 = numero() + ox, y1 = numero() + oy, nx = numero() + ox, ny = numero() + oy;
                    s.quadratica(x1, y1, nx, ny); x = nx; y = ny;
                    break;
                }
                case 'A': {
                    float rx = numero(), ry = numero(), rot = numero();
                    boolean grande = bandeira(), varre = bandeira();
                    float nx = numero() + ox, ny = numero() + oy;
                    arco(s, x, y, rx, ry, rot, grande, varre, nx, ny);
                    x = nx; y = ny;
                    break;
                }
                default:
                    i = d.length();
            }
            ant = u;
        }
    }

    /** Arco elíptico do SVG convertido em curvas cúbicas (nota F.6 da especificação). */
    static void arco(Saida s, float x1, float y1, float rx, float ry, float graus, boolean grande, boolean varre, float x2, float y2) {
        if (x1 == x2 && y1 == y2) return;
        rx = Math.abs(rx); ry = Math.abs(ry);
        if (rx == 0 || ry == 0) { s.linha(x2, y2); return; }
        double fi = Math.toRadians(graus), cf = Math.cos(fi), sf = Math.sin(fi);
        double dx = (x1 - x2) / 2.0, dy = (y1 - y2) / 2.0;
        double xp = cf * dx + sf * dy, yp = -sf * dx + cf * dy;
        double lam = (xp * xp) / ((double) rx * rx) + (yp * yp) / ((double) ry * ry);
        double rrx = rx, rry = ry;
        if (lam > 1) { double k = Math.sqrt(lam); rrx *= k; rry *= k; }
        double num = rrx * rrx * rry * rry - rrx * rrx * yp * yp - rry * rry * xp * xp;
        double den = rrx * rrx * yp * yp + rry * rry * xp * xp;
        double co = den == 0 ? 0 : Math.sqrt(Math.max(0, num / den));
        if (grande == varre) co = -co;
        double cxp = co * rrx * yp / rry, cyp = -co * rry * xp / rrx;
        double ccx = cf * cxp - sf * cyp + (x1 + x2) / 2.0, ccy = sf * cxp + cf * cyp + (y1 + y2) / 2.0;
        double t1 = ang(1, 0, (xp - cxp) / rrx, (yp - cyp) / rry);
        double dt = ang((xp - cxp) / rrx, (yp - cyp) / rry, (-xp - cxp) / rrx, (-yp - cyp) / rry);
        if (!varre && dt > 0) dt -= 2 * Math.PI;
        else if (varre && dt < 0) dt += 2 * Math.PI;
        int n = (int) Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9);
        if (n < 1) n = 1;
        double del = dt / n, t = 4.0 / 3.0 * Math.tan(del / 4);
        for (int k = 0; k < n; k++) {
            double a1 = t1 + k * del, a2 = a1 + del;
            double c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2);
            double[] p1 = {c1 - t * s1, s1 + t * c1}, p2 = {c2 + t * s2, s2 - t * c2}, p3 = {c2, s2};
            float[] o = new float[6];
            double[][] ps = {p1, p2, p3};
            for (int j = 0; j < 3; j++) {
                o[j * 2] = (float) (ccx + rrx * ps[j][0] * cf - rry * ps[j][1] * sf);
                o[j * 2 + 1] = (float) (ccy + rrx * ps[j][0] * sf + rry * ps[j][1] * cf);
            }
            s.cubica(o[0], o[1], o[2], o[3], k == n - 1 ? x2 : o[4], k == n - 1 ? y2 : o[5]);
        }
    }

    private static double ang(double ux, double uy, double vx, double vy) {
        return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    }
}
