"""Peças de modelagem dos prédios do campus: paredes com janelas rebaixadas, faixas, platibandas,
telhados e a oclusão assada nas cores dos vértices. Coordenadas (x = leste, y = altitude, z = sul), em metros."""
import math, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon


def rgb(c):
    if isinstance(c, tuple): return c
    return tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))


def mul(c, k): return tuple(min(1, max(0, v * k)) for v in rgb(c))
def mix(a, b, t): a, b = rgb(a), rgb(b); return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def area(r): return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2


def quadro(o, ang):
    """sistema local: u ao longo do rumo `ang` (graus, do leste para o sul), w 90 graus à direita dele"""
    a = math.radians(ang); ux, uz = math.cos(a), math.sin(a)
    f = lambda u, w=0: (o[0] + ux * u - uz * w, o[1] + uz * u + ux * w)
    f.ang = ang
    return f


def ret(f, u0, u1, w0, w1): return [f(u0, w0), f(u1, w0), f(u1, w1), f(u0, w1)]


def recuo(r, d):
    """polígono deslocado d metros para dentro (d < 0: para fora)"""
    s = 1 if area(r) > 0 else -1; n = len(r); out = []
    for i in range(n):
        p0, p1, p2 = r[i - 1], r[i], r[(i + 1) % n]
        def nn(a, b): ex, ez = b[0] - a[0], b[1] - a[1]; L = math.hypot(ex, ez) or 1; return (-ez / L * s, ex / L * s)
        a, b = nn(p0, p1), nn(p1, p2); bx, bz = a[0] + b[0], a[1] + b[1]; L = math.hypot(bx, bz) or 1; bx /= L; bz /= L
        k = d / max(.35, bx * a[0] + bz * a[1]); out.append((p1[0] + bx * k, p1[1] + bz * k))
    return out


def corta(r, nx, nz, d):
    """parte do polígono onde x*nx + z*nz >= d"""
    out = []
    for i in range(len(r)):
        a, b = r[i], r[(i + 1) % len(r)]; da, db = a[0] * nx + a[1] * nz - d, b[0] * nx + b[1] * nz - d
        if da >= 0: out.append(a)
        if (da >= 0) != (db >= 0): t = da / (da - db); out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def reamostra(p, n):
    s = [0]
    for i in range(1, len(p)): s.append(s[-1] + math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
    out = []; j = 1
    for k in range(n + 1):
        t = s[-1] * k / n
        while j < len(p) - 1 and s[j] < t: j += 1
        f = (t - s[j - 1]) / ((s[j] - s[j - 1]) or 1); out.append((p[j - 1][0] + (p[j][0] - p[j - 1][0]) * f, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * f))
    return out


VIDRO = [('#9dbccb', '#48606f'), ('#8aabbb', '#3f5665'), ('#adc6d0', '#536a76'), ('#7d9cad', '#394e5c')]
PERSIANA = ('#c9d0d0', '#a9b3b5')


class Malha:
    def __init__(self, nome, chao):
        self.nome, self.chao, self.v, self.n, self.c, self.f, self.solidos = nome, chao, [], [], [], [], []
        self.planta = None   # contorno no chão, quando não é o do primeiro volume
        self.rnd = random.Random(nome)

    # ---- faces
    def poli(self, pts, cor, normal=None):
        """polígono plano convexo; `cor` única ou uma por vértice; `normal` só decide o lado"""
        P = [Vector(p) for p in pts]; nm = Vector((0, 0, 0))
        for i in range(len(P)): nm += P[i].cross(P[(i + 1) % len(P)])
        if nm.length < 1e-7: return
        nm.normalize(); cs = cor if isinstance(cor, list) else [cor] * len(P)
        if normal is not None and nm.dot(Vector(normal)) < 0: P.reverse(); cs = cs[::-1]; nm = -nm
        b = len(self.v); self.v += [tuple(p) for p in P]; self.n += [tuple(nm)] * len(P); self.c += [rgb(c) for c in cs]
        for i in range(1, len(P) - 1): self.f.append((b, b + i, b + i + 1))

    def laje(self, r, y, cor, cima=True):
        """polígono horizontal qualquer (côncavo também)"""
        T = tessellate_polygon([[Vector((x, z, 0)) for x, z in r]]); b = len(self.v); up = 1 if cima else -1
        self.v += [(x, y, z) for x, z in r]; self.n += [(0, up, 0)] * len(r); self.c += [rgb(cor)] * len(r)
        for i, j, k in T:
            a, bb, cc = r[i], r[j], r[k]; s = (bb[0] - a[0]) * (cc[1] - a[1]) - (bb[1] - a[1]) * (cc[0] - a[0])
            self.f.append((b + i, b + j, b + k) if (s < 0) == cima else (b + i, b + k, b + j))

    def faixas(self, r, y, ang, passo, cores):
        """laje em faixas alternadas paralelas ao rumo ang (telhas metálicas)"""
        a = math.radians(ang); nx, nz = -math.sin(a), math.cos(a); d = [p[0] * nx + p[1] * nz for p in r]; k = 0; s = min(d)
        n = max(1, round((max(d) - s) / passo)); passo = (max(d) - s) / n
        for k in range(n):
            q = corta(corta(r, nx, nz, s + k * passo), -nx, -nz, -(s + (k + 1) * passo))
            if len(q) > 2: self.laje(q, y, cores[k % len(cores)])

    def caixa(self, f, u0, u1, w0, w1, y0, y1, cor, topo=None, fundo=False):
        self.prisma(ret(f, u0, u1, w0, w1), y0, y1, cor, topo, fundo)

    def prisma(self, r, y0, y1, cor, topo=None, fundo=False):
        s = 1 if area(r) > 0 else -1
        for i in range(len(r)):
            a, b = r[i], r[(i + 1) % len(r)]
            self.poli([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], cor, ((b[1] - a[1]) * s, 0, -(b[0] - a[0]) * s))
        self.laje(r, y1, topo or mul(cor, 1.04))
        if fundo: self.laje(r, y0, mul(cor, .8), False)

    def cilindro(self, x, z, r, y0, y1, cor, topo=None, n=14, r1=None):
        self.prisma([(x + math.cos(i / n * 2 * math.pi) * r, z + math.sin(i / n * 2 * math.pi) * r) for i in range(n)], y0, y1, cor, topo)

    # ---- parede com janelas
    def parede(self, a, b, y0, y1, cor, fora, fileiras=()):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < .02: return
        tx, tz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, nz = (tz, -tx) if fora > 0 else (-tz, tx); N = (nx, 0, nz)
        P = lambda u, y, d=0: (a[0] + tx * u + nx * d, y, a[1] + tz * u + nz * d)
        Q = lambda u0, u1, v0, v1, c, d=0, nn=N: self.poli([P(u0, v0, d), P(u1, v0, d), P(u1, v1, d), P(u0, v1, d)], c, nn)
        ys = y0
        for R in sorted(fileiras, key=lambda r: r['y'][0]):
            s, h = R['y']; vaos = self._vaos(L, R)
            if h > y1 or s < ys - .001 or not vaos: continue
            base = R.get('faixa', cor); Q(0, L, ys, s, cor); u = 0
            for g0, g1 in vaos + [(L, L)]:
                if g0 - u > .01: Q(u, g0, s, h, R.get('pilar', base))
                u = g1
            for g0, g1 in vaos: self._vao(P, Q, N, (tx, 0, tz), g0, g1, s, h, R, cor)
            ys = h
        Q(0, L, ys, y1, cor)

    def _vaos(self, L, R):
        if 'vaos' in R: return [(max(0, a if a >= 0 else L + a), min(L, b if b > 0 else L + b)) for a, b in R['vaos']]
        m0, m1 = R.get('margem', (1.2, 1.2)); util = L - m0 - m1
        if util < R.get('larg', 1): return []
        if 'passo' not in R: return [(m0, L - m1)]
        n = max(1, int(util / R['passo'] + .35)); p = util / n; w = min(R['larg'], p - .12)
        pula = R.get('pula', ())
        return [(m0 + p * (k + .5) - w / 2, m0 + p * (k + .5) + w / 2) for k in range(n) if not any(q0 <= m0 + p * (k + .5) <= q1 for q0, q1 in pula)]

    def _vao(self, P, Q, N, T, g0, g1, s, h, R, cor):
        d = R.get('fundo', .28); tipo = R.get('tipo', 'vidro'); cx = R.get('caixilho', '#d7dad8')
        up, side = (0, 1, 0), (T[0], 0, T[2]); rec = mul(cor, .82)
        self.poli([P(g0, s), P(g1, s), P(g1, s, -d), P(g0, s, -d)], mul(cor, 1.02), up)
        self.poli([P(g0, h), P(g1, h), P(g1, h, -d), P(g0, h, -d)], mul(cor, .7), (0, -1, 0))
        self.poli([P(g0, s), P(g0, h), P(g0, h, -d), P(g0, s, -d)], rec, side)
        self.poli([P(g1, s), P(g1, h), P(g1, h, -d), P(g1, s, -d)], rec, (-side[0], 0, -side[2]))
        r = self.rnd
        if tipo == 'brise':   # brises azuis verticais, com trechos de vidro aberto
            u = g0
            while u < g1 - .05:
                w = min(R.get('brise', 1.5), g1 - u); aberto = r.random() < R.get('aberto', .16)
                if aberto: Q(u, u + w, s, h, ['#22303d', '#22303d', '#4f6a7c', '#4f6a7c'], -d)
                else:
                    c = R['cores'][r.randrange(len(R['cores']))]
                    for k in range(2): Q(u + w * k / 2, u + w * (k + 1) / 2, s, h, mul(c, 1 if k else .82), -d)
                u += w
            return
        if tipo == 'vazio': Q(g0, g1, s, h, R.get('cor', '#2a3138'), -d); return
        folha = R.get('folha', 0); n = max(1, round((g1 - g0) / folha)) if folha else 1; w = (g1 - g0) / n
        for k in range(n):
            t, b = PERSIANA if r.random() < R.get('persiana', .12) else R.get('cor') or VIDRO[r.randrange(4)]
            Q(g0 + w * k, g0 + w * (k + 1), s, h, [b, b, t, t], -d)
        m = R.get('mont', .07); e = -d + .05
        for k in range(1, n): Q(g0 + w * k - m / 2, g0 + w * k + m / 2, s, h, cx, e)
        if R.get('travessa'): y = s + (h - s) * R['travessa']; Q(g0, g1, y - m / 2, y + m / 2, cx, e + .01)

    # ---- volumes
    def volume(self, r, y0, y1, cor, lados=None, teto='#cfcfca', platib=.6, esp=.3, platib_cor=None, solido=True, fundo=False):
        """prisma com fachadas: `lados` = {índice da aresta ou '*': fileiras}. y1 = laje; a platibanda sobe acima dela."""
        s = 1 if area(r) > 0 else -1; lados = lados or {}
        for i in range(len(r)):
            fi = lados.get(i, lados.get('*', ()))
            self.parede(r[i], r[(i + 1) % len(r)], y0, y1, cor, s, fi)
        if fundo: self.laje(r, y0, mul(cor, .75), False)
        if teto: self.laje(recuo(r, esp) if platib else r, y1, teto) if not callable(teto) else teto(recuo(r, esp) if platib else r, y1)
        if platib: self.platibanda(r, y1, platib, esp, platib_cor or cor)
        if solido: self.solidos.append((r, y1, platib))

    def platibanda(self, r, y, h, esp, cor):
        q = recuo(r, esp); s = 1 if area(r) > 0 else -1
        for i in range(len(r)):
            j = (i + 1) % len(r); a, b, c, d = r[i], r[j], q[j], q[i]; n = ((b[1] - a[1]) * s, 0, -(b[0] - a[0]) * s)
            self.poli([(a[0], y, a[1]), (b[0], y, b[1]), (b[0], y + h, b[1]), (a[0], y + h, a[1])], cor, n)
            self.poli([(d[0], y, d[1]), (c[0], y, c[1]), (c[0], y + h, c[1]), (d[0], y + h, d[1])], mul(cor, .9), (-n[0], 0, -n[2]))
            self.poli([(a[0], y + h, a[1]), (b[0], y + h, b[1]), (c[0], y + h, c[1]), (d[0], y + h, d[1])], mul(cor, 1.05), (0, 1, 0))

    def cinta(self, r, y0, y1, fora, cor, arestas=None):
        """faixa saliente em volta do prédio"""
        q = recuo(r, -fora); s = 1 if area(r) > 0 else -1
        for i in range(len(r)):
            if arestas is not None and i not in arestas: continue
            j = (i + 1) % len(r); a, b, c, d = r[i], r[j], q[j], q[i]; n = ((b[1] - a[1]) * s, 0, -(b[0] - a[0]) * s)
            self.poli([(d[0], y0, d[1]), (c[0], y0, c[1]), (c[0], y1, c[1]), (d[0], y1, d[1])], cor, n)
            self.poli([(a[0], y1, a[1]), (b[0], y1, b[1]), (c[0], y1, c[1]), (d[0], y1, d[1])], mul(cor, 1.06), (0, 1, 0))
            self.poli([(a[0], y0, a[1]), (b[0], y0, b[1]), (c[0], y0, c[1]), (d[0], y0, d[1])], mul(cor, .72), (0, -1, 0))
            if arestas is not None:
                for p, o in ((a, d), (b, c)): self.poli([(p[0], y0, p[1]), (o[0], y0, o[1]), (o[0], y1, o[1]), (p[0], y1, p[1])], cor, (p[0] - (a[0] + b[0]) / 2, 0, p[1] - (a[1] + b[1]) / 2))

    def pilares(self, a, b, y0, y1, passo, larg, prof, cor, fora, m0=0, m1=0):
        L = math.hypot(b[0] - a[0], b[1] - a[1]); tx, tz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, nz = (tz, -tx) if fora > 0 else (-tz, tx)
        n = max(1, round((L - m0 - m1) / passo)); p = (L - m0 - m1) / n
        for k in range(n + 1):
            u = min(L - larg / 2, max(larg / 2, m0 + k * p)); q = lambda du, d: (a[0] + tx * (u + du) + nx * d, a[1] + tz * (u + du) + nz * d)
            A, B, C, D = q(-larg / 2, 0), q(larg / 2, 0), q(larg / 2, prof), q(-larg / 2, prof)
            for (e, g, m) in ((D, C, (nx, 0, nz)), (C, B, (tx, 0, tz)), (A, D, (-tx, 0, -tz))):
                self.poli([(e[0], y0, e[1]), (g[0], y0, g[1]), (g[0], y1, g[1]), (e[0], y1, e[1])], cor, m)
            self.poli([(p_[0], y1, p_[1]) for p_ in (A, B, C, D)], mul(cor, 1.05), (0, 1, 0))

    # ---- telhados
    def quatro_aguas(self, r, y, alt, cor, beiral=.7, listra=1.1, cume=None):
        """telhado de 4 águas sobre um retângulo (r com 4 cantos), com beiral, espigões e telhas em faixas"""
        q = recuo(r, -beiral); la = math.dist(q[0], q[1]); lb = math.dist(q[1], q[2])
        if lb > la: q = q[1:] + q[:1]; la, lb = lb, la
        m = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        t = min(.5, (lb / 2 if cume is None else cume) / la); y -= .12
        e, d = m(q[0], q[3], .5), m(q[1], q[2], .5); R1, R2 = m(e, d, t), m(e, d, 1 - t)
        up = (0, 1, 0); V = lambda p, h=0: (p[0], y + h, p[1]); esc = mul(cor, .86)
        n = max(2, round(la / listra))
        for A, B, C, D in ((q[0], q[1], R1, R2), (q[2], q[3], R2, R1)):   # A-B beiral; C acima de A, D acima de B
            for k in range(n):
                a, b = m(A, B, k / n), m(A, B, (k + 1) / n)
                def topo(f):
                    f0 = math.dist(A, m(A, B, math.dist(e, R1) / la)) / la
                    if f <= f0: return m(A, C, f / f0 if f0 else 1), alt * (f / f0 if f0 else 1)
                    if f >= 1 - f0: g = (1 - f) / f0 if f0 else 1; return m(B, D, g), alt * g
                    return m(C, D, (f - f0) / (1 - 2 * f0)), alt
                (p, hp), (o, ho) = topo(k / n), topo((k + 1) / n)
                pts = [V(a), V(b), V(o, ho), V(p, hp)]
                if hp < 1e-6: pts = pts[:3]
                elif ho < 1e-6: pts = [pts[0], pts[1], pts[3]]
                self.poli(pts, cor if k % 2 else esc, up)
        for A, B, C in ((q[1], q[2], R2), (q[3], q[0], R1)): self.poli([V(A), V(B), V(C, alt)], mul(cor, .95), up)
        self.cinta(recuo(r, -beiral + .1), y - .28, y + .02, .1, mul('#e9e2d2', .95)); self.laje(q, y - .02, '#d8d0bf', False)

    def duas_aguas(self, f, u0, u1, w0, w1, y, alt, cor, listra=1.1, oitao='#efe9dc'):
        """telhado de 2 águas com a cumeeira ao longo de u"""
        n = max(2, round((u1 - u0) / listra)); wm = (w0 + w1) / 2; V = lambda u, w, h: (f(u, w)[0], y + h, f(u, w)[1])
        for a, b in ((w0, wm), (w1, wm)):
            for k in range(n):
                p, q = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
                self.poli([V(p, a, 0), V(q, a, 0), V(q, b, alt), V(p, b, alt)], cor if k % 2 else mul(cor, .86), (0, 1, 0))
        for u, s in ((u0, -1), (u1, 1)):
            a, b = f(0), f(1); self.poli([V(u, w0, 0), V(u, w1, 0), V(u, wm, alt)], oitao, ((b[0] - a[0]) * s, 0, (b[1] - a[1]) * s))
        self.laje(ret(f, u0, u1, w0, w1), y - .02, '#d8d0bf', False)

    def serra(self, f, u0, u1, w0, w1, y, n, alt, claro, escuro, sentido=1):
        """telhado em dente de serra: n dentes ao longo de w, com o vão de luz escuro"""
        p = (w1 - w0) / n; V = lambda u, w, h: (f(u, w)[0], y + h, f(u, w)[1]); o, e = f(0, 0), f(0, 1); d = (e[0] - o[0], 0, e[1] - o[1])
        for k in range(n):
            a, b = w0 + k * p, w0 + (k + 1) * p
            if sentido < 0: a, b = b, a
            self.poli([V(u0, a, 0), V(u1, a, 0), V(u1, b, alt), V(u0, b, alt)], claro, (0, 1, 0))
            self.poli([V(u0, b, 0), V(u1, b, 0), V(u1, b, alt), V(u0, b, alt)], escuro, (d[0] * sentido, 0, d[2] * sentido))
            for u, s in ((u0, -1), (u1, 1)):
                m = f(1, 0); self.poli([V(u, a, 0), V(u, b, 0), V(u, b, alt)], mul(claro, .93), ((m[0] - o[0]) * s, 0, (m[1] - o[1]) * s))

    def tinta(self, pts, y, cor): self.laje(pts, y, cor)

    def traco(self, a, b, larg, y, cor):
        L = math.dist(a, b); nx, nz = -(b[1] - a[1]) / L * larg / 2, (b[0] - a[0]) / L * larg / 2
        self.laje([(a[0] + nx, a[1] + nz), (b[0] + nx, b[1] + nz), (b[0] - nx, b[1] - nz), (a[0] - nx, a[1] - nz)], y, cor)

    def maquinas(self, f, u, w, y, n=1, m=1, tam=(1.7, 1.7), alt=1.3, passo=2.1, cor='#c9ced0'):
        """condensadoras de ar com a boca do ventilador"""
        for i in range(n):
            for j in range(m):
                a, b = u + i * passo, w + j * passo; self.caixa(f, a, a + tam[0], b, b + tam[1], y, y + alt, cor, '#b4babc')
                c = f(a + tam[0] / 2, b + tam[1] / 2); q = min(tam) * .4
                self.laje([(c[0] + math.cos(t * math.pi / 4) * q, c[1] + math.sin(t * math.pi / 4) * q) for t in range(8)], y + alt + .03, '#3a4247')


# rumo horizontal do sol do jogo (src/core/engine.js). As faces de costas para ele ganham o rebatimento
# claro do céu e das fachadas vizinhas, que o sombreamento em faixas não tem.
SOL = (.523, -.853)


def assar_oclusao(malhas, raios=26, alcance=11.0, forca=.6):
    """oclusão do céu por vértice (raios no hemisfério da normal contra todos os prédios e o chão), gravada na cor"""
    V, F = [], []
    for m in malhas: b = len(V); V += m.v; F += [tuple(b + i for i in f) for f in m.f]
    arv = BVHTree.FromPolygons(V, F); g = math.pi * (3 - math.sqrt(5)); dirs = []
    for i in range(raios): z = 1 - (i + .5) / raios; r = math.sqrt(1 - z * z); dirs.append((r * math.cos(g * i), r * math.sin(g * i), z))
    for m in malhas:
        centro = {}
        for f in m.f:
            c = [sum(m.v[i][k] for i in f) / 3 for k in range(3)]
            for i in f: centro.setdefault(i, []).append(c)
        cache = {}
        for i, (p, n) in enumerate(zip(m.v, m.n)):
            chave = tuple(round(q * 20) for q in p) + tuple(round(q * 4) for q in n)
            if chave not in cache:
                N = Vector(n); c = Vector([sum(q[k] for q in centro.get(i, [p])) / len(centro.get(i, [p])) for k in range(3)])
                T = N.orthogonal().normalized(); B = N.cross(T); d = c - Vector(p); 
                # laje: amostra longe da platibanda, senão a cobertura inteira escurece a partir dos cantos
                o = Vector(p) + (N * .8 + d.normalized() * min(4, d.length * .6) if n[1] > .9 and d.length > 1.5 else N * .06 + (d.normalized() * min(1.2, d.length * .4) if d.length > 1e-6 else d))
                livre = peso = 0
                for a, b, z in dirs:
                    q = T * a + B * b + N * z; k = z + .15; peso += k; hit = arv.ray_cast(o, q, alcance); dist = hit[3] if hit[0] is not None else None
                    if q.y < -.02: t = (o.y - m.chao) / -q.y; dist = min(dist, t) if dist is not None else t if t < alcance else None
                    livre += k * (1 if dist is None else min(1, max(0, dist) / alcance) ** .6)
                cache[chave] = livre / peso
            k = (1 - forca * (1 - cache[chave])) * (1 + .62 * max(0, min(1, -(n[0] * SOL[0] + n[2] * SOL[1]) * 1.6))); m.c[i] = tuple(min(1, v * k) for v in m.c[i])
