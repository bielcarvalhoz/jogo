"""Os prédios do campus, com medidas tiradas das vistas 3D do Google Earth (plantas a ~1 m, alturas a ~1 m)
e conferidas por sobreposição do arame na mesma câmera. y = altitude do Earth, em metros."""
import math
from malha import Malha, quadro, ret, recuo, corta, reamostra, mul, mix
from malha import area

BRANCO, CREME, CONCRETO, VERM = '#eef0ee', '#efe9dc', '#b9bab4', '#d5202f'
TELHA, TELHA2 = '#d9663a', '#c95a33'
LAJE, LAJE_C = '#d9dad5', '#c6c7c2'
JAN = dict(tipo='vidro', folha=1.05, travessa=.62)


def andares(topo, pe, n, alt, **k): return [dict(y=(topo - pe * i - alt, topo - pe * i), **k) for i in range(n)]


def vermelho():
    m = Malha('b3', 746.1); f = quadro((-296.8, 122.8), 51.1); parede, brise = '#d0d5d6', '#dcdfdb'
    T = ret(f, 0, 142, 0, 28.5); B = ret(f, 21, 121, 0, 28.5); C = ret(f, 54, 88, .5, 28); P = ret(f, 63.5, 77.5, 8, 20); W = ret(f, 27, 42, 4, 22)
    jan = dict(larg=3.1, passo=4.18, margem=(.6, .6), folha=1.03, travessa=.66, fundo=.55)
    # embasamento: térreo entre pilares, com a grande faixa vermelha na platibanda
    # (na rua entre o Vermelho e o Rubi o térreo é de venezianas metálicas, com uma fita de janelas baixas rente ao jardim)
    ven = dict(larg=3.5, passo=4.18, margem=(.6, .6), tipo='vazio', fundo=.14)
    rua = [dict(y=(743.9, 744.95), larg=3.1, passo=4.18, margem=(.6, .6), folha=1.03, fundo=.3), dict(y=(745.7, 750.1), cor='#8f979a', **ven)]
    m.volume(T, 741, 755.2, '#f2f5f5', {'*': [dict(y=(747.2, 749.6), **jan), dict(y=(750.6, 753.0), **jan)], 0: rua}, '#8d9296', 1.0, .35, VERM)
    s = 1 if (T[2][0] - T[1][0]) * (T[1][1] - T[0][1]) - (T[2][1] - T[1][1]) * (T[1][0] - T[0][0]) < 0 else -1; L = math.dist(T[0], T[1]); tx, tz = (T[1][0] - T[0][0]) / L, (T[1][1] - T[0][1]) / L; nx, nz = tz * s, -tx * s
    q = lambda u, y: (T[0][0] + tx * u - nx * .1, y, T[0][1] + tz * u - nz * .1)
    for a, b in m._vaos(L, rua[1]):
        for k in range(9): y = 745.9 + .47 * k; m.poli([q(a, y), q(b, y), q(b, y + .2), q(a, y + .2)], '#b9c0c2', (nx, 0, nz))
    m.cinta(T, 743.0, 743.5, .35, '#8f8f88', arestas=(0,))
    m.cinta(T, 753.9, 756.25, .5, VERM)
    for i in (0, 2): m.pilares(T[i], T[(i + 1) % 4], 743, 753.9, 4.18, .55, .5, brise, 1)
    # bloco principal: três andares de janelas atrás dos brises de concreto
    m.volume(B, 755.2, 769.4, parede, {'*': [dict(y=(757.0, 759.5), **jan), dict(y=(761.1, 763.6), **jan), dict(y=(765.0, 767.2), **jan)]}, '#a7a59c', .8, .35, VERM)
    m.cinta(B, 768.0, 770.2, .55, VERM)
    for i in (0, 2): m.pilares(B[i], B[(i + 1) % 4], 756.2, 768.0, 4.18, .6, .8, brise, 1)
    for i in (1, 3): m.pilares(B[i], B[(i + 1) % 4], 756.2, 768.0, 4.75, .6, .5, brise, 1)
    # bloco central, com pórticos altos de concreto
    m.volume(C, 769.4, 778, CONCRETO, {'*': [dict(y=(771.2, 776.4), larg=3.3, passo=4.2, margem=(.5, .5), folha=1.1, travessa=.5, fundo=.9)]}, '#a9a79e', .7, .5, '#c9c9c2')
    m.volume(P, 778, 787.6, '#8f9a9f', {}, '#b6b6b0', .7, .35)
    for u in (66, 70.5, 75): m.traco(f(u, 8.5), f(u, 19.5), .5, 787.7, '#8b8d8a')
    for i in range(4): m.cinta(P, 780.4 + 2.2 * i, 780.52 + 2.2 * i, .06, '#74807f')
    m.maquinas(f, 56, 3, 778.05, 2, 3); m.maquinas(f, 80, 4, 778.05, 2, 2); m.caixa(f, 80, 86, 14, 24, 778, 781, CONCRETO)
    m.volume(W, 769.4, 776.8, '#c3c5c0', {0: [dict(y=(772, 774), larg=2.6, passo=4, folha=1.3)]}, BRANCO, .35, .3)
    m.traco(f(30, 13), f(39, 13), 1.0, 776.9, '#6d7274')
    m.caixa(f, 43.5, 53, 8, 12, 769.4, 773.2, CONCRETO); m.maquinas(f, 43.6, 14, 769.45, 4, 4, alt=1.8)
    m.caixa(f, 86.5, 90, 2, 8, 769.4, 776.2, CONCRETO); m.caixa(f, 88.5, 92, 18, 27, 769.4, 774, CONCRETO)
    m.caixa(f, -1.8, 1.8, 24, 28, 743, 757.4, '#b9bfc0'); m.caixa(f, 139, 143, .5, 5, 743, 758.6, '#b9bfc0')
    # heliponto da cobertura
    h = lambda u, w: f(109.3 + u, 14.2 + w); y = 769.9; az, br = '#3d8fdd', '#eef4f8'
    m.caixa(f, 98.2, 120.6, 1.2, 27.4, 769.4, y, az, az); Y = y + .07
    for r, l in ((9.6, .5), (6.9, .32)):
        k = [h(-r, -r), h(r, -r), h(r, r), h(-r, r)]
        for i in range(4): m.traco(k[i], k[(i + 1) % 4], l, Y, br)
    t = [h(-3.6, 3.2), h(3.6, 3.2), h(0, -4.4)]
    for i in range(3): m.traco(t[i], t[(i + 1) % 3], .5, Y, br)
    for a, b in (((-1.1, -.9), (-1.1, 2.1)), ((1.1, -.9), (1.1, 2.1)), ((-1.1, .6), (1.1, .6))): m.traco(h(*a), h(*b), .42, Y + .01, br)
    # cobertura metálica azulada da calçada sudoeste
    p = lambda u, w, y: (f(u, w)[0], y, f(u, w)[1])
    for k in range(21):
        u = 41 + 3 * k; m.poli([p(u, 28.9, 751.8), p(u + 3, 28.9, 751.8), p(u + 3, 36.2, 749.3), p(u, 36.2, 749.3)], '#6d97b8' if k % 2 else '#7ea6c4', (0, 1, 0))
        m.poli([p(u, 28.9, 751.7), p(u + 3, 28.9, 751.7), p(u + 3, 36.2, 749.2), p(u, 36.2, 749.2)], '#56748b', (0, -1, 0))
    for k in range(8): m.caixa(f, 41.2 + 8.9 * k, 41.45 + 8.9 * k, 35.8, 36.05, 740, 749.25, '#8b969c')
    return m


def rubi():
    m = Malha('b5', 746.1); f = quadro((-275.5, 68.1), 50.1); R = ret(f, 0, 110.4, 0, 33); I = ret(f, 1.2, 109.2, 1.6, 31.4)
    jan = dict(larg=3.3, passo=3.72, margem=(1, 1), folha=.83, travessa=.5, fundo=.3, caixilho='#c3c9ca')
    m.volume(R, 738, 751.6, '#e6e6e1', {'*': [dict(y=(741.2, 743.8), larg=2.6, passo=4.4, folha=.87), dict(y=(746.9, 750.4), **jan)]}, None, 0)
    m.cinta(R, 745.2, 746.0, .22, '#b3283d'); m.cinta(R, 751.0, 751.7, 1.1, '#dfe1de')
    m.volume(I, 751.6, 754.6, '#7f888c', {'*': [dict(y=(752.0, 754.1), larg=4.6, passo=5.1, folha=1.5, fundo=.2, caixilho='#59636a')]}, None, 0, solido=False)
    m.cinta(I, 753.9, 754.7, .15, '#b3283d')
    q = recuo(R, -1.3); m.laje(q, 754.7, '#b9bdbc', False)
    m.volume(q, 754.7, 756.2, '#f1f2ef', {}, '#eceeea', .22, .35, solido=False); m.solidos.append((R, 756.2))
    for u, w, a, b in ((40, 4, 5, 3), (47, 9, 5, 3), (44, 15, 6, 4), (52, 14, 3, 6), (56, 5, 3, 6), (57, 16, 4, 5), (62, 6, 5, 3), (63, 13, 5, 3), (62, 22, 6, 3), (30, 24, 4, 3), (20, 14, 5, 4), (24, 6, 3, 3), (13, 5, 5, 3), (96, 5, 3, 2.4), (99, 8, 3, 2.4), (92, 24, 3, 3), (96, 24, 3, 3)):
        m.tinta(ret(f, u, u + b, w, w + a), 756.26, '#9d9f97')
    for u in range(6, 108, 6): m.traco(f(u, .8), f(u, 32.2), .1, 756.24, '#c9ccc6')
    m.caixa(f, 74, 84, 29.5, 34, 756.2, 758.4, '#e9eae5'); m.caixa(f, 13, 13.6, 9, 14, 756.2, 757.2, '#d2d5d2')
    return m


def prata():
    m = Malha('b6', 737.5); f = quadro((-436, 118.9), -19.1); R = ret(f, 0, 104, -30, 0); cor = '#f0efe9'
    jan = dict(larg=2.25, passo=2.86, margem=(3.2, 3.2), folha=1.12, travessa=.6, fundo=.34, caixilho='#aeb8bd')
    S = [dict(y=(737.9, 740.4), vaos=[(6, 12), (44, 60), (90, 96)], folha=1.5)] + andares(765.3, 4.2, 6, 2.1, **jan)
    N = [dict(y=(y - .75, y), vaos=[(4, 11), (13, 20), (29, 36), (38, 41), (-41, -38), (-36, -29), (-20, -13), (-11, -4)], tipo='vazio', fundo=.3) for y in [764.6 - 4.2 * k for k in range(6)]]
    L = [dict(y=(y - 1.6, y), vaos=[(9, 12.4), (17, 20.4)], folha=1.1) for y in [764.9 - 4.2 * k for k in range(6)]]
    #  arestas: 0 = norte (w -30), 1 = leste, 2 = sul (w 0), 3 = oeste
    m.volume(R, 733, 766.4, cor, {0: N, 1: L, 2: S, 3: L}, '#d3d8d8', .75, .35, '#e6e6e0')
    for k in range(6): m.cinta(R, 762.4 - 4.2 * k, 762.52 - 4.2 * k, .05, '#cfd0ca', arestas=(0, 1, 3))
    m.traco(f(.6, -11), f(46, -11), .5, 766.5, '#b9bfbf'); m.traco(f(60, -11), f(103.4, -11), .5, 766.5, '#b9bfbf')
    for u in (18, 37, 67, 86): m.traco(f(u, -29.5), f(u, -.5), .14, 766.48, '#b6bcbb')
    # torre da escada ao norte (entra na planta: a entrada do -2 fica ao pé dela) e casa de máquinas
    m.planta = [f(0, -30), f(44, -30), f(44, -32.2), f(60.4, -32.2), f(60.4, -30), f(104, -30), f(104, 0), f(0, 0)]
    t = [dict(y=(769.6 - 3.55 * k - 1.9, 769.6 - 3.55 * k), larg=2.3, passo=2.9, margem=(1, 1), folha=1.15, travessa=.5) for k in range(8)]
    m.volume(ret(f, 47, 57.4, -32.2, -29.4), 733, 771, cor, {0: t}, '#d3d8d8', .4)
    for u in (44, 57.4): m.volume(ret(f, u, u + 3, -32.1, -26), 733, 772.2, '#e8e8e2', platib=0, teto='#d8dad5')
    m.volume(ret(f, 45, 60, -26, -17), 766.4, 771.4, '#dfe0da', {2: [dict(y=(767.8, 769), larg=1.6, passo=4)]}, '#c9ccc8', .5)
    m.maquinas(f, 47, -25, 771.45, 4, 1); m.cilindro(*f(58.4, -29), .12, 772, 779, '#aab0b3', n=5); m.cilindro(*f(46, -29), .1, 772, 777, '#aab0b3', n=5)
    for u0, u1 in ((-1.6, 3.6), (100.4, 105.6)): m.caixa(f, u0, u1, -27.5, -22, 733, 770.4, '#e4e4dd')
    for u in (4, 7, 10, 13): m.cilindro(*f(u, -2.5), .5, 766.4, 767.6, '#6d7577', n=8)
    # pilotis da entrada sul e marquise
    m.caixa(f, 42, 62, 0, 4.5, 741.2, 741.75, '#dfe1dd', fundo=True)
    for u in (42.6, 48.8, 55, 61.2): m.caixa(f, u - .2, u + .2, 3.8, 4.2, 735, 741.2, '#c3c8c8')
    return m


def azul():
    m = Malha('b17', 762.1); f = quadro((-104, -127), 26.7); T = ret(f, 4, 57.5, 0, 14); faixa, az = '#f4f1ea', ['#2f8fe6', '#4aa3ee', '#2a82d6', '#5fb0f0', '#3b98e8']
    n = [dict(y=(767.35 + 3.55 * k, 769.95 + 3.55 * k), margem=(.7, .7), tipo='brise', cores=az, fundo=.35, brise=1.55, aberto=.07) for k in range(8)]
    n = [dict(y=(762.5, 765.7), margem=(1.2, 1.2), folha=1.55, fundo=1.0, mont=.1, caixilho='#cfd3d2')] + n[:-1] + [dict(n[-1], y=(767.35 + 3.55 * 7, 794.6))]
    s = [dict(y=(767.6 + 3.55 * k, 768.25 + 3.55 * k), vaos=[(.8, 17.5), (-20.6, -.8)], tipo='vazio', cor='#27313b', fundo=.25) for k in range(1, 8)]
    m.volume(T, 757, 795, '#a9bccf', {0: n, 2: s}, '#b9beb9', .5, .3, faixa)
    m.pilares(T[0], T[1], 760, 766.1, 5.2, .55, .35, '#b98577', 1); m.cinta(T, 761.2, 762.3, .25, '#b9a68c', arestas=(0,))
    for k in range(9): y = 766.1 + 3.55 * k; m.cinta(T, y, y + 1.15, .38, faixa, arestas=(0,))
    for k in range(9): m.cinta(T, 766.3 + 3.55 * k, 766.45 + 3.55 * k, .06, '#8ea4b8', arestas=(1, 2, 3))
    # poço da escada a sudoeste e a junta recuada ao lado dele
    c = [dict(y=(767.8 + 3.55 * k, 768.8 + 3.55 * k), vaos=[(1.6, 2.7), (3.6, 4.7), (6.0, 7.1), (8.4, 9.5)], folha=1.1) for k in range(8)]
    m.volume(ret(f, 27, 39, 13.9, 19), 757, 798, '#7f9fc4', {2: c + [dict(y=(796.4, 797.4), vaos=[(1.4, 5), (6.6, 10.6)])]}, '#b9beb9', .5)
    m.caixa(f, 24.6, 27, 13.5, 14.6, 762, 797, '#4f77a6')
    # embasamento sudoeste, dois andares envidraçados
    e = [dict(y=(763.4, 765.6), larg=2.3, passo=2.9, margem=(1, 1), folha=1.15), dict(y=(767.5, 769.6), larg=2.3, passo=2.9, margem=(1, 1), folha=1.15)]
    m.volume(ret(f, 4, 57.5, 14, 26), 757, 770.6, '#b4c5d6', {1: e, 2: e, 3: e}, '#c7cac4', .6, .3, '#dfe4e6')
    m.tinta([f(38, 15), f(56.5, 15), f(56.5, 25), f(50, 25)], 770.68, '#a8adab')
    # coroamento: base do letreiro e estrutura
    m.volume(ret(f, 17, 47, 2.2, 13), 795, 798.2, '#dfe0da', {0: [dict(y=(796.1, 797.3), vaos=[(6, 24)], tipo='vazio')]}, '#b9beb9', .3)
    m.caixa(f, 28, 38, 5, 11, 798.2, 801.5, '#c3c8c6'); m.maquinas(f, 40, 5, 798.25, 2, 2)
    for u in range(19, 49, 4):
        m.caixa(f, u, u + .22, 1.0, 1.22, 795, 804, '#9aa4a9'); p = lambda a, w, y: (f(a, w)[0], y, f(a, w)[1])
        m.poli([p(u, 1.2, 803.6), p(u + .2, 1.2, 803.6), p(u + .2, 5.5, 798.2), p(u, 5.5, 798.2)], '#9aa4a9', (0, 1, 0)); m.poli([p(u, 1.2, 803.55), p(u + .2, 1.2, 803.55), p(u + .2, 5.5, 798.15), p(u, 5.5, 798.15)], '#7d868b', (0, -1, 0))
    m.caixa(f, 17.6, 48.9, .55, .95, 798.0, 804.4, '#b51f33')
    m.cilindro(*f(33, 9), .18, 801.5, 812, '#aab0b3', n=6); m.cilindro(*f(44, 11), .12, 798, 808, '#aab0b3', n=5)
    return m


def cti():
    m = Malha('b0', 768.9); chapa, junta = '#d3dade', '#a4b0b6'; t1, t2 = '#e4d9bf', '#cfc0a0'
    I = [(89, -153), (95, -161), (104, -168), (118, -171.5), (131, -171), (145, -165), (160, -155), (182, -138), (176, -139), (161, -107)]
    ext = [(58, -158), (80, -178), (92, -192), (105, -197), (122, -198), (140, -195), (155, -188), (168, -178), (178, -165), (185, -150), (187, -137)]
    int_ = [(82, -142), (89, -153), (95, -161), (104, -168), (118, -171.5), (131, -171), (145, -165), (160, -155), (182, -138)]
    e, i = reamostra(ext, 48), reamostra(int_, 48); O = e + i[::-1]
    grade = lambda a, b: [dict(y=(y, y + .16), margem=(.05, .05), tipo='vazio', cor='#8b979d', fundo=.06) for y in range(a, b, 3)]
    # anel externo: paredes de chapa e cobertura de telhas em leque
    for k in range(48):
        for a, b, s in ((e[k], e[k + 1], 1),): m.parede(a, b, 762, 777, chapa, s if (b[0] - a[0]) * (-140 - a[1]) - (b[1] - a[1]) * (130 - a[0]) > 0 else -s, [dict(y=(765 + 3 * j, 765.14 + 3 * j), margem=(0.01, .01), tipo='vazio', cor=junta, fundo=.05) for j in range(4)])
        m.poli([(p[0], 776.2, p[1]) for p in (e[k], e[k + 1], i[k + 1], i[k])], t1 if k % 2 else t2, (0, 1, 0))
        for g in (.33, .66):
            q = lambda j, t: (e[j][0] + (i[j][0] - e[j][0]) * t, 776.25, e[j][1] + (i[j][1] - e[j][1]) * t)
            m.poli([q(k, g), q(k + 1, g), q(k + 1, g + .02), q(k, g + .02)], '#a89a7c', (0, 1, 0))
    m.parede(e[0], i[0], 762, 777, chapa, 1 if (i[0][0] - e[0][0]) * (-160 - e[0][1]) - (i[0][1] - e[0][1]) * (75 - e[0][0]) > 0 else -1, grade(765, 777))
    # face interna do anel até encostar no corpo central, onde fica a entrada noroeste
    a, b = int_[0], int_[1]; m.parede(a, b, 762, 777, chapa, 1 if (b[0] - a[0]) * (-168 - a[1]) - (b[1] - a[1]) * (72 - a[0]) > 0 else -1, grade(765, 777))
    m.platibanda(O, 776.2, .9, .5, '#b9c6cd'); m.solidos.append((ext + int_[::-1], 777))
    m.planta = ext + [(187 + 15.8 * math.cos(math.radians(a)), -122.5 + 15.8 * math.sin(math.radians(a))) for a in range(-65, 130, 15)] + [(175, -97), (161, -107), (89, -153), (82, -142)]
    # corpo central em D
    s = lambda y0, y1, p=3: [dict(y=(y, y + .14), margem=(.03, .03), tipo='vazio', cor=junta, fundo=.05) for y in range(y0, y1, p)]
    J = I[:7] + [(182, -138), (161, -107)]
    m.volume(J, 762, 778, chapa, {'*': s(765, 778)}, lambda r, y: m.faixas(r, y, 34, 2.1, [t1, t2]), .9, .5, '#b9c6cd')
    for u in (.25, .5, .75): a, b = (89 + 72 * u, -153 + 46 * u), (104 + 60 * u, -167 + 22 * u); m.traco(a, b, .7, 778.08, '#a89a7c')
    # tambor de entrada e bloco reto
    arco = [(187 + 15.8 * math.cos(math.radians(a)), -122.5 + 15.8 * math.sin(math.radians(a))) for a in range(-125, 130, 15)]
    D = [(161, -107), (174, -124)] + arco + [(175, -97)]
    fita = [dict(y=(783.6, 785.0), margem=(.02, .02), folha=1.35, fundo=.12, caixilho='#59646a', persiana=0)]
    m.volume(D, 762, 785, '#cbd4d9', {'*': s(766, 785, 4), **{k: fita for k in range(12, 17)}}, lambda r, y: m.faixas(r, y, 34, 1.6, ['#ebe6d8', '#dcd6c5']), 1.0, .5, '#b3c1c9')
    # anel baixo em volta do tambor: chapa cheia perto do bloco reto e vidro recuado no resto
    g = lambda r, a: (187 + r * math.cos(math.radians(a)), -122.5 + r * math.sin(math.radians(a)))
    n = 14; A = [112 - 88 * k / n for k in range(n + 1)]
    for k in range(n):
        a, b = A[k], A[k + 1]; P, Q, p_, q_ = g(19.5, a), g(19.5, b), g(15.2, a), g(15.2, b); nm = (P[0] + Q[0] - 374, 0, P[1] + Q[1] + 245)
        m.poli([(P[0], 781.5, P[1]), (Q[0], 781.5, Q[1]), (Q[0], 783.1, Q[1]), (P[0], 783.1, P[1])], '#d6dde0', nm)
        m.poli([(P[0], 783.1, P[1]), (Q[0], 783.1, Q[1]), (q_[0], 783.1, q_[1]), (p_[0], 783.1, p_[1])], '#b9c2c5', (0, 1, 0))
        m.poli([(P[0], 781.5, P[1]), (Q[0], 781.5, Q[1]), (q_[0], 781.5, q_[1]), (p_[0], 781.5, p_[1])], '#8f9a9e', (0, -1, 0))
        if a > 95: m.parede(P, Q, 770, 781.5, '#d6dde0', 1 if (Q[1] - P[1]) * nm[0] - (Q[0] - P[0]) * nm[2] > 0 else -1, [dict(y=(778, 778.1), margem=(0.01, .01), tipo='vazio', cor=junta, fundo=.04)])
        else:
            p, q = g(18.2, a), g(18.2, b); m.parede(p, q, 770, 781.5, '#59666c', 1 if (q[1] - p[1]) * nm[0] - (q[0] - p[0]) * nm[2] > 0 else -1, [dict(y=(774.7, 781.3), margem=(.02, .02), folha=1.3, travessa=.62, fundo=.06, caixilho='#3b464b', persiana=0)])
    m.solidos.append(([g(18.4, a) for a in A] + [g(15.2, a) for a in A[::-1]], 783.1))
    # marquise em asa: testeira alta de chapa, cumeeira rasa e forro que sobe no meio; pilares no eixo
    B0, B1, F0, F1 = (190.2, -103.6), (193.6, -103.9), (191.2, -88.8), (197.6, -89.7); M = lambda a, b, k=.5: (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
    v = lambda p, y: (p[0], y, p[1]); mb, mf = M(B0, B1), M(F0, F1); ty, fy, by, gy = 783.2, 782.5, 781.7, 780.9; metal, forro = '#d3dadd', '#aab3b6'
    for (p, q, y0, y1, h0, h1, nn) in ((B0, F0, ty, fy, by, gy, (-1, 0, .1)), (B1, F1, ty, fy, by, gy, (1, 0, .3))): m.poli([v(p, h0), v(q, h1), v(q, y1), v(p, y0)], metal, nn)
    for a, b in ((F0, mf), (mf, F1)):
        m.poli([v(a, gy if a is not mf else gy + .55), v(b, gy if b is not mf else gy + .55), v(b, fy if b is not mf else fy - .15), v(a, fy if a is not mf else fy - .15)], metal, (0, 0, 1))
    for a, c in ((B0, F0), (B1, F1)):
        m.poli([v(a, ty), v(c, fy), v(mf, fy - .15), v(mb, ty + .35)], '#e6e2d6', (0, 1, 0)); m.poli([v(a, by), v(c, gy), v(mf, gy + .55), v(mb, by + .6)], forro, (0, -1, 0))
    for c in ((194, -93.5), (192, -100)): m.cilindro(*c, .24, 772, 781.6, '#b4bcbf', n=10)
    m.volume([(74, -180), (80, -196), (89, -189), (82, -174)], 775.6, 780.4, '#c4ced3', {}, '#8f9a9c', .4)
    m.volume([(132, -184), (139, -193), (143, -189), (136, -179)], 775.6, 782.4, '#c4ced3', {}, '#8f9a9c', .4)
    W = [(66, -189), (81, -206), (99, -194), (92, -192), (80, -178)]
    m.volume(W, 760, 774.4, '#e2e5e4', {0: [dict(y=(768, 772), larg=3, passo=4, tipo='vazio')], 1: [dict(y=(766.5, 771.5), margem=(1, 1), folha=1.4)]}, '#c9cdca', .7)
    k = quadro((81, -199), 34); m.maquinas(k, 1, 1, 774.45, 4, 2)
    return m


def galpao(id, chao, r, y0, y1, ang, n, parede='#eceeed', jan=(), alt=1.0, teto=('#f2f3f0', '#dde0de'), vao='#8c9599', serra=False):
    """galpões de escritório com cobertura branca em módulos (Verde, Marrom, UniBrad)"""
    m = Malha(id, chao); f = quadro(r[0], ang)
    a = math.radians(ang); ux, uz = math.cos(a), math.sin(a); us = [(p[0] - r[0][0]) * ux + (p[1] - r[0][1]) * uz for p in r]; ws = [-(p[0] - r[0][0]) * uz + (p[1] - r[0][1]) * ux for p in r]
    m.volume(r, y0, y1, parede, {'*': jan}, '#dfe2df', .5, .3)
    u0, u1, w0, w1 = min(us) + .8, max(us) - .8, min(ws) + .8, max(ws) - .8; p = (u1 - u0) / n; q = lambda w, u: f(u, w)
    if serra: m.serra(q, w0, w1, u0, u1, y1 + .05, n, alt, teto[0], '#b9c2c5')
    else:
        for k in range(n):
            m.caixa(f, u0 + p * k + .25, u0 + p * (k + 1) - .75, w0, w1, y1, y1 + alt, teto[k % 2], teto[0]); m.caixa(f, u0 + p * (k + 1) - .72, u0 + p * (k + 1) + .2, w0 + .3, w1 - .3, y1, y1 + alt * .4, vao, vao)
    return m


def verde():
    j = [dict(y=(768.2, 770), larg=2.2, passo=3.2, folha=1.1), dict(y=(771.6, 773.4), larg=2.2, passo=3.2, folha=1.1)]
    r = [(268, -141), (326, -116), (315, -96), (261, -120)]
    m = galpao('b10', 767.2, r, 761, 774.4, 23.3, 11, '#e6efe8', j, 1.9, serra=True); m.cinta(r, 770.4, 770.9, .12, '#3f9a68'); return m


def marrom():
    # reboco rosado com pilastras a cada módulo, caixilhos largos de duas fiadas e rufo marrom (foto da entrada, fev/2024)
    v = dict(larg=4.1, passo=6.1, margem=(.5, .5), folha=.82, travessa=.5, caixilho='#c9cdcb', persiana=.05); j = [dict(v, y=(767.2, 769.2)), dict(v, y=(770.6, 772.0))]
    r = [(174, -198), (199, -204), (226, -170), (208, -155)]; m = galpao('b12', 765.7, r, 759, 772.8, 51, 8, '#e3cdc4', j, .9)
    s = 1 if area(r) > 0 else -1
    for i in range(4): m.pilares(r[i], r[(i + 1) % 4], 759, 773.3, 6.1, .42, .16, '#dcc4ba', s, .5, .5)
    m.cinta(r, 773.1, 773.4, .1, '#7a5245'); m.cinta(r, 769.85, 769.92, .03, '#c7aea4'); m.caixa(quadro((202, -160), 51), -2, 7, -2, 5, 760, 775.4, '#e0cbc2'); return m


def unibrad():
    # rua: fita contínua de vidro espelhado, pilastras claras e a ponta leste vermelha, com a porta (foto da frente, mar/2024)
    r = [(232, -156), (265, -143), (256, -121), (225, -137)]; m = Malha('b25', 767.6); s = 1 if area(r) > 0 else -1
    j = [dict(y=(768.4, 770), larg=2.3, passo=3.1, folha=1.15), dict(y=(771.7, 773.3), larg=2.3, passo=3.1, folha=1.15)]
    fita = [dict(y=(770.8, 772.7), margem=(1.2, .5), folha=1.5, fundo=.12, mont=.05, caixilho='#1d2328', persiana=0, cor=('#1b2a33', '#4a6474'))]
    m.volume(r, 761, 774.4, '#d3d7da', {'*': j, 2: fita}, '#dfe2df', .5, .3, '#eceeee')
    f = quadro(r[0], 21.5); m.serra(lambda w, u: f(u, w), .8, 22.5, .8, 34.6, 774.45, 7, 1.6, '#f2f3f0', '#b9c2c5')
    a, b = r[2], r[3]; L = math.dist(a, b); tx, tz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, nz = (tz, -tx) if s > 0 else (-tz, tx)
    q = lambda u, y, d: (a[0] + tx * u + nx * d, y, a[1] + tz * u + nz * d); face = lambda u0, u1, y0, y1, c, d=.07: m.poli([q(u0, y0, d), q(u1, y0, d), q(u1, y1, d), q(u0, y1, d)], c, (nx, 0, nz))
    face(.02, L / 2 + 3, 761, 770.8, '#dd2c22'); face(.02, L / 2 + 3, 772.7, 773.3, '#dd2c22'); face(.02, 1.2, 770.8, 772.7, '#dd2c22'); face(.02, L / 2 + 3, 773.6, 774.9, '#7b8288')
    m.pilares(a, b, 772.8, 775.0, 5.8, .4, .14, '#eceeee', s); return m


def marfim():
    m = Malha('b16', 763.7); r = [(247, -181), (311, -154), (303, -136), (240, -162)]; f = quadro(r[0], 22.9); cor = '#e9e1c0'
    j = [dict(y=(y, y + 2.3), larg=1.7, passo=3.4, margem=(1.4, 1.4), folha=.85, travessa=.5, fundo=.4) for y in (765, 768.8, 772.6, 776.2)]
    # frente (ponta oeste): fitas de janela, painéis bege entre três pilares de concreto e térreo todo de vidro (foto de fev/2024)
    w = lambda y0, y1, **k: dict(dict(y=(y0, y1), vaos=[(.8, 14.6), (15.5, 19.4)], folha=1.15, travessa=.55, fundo=.25, caixilho='#d6dad8', faixa='#a5a299', persiana=.08), **k)
    frente = [w(764.0, 767.2, folha=1.7, travessa=.7, fundo=.9, persiana=0), w(768.3, 769.0, travessa=0), w(771.7, 773.7), w(776.4, 778.4)]
    m.volume(r, 757, 779.4, cor, {'*': j, 3: frente}, '#a9aba4', .8, .35, '#a5a299')
    s = 1 if area(r) > 0 else -1; a, b = r[3], r[0]; L = math.dist(a, b); tx, tz = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, nz = (tz, -tx) if s > 0 else (-tz, tx)
    for u in (.4, 15.05, L - .4): c = [(a[0] + tx * (u + d) + nx * e, a[1] + tz * (u + d) + nz * e) for d, e in ((-.4, .35), (.4, .35), (.4, -.1), (-.4, -.1))]; m.prisma(c, 757, 780.2, '#a5a299')
    for i in (0, 2): m.pilares(r[i], r[(i + 1) % 4], 762, 779.4, 6.8, .5, .35, '#e0d5b6', 1)
    for u in range(6, 52, 3): m.caixa(f, u, u + 1.9, 3.5, 15.5, 779.4, 780.5, '#7e878a' if u % 2 else '#969d9e')
    m.volume(ret(f, 56, 67, 1, 18), 779.4, 783, cor, {'*': [dict(y=(780.6, 782), larg=1.5, passo=3.2)]}, '#c9c8bf', .4); m.maquinas(f, 58, 5, 783.05, 3, 2)
    return m


def ginasio():
    m = Malha('b7', 757.9); r = [(-9, -212), (3, -211), (16, -200), (15, -186), (12, -175), (5, -165), (0, -160), (-13, -157), (-31, -169), (-29, -174), (-32, -180), (-18, -191), (-13, -200)]
    n = len(r); R1, R2 = (-9, -174), (0, -192); y = 767.2; alt = 5.6; cor = '#f5f6f3'
    m.volume(r, 752, y, '#d3d8d8', {'*': [dict(y=(758.8, 761.4), larg=2.4, passo=3, folha=1.2), dict(y=(764.6, 766.4), margem=(.5, .5), folha=1.5)]}, None, 0)
    q = recuo(r, -1.3); lado = [0 if math.dist(p, R1) < math.dist(p, R2) else 1 for p in q]; C = (R1, R2); V = lambda p, h: (p[0], y + h, p[1])
    m.laje(q, y - .1, '#c9cfd0', False); m.cinta(recuo(r, -1.2), y - .5, y + .02, .1, '#e6e9e7')
    for i in range(n):
        j = (i + 1) % n; a, b = q[i], q[j]; k = mul(cor, 1 if i % 2 else .955)
        if lado[i] == lado[j]: m.poli([V(a, 0), V(b, 0), V(C[lado[i]], alt)], k, (0, 1, 0))
        else: m.poli([V(a, 0), V(b, 0), V(C[lado[j]], alt)], k, (0, 1, 0)); m.poli([V(a, 0), V(C[lado[j]], alt), V(C[lado[i]], alt)], k, (0, 1, 0))
    return m


def museu():
    # casarão de tijolo aparente vermelho, molduras brancas, beiral de telha e porta em arco (foto da frente, mai/2023)
    m = Malha('b31', 774.2); f = quadro((110.5, -108.5), 12); A, B = ret(f, 0, 14, 1, 17.5), ret(f, 15, 30, -1, 16); tijolo, moldura, cort = '#b56a58', '#f1ece2', ('#6a1f4c', '#4a1a3b')
    P = lambda u, w, y: (f(u, w)[0], y, f(u, w)[1])
    baixo = dict(y=(774.6, 776.9), larg=1.5, passo=3.2, folha=.75, travessa=.7, caixilho='#3b2a26', cor=cort, fundo=.2); alto = dict(y=(778.6, 779.9), larg=1.3, passo=3.2, folha=.65, caixilho='#3b2a26', cor=cort, fundo=.2)
    frente = [dict(baixo, y=(774.3, 777.0), vaos=[(1.4, 2.8), (3.6, 8.7)], folha=1.25)]
    for r, lados in ((A, {'*': [baixo]}), (B, {'*': [baixo], 0: frente})):
        m.volume(r, 768, 778, tijolo, lados, None, 0, solido=False); m.cinta(r, 777.45, 777.7, .12, moldura); m.cinta(r, 777.7, 778.05, .55, TELHA2)
    # segundo piso recuado, com o telhado de quatro águas
    for r in (recuo(A, 1.1), recuo(B, 1.3)): m.volume(r, 778, 780.6, tijolo, {'*': [alto]}, None, 0, solido=False)
    m.laje(A, 778.02, '#b5634a'); m.laje(B, 778.02, '#b5634a')
    m.quatro_aguas(recuo(A, .5), 780.7, 2.9, '#c25539', .9); m.quatro_aguas(recuo(B, .7), 780.7, 3.2, TELHA, .9); m.caixa(f, 13.5, 15.5, 3, 13, 768, 780.2, tijolo, TELHA2)
    # molduras brancas da vitrine e porta em arco (w = -1 é a fachada da entrada)
    for u0, u1, y0, y1 in ((18.4, 23.9, 774.1, 777.2), (16.2, 18.0, 774.1, 777.2)):
        for a, b, c, d in ((u0, u1, y0, y0 + .2), (u0, u1, y1 - .2, y1), (u0, u0 + .2, y0, y1), (u1 - .2, u1, y0, y1)): m.poli([P(a, -1.06, c), P(b, -1.06, c), P(b, -1.06, d), P(a, -1.06, d)], moldura, (f(0, -1)[0] - f(0, 0)[0], 0, f(0, -1)[1] - f(0, 0)[1]))
    nm = (f(0, -1)[0] - f(0, 0)[0], 0, f(0, -1)[1] - f(0, 0)[1])
    for raio, w, cor in ((1.05, -1.05, moldura), (.78, -1.09, '#2e2326')):
        arco = [P(26.8 + raio * math.cos(math.pi * k / 10), w, 776.1 + raio * math.sin(math.pi * k / 10)) for k in range(11)]; m.poli([P(26.8 - raio, w, 774.0), P(26.8 + raio, w, 774.0)] + arco, cor, nm)
    m.solidos += [(A, 781), (B, 781)]; m.planta = ret(f, 0, 30, -1, 17.5); return m


def heliponto():
    m = Malha('heliponto', 746); r = [(76, 101), (83, 117), (115, 124), (136, 109), (127, 60), (70, 86)]; laje, az, br = '#dbe6ee', '#3d86d6', '#f4f8fa'
    m.volume(r, 738, 751.6, '#c9cecd', {'*': [dict(y=(747.4, 750.2), larg=3.4, passo=5, tipo='vazio', cor='#333b42', fundo=.6)]}, laje, .22, .5, '#b9c0c2')
    f = quadro((102, 102.5), -32.6); y = 751.68
    m.tinta(ret(f, -9.5, 9.5, -8.5, 8.5), y, az)
    for a, l in ((6.4, .4),):
        k = ret(f, -a, a, -a, a)
        for i in range(4): m.traco(k[i], k[(i + 1) % 4], l, y + .05, br)
    t = [f(-3.2, 2.9), f(3.2, 2.9), f(0, -3.9)]
    for i in range(3): m.traco(t[i], t[(i + 1) % 3], .5, y + .05, br)
    for a, b in (((-1, -.7), (-1, 1.9)), ((1, -.7), (1, 1.9)), ((-1, .6), (1, .6))): m.traco(f(*a), f(*b), .4, y + .06, br)
    c = f(24.5, -.5); m.tinta([(c[0] + 5.4 * math.cos(i * math.pi / 14), c[1] + 5.4 * math.sin(i * math.pi / 14)) for i in range(28)], y, az)
    g = lambda u, w: f(24.5 + u, -.5 + w)
    for a, b in (((-1.2, -1.9), (-1.2, 1.9)), ((-1.2, -1.8), (1.5, -1.8)), ((-1.2, 0), (1.1, 0)), ((-1.2, 1.8), (1.5, 1.8))): m.traco(g(*a), g(*b), .55, y + .05, br)
    s = [f(-14, 14), f(10, 17), f(30, 6)]
    m.cinta(r, 750.9, 751.2, .3, '#9aa3a6'); return m


def hangar():
    m = Malha('b38', 749.8); f = quadro((80, 91), -34); r = ret(f, 0, 38, 0, 11.5); j = [dict(y=(752.6, 755), larg=2.6, passo=3.6, folha=1.3)]
    m.volume(r, 740, 756.6, '#e6eaeb', {0: j, 2: [dict(y=(751.8, 755.4), larg=5, passo=6.2, folha=1.25, fundo=.4)]}, BRANCO, .3, .25)
    la, br = '#e6a93c', '#f4f3ec'
    for a in range(9):
        for b in range(2): m.tinta(ret(f, 5.5 + a * 3.5, 9 + a * 3.5, .9 + b * 4.85, 5.75 + b * 4.85), 756.66, la if (a + b) % 2 else br)
    m.volume(ret(f, 38, 46, -2, 10), 740, 755.2, '#dfe5e8', {'*': j}, '#cfd6d8', .3); m.volume(ret(f, -9, 0, 1, 12), 740, 754.2, '#e6eaeb', {'*': j}, '#e2e5e4', .3)
    return m


def coberto2():
    m = Malha('b4', 743.1); a = quadro((29, 163), -28.9); W = [(29, 163), (78, 136), (104, 184), (52, 206)]; L = [(78, 136), (98, 133), (120, 178), (104, 184)]; c = '#e3ded0'
    vao = [dict(y=(744.6, 747.4), larg=5, passo=6.4, tipo='vazio', cor='#3a4146', fundo=.5)]
    m.volume(W, 735, 749.6, c, {'*': vao}, '#cfcabb', .3, .3); m.volume(L, 735, 748.6, c, {'*': vao}, None, 0)
    m.planta = [(29, 163), (78, 136), (98, 133), (120, 178), (104, 184), (52, 206)]
    # seis águas de telha metálica com os lanternins escuros entre elas
    l = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t); O = recuo(W, .4)
    for k in range(6):
        p0, p1 = l(O[0], O[3], k / 6), l(O[1], O[2], k / 6); q0, q1 = l(O[0], O[3], (k + .84) / 6), l(O[1], O[2], (k + .84) / 6); s0, s1 = l(O[0], O[3], (k + 1) / 6), l(O[1], O[2], (k + 1) / 6)
        for j in range(12):
            A, B, C, D = l(p0, p1, j / 12), l(p0, p1, (j + 1) / 12), l(q0, q1, (j + 1) / 12), l(q0, q1, j / 12)
            m.poli([(A[0], 749.7, A[1]), (B[0], 749.7, B[1]), (C[0], 751.9, C[1]), (D[0], 751.9, D[1])], '#efece0' if j % 2 else '#e0dbca', (0, 1, 0))
        m.poli([(q0[0], 751.9, q0[1]), (q1[0], 751.9, q1[1]), (s1[0], 749.8, s1[1]), (s0[0], 749.8, s0[1])], '#6e746f', (0, 1, 0))
        for A, D, S in ((p0, q0, s0), (p1, q1, s1)): m.poli([(A[0], 749.65, A[1]), (S[0], 749.65, S[1]), (D[0], 751.9, D[1])], c, (A[0] - 66, 0, A[1] - 172))
    # nave em abóbada do lado leste
    P = [(t, math.sin(math.pi * t) * 2.6) for t in [i / 8 for i in range(9)]]
    for k in range(16):
        for (t0, h0), (t1, h1) in zip(P, P[1:]):
            A, B = l(l(L[0], L[3], k / 16), l(L[1], L[2], k / 16), t0), l(l(L[0], L[3], (k + 1) / 16), l(L[1], L[2], (k + 1) / 16), t0); C, D = l(l(L[0], L[3], (k + 1) / 16), l(L[1], L[2], (k + 1) / 16), t1), l(l(L[0], L[3], k / 16), l(L[1], L[2], k / 16), t1)
            m.poli([(A[0], 748.6 + h0, A[1]), (B[0], 748.6 + h0, B[1]), (C[0], 748.6 + h1, C[1]), (D[0], 748.6 + h1, D[1])], '#ece8da' if k % 2 else '#ddd8c7', (0, 1, 0))
    for A, B, s in ((L[0], L[1], -1), (L[3], L[2], 1)):
        for (t0, h0), (t1, h1) in zip(P, P[1:]): p, q = l(A, B, t0), l(A, B, t1); m.poli([(p[0], 748.6, p[1]), (q[0], 748.6, q[1]), (q[0], 748.6 + h1, q[1]), (p[0], 748.6 + h0, p[1])], c, (0, 0, s))
    return m


def cge():
    m = Malha('b24', 737.5); r = [(-41, 196), (0, 186), (4, 203), (-36, 213)]; f = quadro(r[0], -13.7)
    m.volume(r, 730, 746.4, '#e9ebe9', {0: [dict(y=(739, 742), larg=3.4, passo=5, tipo='vazio', cor='#4d565c')], 2: [dict(y=(738, 741.4), larg=3.6, passo=5, tipo='vazio', cor='#4d565c')], '*': [dict(y=(742.4, 744.4), larg=2, passo=3.2)]}, '#eceeea', .4)
    m.cinta(r, 744.8, 746.0, .15, '#cf3347', arestas=(1, 2)); m.traco(f(1, 8.5), f(41, 8.5), .5, 746.5, '#b9bdb9')
    for u in (33, 36, 39): m.cilindro(*f(u, 4), .55, 746.4, 751.2, '#9aa2a6', '#33393d', 10)
    m.maquinas(f, 4, 11, 746.45, 5, 2, (2.4, 1.9), 1.6, 2.9); return m


def deque(id, chao, r, y0, topo, ang, ac=(), verde=.9):
    """pavilhões de 2019: caixa de vidro com brises escuros e cobertura de terra com borda verde"""
    m = Malha(id, chao)
    m.volume(r, y0, topo - .9, '#5b6266', {'*': [dict(y=(chao + .15, topo - 1.35), margem=(.15, .15), folha=1.5, fundo=.18, caixilho='#3c4447', mont=.12, persiana=.04, cor=('#86a4ad', '#38505a'))]}, None, 0, solido=False)
    q = recuo(r, -.75); m.volume(q, topo - .9, topo - .25, '#6b5a49', {}, '#6f8f45', .25, .22, '#4c5357', solido=False, fundo=True); m.solidos.append((r, topo))
    m.laje(recuo(q, 1.7 * verde), topo - .19, '#a8784f')
    for f, u, w, n, k in ac: m.caixa(f, u - .5, u + n * 2.1 + .2, w - .5, w + k * 2.1 + .2, topo - .2, topo + .5, '#e2e5e4', '#7f878a'); m.maquinas(f, u, w, topo + .5, n, k)
    return m


def saude():
    A = [(-34, 100), (17, 85), (24, 97), (-30, 112)]; B = [(17, 85), (66, 59), (70, 68), (24, 97)]
    a, b = quadro(A[0], -16.4), quadro(B[0], -28); m = deque('m1', 751.7, A, 744, 757.4, -16, [(a, 17, 4, 7, 2)]); k = deque('m1', 751.7, B, 744, 759.4, -28, [(b, 26, 3, 4, 2)]); o = len(m.v)
    m.v += k.v; m.n += k.n; m.c += k.c; m.f += [tuple(i + o for i in t) for t in k.f]; m.solidos += k.solidos; m.planta = [(-34, 100), (17, 85), (66, 59), (70, 68), (24, 97), (-30, 112)]; return m


def conviver():
    # duas alas ligadas por uma passarela coberta (vista de topo do Earth: 56-74 e 113-140 em x)
    r = [(55.5, -38), (75, -38), (75, -34.5), (116, -34.5), (139.6, -33.6), (139.6, -22.8), (115, -22.4), (86, -23.4), (75, -24.6), (55.5, -25)]
    f = quadro((0, 0), 0); return deque('m0', 770.9, r, 763, 775.6, 0, [(f, 60, -35.4, 5, 2), (f, 117, -31.4, 9, 1)])


def fitness():
    f = quadro((-88, 160), 0); return deque('m3', 738.3, [(-85.5, 129), (-70, 146), (-70.5, 169), (-95.6, 170)], 731, 743.8, 0, [(f, 0, 0, 5, 2)])


def bem_estar1():
    f = quadro((-438, 180), 3); return deque('m2', 746.5, [(-433, 147), (-426, 148), (-425, 167), (-428, 170), (-430, 190), (-441, 188.6), (-438, 163)], 739, 754.6, 3, [(f, 1, 0, 3, 3)])


def bem_estar2():
    f = quadro((-377, 185), 3); return deque('m4', 752.4, [(-380, 179), (-331.4, 184), (-332.6, 201), (-381.6, 196)], 745, 758.4, 5, [(f, 1, 1, 3, 3), (f, 38, 6, 2, 3)])


def amarelo():
    m = Malha('b21', 763.6); r = [(14, -5), (61, 14), (53, 34), (7, 15)]; cor = '#f7f1bb'; f = quadro(r[0], 22)
    j = [dict(y=(y, y + 1.75), larg=4.3, passo=4.75, margem=(1, 1), folha=1.43, fundo=.22, caixilho='#3b4348', faixa='#c9a97f', persiana=.04, cor=('#1f2b31', '#53676f')) for y in (764.9, 768.9, 772.9, 776.9)]
    m.volume(r, 756, 780.2, cor, {'*': j}, None, 0)
    for y in (764.9, 768.9, 772.9, 776.9): m.cinta(r, y - .22, y, .07, '#c9a97f'); m.cinta(r, y + 1.75, y + 1.93, .07, '#c9a97f')
    q = recuo(r, -.9); m.laje(q, 780.1, '#d8dabc', False); m.cinta(recuo(r, -.8), 779.9, 780.5, .1, '#f4f4ea')
    C = [(q[i][0], 780.5, q[i][1]) for i in range(4)]; R1, R2 = f(11, 10.8), f(39.5, 10.8); R1, R2 = (R1[0], 782.6, R1[1]), (R2[0], 782.6, R2[1]); b = '#f3f3ec'
    m.poli([C[0], C[1], R2, R1], b, (0, 1, 0)); m.poli([C[2], C[3], R1, R2], mul(b, .97), (0, 1, 0)); m.poli([C[1], C[2], R2], mul(b, .95), (0, 1, 0)); m.poli([C[3], C[0], R1], mul(b, .95), (0, 1, 0))
    t = quadro((28, 25), 22); T = ret(t, 0, 7.2, -4, 6); m.volume(T, 756, 784, '#f0f2cb', {2: [dict(y=(766 + 4 * k, 767 + 4 * k), larg=2.4, passo=5) for k in range(4)], 1: [dict(y=(766 + 4 * k, 767 + 4 * k), larg=1.4, passo=4) for k in range(4)]}, '#c9cbb4', .5)
    a = [dict(y=(764.6, 766.4), larg=2.2, passo=3, folha=1.1)]
    m.volume(ret(t, -14, 9, 6, 11.5), 756, 767.6, '#dfe2c4', {'*': a}, '#9aa0a0', .4); m.volume([(53.5, 34), (61, 15), (68, 18.5), (60, 37)], 756, 767.2, '#dfe2c4', {'*': a}, '#b4b9b6', .4)
    return m


def cinza():
    m = Malha('b1', 742); f = quadro((-505, 126), 9.1); cor, vid = '#c3ccd1', dict(larg=4.7, passo=6.4, margem=(.6, .6), folha=1.18, travessa=.5, fundo=.3, caixilho='#3c454c', faixa='#6b727d', persiana=.05)
    r = [f(*p) for p in ((0, 0), (10.5, 0), (10.5, -18), (26.2, -18), (26.2, -24.5), (44, -24.5), (44, 140), (26.4, 140), (26.4, 152), (10.5, 152), (10.5, 161.5), (0, 161.5))]
    m.volume(r, 735, 756.6, cor, {'*': [dict(y=(743.3, 747.5), **vid), dict(y=(750.1, 754.2), **vid)], 5: [dict(y=(748.1, 751.3), **vid), dict(y=(752.9, 756.0), **vid)]}, '#8b9094', .9, .4, '#e6e9e8')
    resto = [k for k in range(12) if k != 5]; m.cinta(r, 735, 743.0, .12, '#e9ebe9', arestas=resto); m.cinta(r, 747.6, 750.0, .08, '#bcc3c8', arestas=resto); m.cinta(r, 754.4, 757.5, .1, '#eceeec', arestas=resto)
    m.cinta(r, 740, 747.9, .12, '#e9ebe9', arestas=(5,)); m.cinta(r, 751.4, 752.8, .08, '#bcc3c8', arestas=(5,)); m.cinta(r, 756.1, 757.5, .1, '#eceeec', arestas=(5,))
    S = [f(*p) for p in ((.45, 100), (43.6, 100), (43.6, 139.6), (26, 139.6), (26, 151.6), (10.1, 151.6), (10.1, 161.1), (.45, 161.1))]; m.tinta(S, 756.66, '#e2ddd2')
    for w in (22, 61, 100): m.caixa(f, .5, 43.5, w, w + .35, 756.6, 757.1, '#cfd4d4')
    for u in (12, 24): m.traco(f(u, 1), f(u, 99), .18, 756.65, '#767c80')
    for u, w, a, b, h in ((2, 31, 8.5, 11, 5), (2, 70, 11.5, 11.5, 5), (-3, 101, 9, 12, 5)):
        m.volume(ret(f, u, u + a, w, w + b), 750, 756.6 + h, '#e3e7e8', {1: [dict(y=(758.4, 759.6), larg=1.1, passo=2.4)], 0: [dict(y=(758.4, 759.6), larg=1.1, passo=3)]}, '#cdd1d0', .5)
    m.volume(ret(f, 33.5, 43.6, 104, 114), 756.6, 757.7, '#d5dadb', {}, '#6f767a', .3); m.volume(ret(f, 34, 43.6, 14, 25), 756.6, 758, '#c9cfd1', {}, '#777d80', .3)
    m.caixa(f, 21, 26, 24, 30, 756.6, 759.4, '#c9d0d3'); m.maquinas(f, 36, 4, 756.65, 3, 3); m.maquinas(f, 34, 70, 756.65, 2, 4); m.maquinas(f, 20, 124, 756.7, 2, 1); m.maquinas(f, 6, 150, 756.7, 2, 1)
    m.volume(ret(f, 10.6, 26, 152.2, 160), 735, 747, '#e6e7e2', {}, '#efeade', .4)
    return m


def fund1():
    out = []
    m = Malha('b9', 767.5); f = quadro((375, -97), 41.2); par = '#f4efe2'; j = [dict(y=(769, 770.8), larg=2, passo=3, folha=1, caixilho='#c96b45')]; m.planta = False
    A = ret(f, 0, 85, 0, 10); m.volume(A, 760, 772, par, {'*': j}, None, 0, solido=False); m.duas_aguas(f, -.8, 85.8, -.9, 10.9, 771.9, 2.9, TELHA); m.cinta(A, 767.6, 768.4, .1, '#c96b45')
    g = quadro((393, -114), 41.2); B = ret(g, 0, 33, 0, 11.5); m.volume(B, 760, 772.4, par, {'*': j}, None, 0, solido=False); m.quatro_aguas(B, 772.6, 3.4, TELHA)
    C = ret(g, -1, 11, 12, 23.5); m.volume(C, 760, 771.4, par, {'*': j}, None, 0, solido=False); m.quatro_aguas(C, 771.6, 3.0, '#e0703f')
    D = ret(g, 19, 32, 11.5, 27); m.volume(D, 760, 771.4, par, {'*': j}, None, 0, solido=False); m.quatro_aguas(D, 771.6, 3.0, '#d9663a')
    m.caixa(g, 11, 19, 13, 17, 760, 770.5, par, '#a7a49b'); m.solidos += [(A, 773.4), (B, 774), (C, 773), (D, 773)]; out.append(m)
    m = Malha('b32', 767.5); r = [(434, -99), (452, -90), (429, -60), (412, -73)]; f = quadro((412, -73), -52.5)
    m.volume(r, 758, 781.6, '#eef0ee', {'*': [dict(y=(769.4, 771), larg=2, passo=4), dict(y=(774.6, 776.2), larg=2, passo=4)]}, '#dfe2df', .8, .4); m.serra(lambda u, w: f(w, u), 1, 20, 1.2, 33, 781.8, 4, 2.6, '#f6f7f4', '#aeb8bc')
    m.caixa(f, 27, 35, -5, 1, 760, 779, '#e6e8e5'); out.append(m); return out


def adm():
    m = Malha('b14', 762.3); r = [(435.5, -173), (463, -153), (443.5, -126), (415.5, -146)]; f = quadro(r[0], 36.1); cor = '#eeede8'; vinho = '#8e2f3b'
    j = [dict(y=(y, y + 1.7), larg=1.9, passo=3.15, margem=(1.2, 1.2), folha=.95, fundo=.35) for y in [763.6 + 2.75 * k for k in range(6)]]
    n = [dict(k, pilar=vinho) for k in j]
    m.volume(r, 755, 779.6, cor, {0: j, 1: j, 2: j, 3: n}, '#eef0ec', .8, .4, '#f4f4f0')
    m.volume(ret(f, 9, 21, 12, 26), 779.6, 781.4, '#d3d8d8', {}, '#c0c5c4', .4); m.volume(ret(f, 12, 18, 13, 19), 781.4, 786, '#aebbb8', {'*': [dict(y=(782.4, 783.6), larg=1.4, passo=2.4)]}, '#93a39d', .3)
    m.volume(ret(f, 14, 22, 1, 11), 779.6, 781, '#a9b1b3', {}, '#5d666a', .2); return m


def ensino_medio():
    m = Malha('b13', 758.5); r = [(506, -258.5), (531.5, -238), (512, -212), (486, -233)]; f = quadro(r[0], 38.8); cor = '#e6e9ea'
    j = [dict(y=(y, y + 1.8), larg=4, passo=4.8, folha=1.3) for y in (760, 763.6, 767.2)]
    m.volume(r, 750, 771.6, cor, {0: j, 3: j}, '#f0f1ee', .7, .35); m.volume(ret(f, 10, 19, 12, 20), 771.6, 774, '#aeb4b5', {}, '#8b9294', .3)
    for k in range(9): m.caixa(f, 3 + k * 2.6, 4.2 + k * 2.6, 4, 9.5, 771.6, 772.5, '#8f989a')
    return m


def fund2():
    m = Malha('fund2', 737.6); par = '#f3e9da'; j = [dict(y=(y, y + 1.7), larg=2.2, passo=3, folha=1.1, caixilho='#b9573a') for y in (739, 742.4, 745.8)]
    out = [(-175, -279), (-137, -261), (-141, -226), (-186, -231)]; ins = recuo(out, 11.5)
    m.volume(out, 730, 748.6, par, {'*': j}, None, 0); s = 1
    for i in range(4): m.parede(ins[(i + 1) % 4], ins[i], 730, 748.6, par, 1, j)
    m.solidos = [(out, 750, 0)]; m.furo = ins
    y, cume = 748.8, recuo(out, 5.7); q, p = recuo(out, -.9), recuo(out, 12.2)
    for i in range(4):
        k = (i + 1) % 4; n = max(3, round(math.dist(out[i], out[k]) / 1.2)); l = lambda a, b, t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        for a, b, c, d in ((q[i], q[k], cume[i], cume[k]), (p[i], p[k], cume[i], cume[k])):
            for h in range(n):
                A, B, C, D = l(a, b, h / n), l(a, b, (h + 1) / n), l(c, d, (h + 1) / n), l(c, d, h / n)
                m.poli([(A[0], y, A[1]), (B[0], y, B[1]), (C[0], y + 3, C[1]), (D[0], y + 3, D[1])], TELHA if h % 2 else mul(TELHA, .87), (0, 1, 0))
        m.poli([(z[0], y - .03, z[1]) for z in (q[i], q[k], out[k], out[i])], '#d8cbb5', (0, -1, 0))
    m.cinta(recuo(out, -.8), y - .3, y + .03, .1, '#efe4d2')
    m2 = Malha('b22', 738.4); m2.planta = False; j2 = [dict(y=(739.4, 741), larg=2.2, passo=3, folha=1.1), dict(y=(743, 744.8), larg=2.2, passo=3, folha=1.1, caixilho='#b9573a')]
    for z in (-214, -196, -181):
        f = quadro((-183.5, z - 4), 7.6); R = ret(f, 0, 30, 0, 7.2); m2.volume(R, 731, 746.4, par, {'*': j2}, None, 0, solido=False); m2.duas_aguas(f, -.6, 30.6, -.8, 8, 746.4, 2.0, TELHA); m2.solidos.append((R, 747.6))
    f = quadro((-152, -210), 66.8); R = ret(f, 0, 23, -7.5, 0); m2.volume(R, 731, 746.6, par, {'*': j2}, None, 0, solido=False); m2.duas_aguas(f, -.5, 23.5, -8.2, .7, 746.6, 2, TELHA); m2.solidos.append((R, 747.8))
    m3 = Malha('b29', 738.7); m3.planta = False; r = [(-171, -171), (-155, -170), (-157, -148), (-174, -149)]; m3.volume(r, 731, 748.8, '#efeee8', {'*': [dict(y=(740, 742), larg=2.4, passo=3.2, folha=1.2), dict(y=(744.4, 746.6), larg=2.4, passo=3.2, folha=1.2)]}, '#c9c8bf', .6)
    f = quadro((-171, -171), 4); m3.maquinas(f, 5, 4, 748.85, 3, 2); m3.maquinas(f, 4, 13, 748.85, 2, 2); m3.caixa(f, 11, 14.5, 12, 18, 748.8, 751, '#d6d5cc')
    f = quadro((-151, -176), 82); R = ret(f, 0, 30, 0, 8.5); m3.volume(R, 731, 747.6, par, {'*': j2}, None, 0, solido=False); m3.duas_aguas(f, -.4, 30.4, -.6, 9, 747.6, 1.8, TELHA); m3.solidos.append((R, 748.8))
    f = quadro((-176.5, -173), 4); m3.volume(ret(f, 0, 4.2, 0, 5), 731, 754, '#c4502f', {}, '#a8452a', .4); return [m, m2, m3]


def agencia():
    # Agência ao lado da Portaria Bussocaba (Street View de jul/2021 e fev/2024): caixa branca de testeira alta, vitrines
    # de piso a testeira, painel azul em relevo junto da portaria e painel vermelho na outra ponta da fachada da rua
    m = Malha('b34', 731); f = quadro((-196 - 16 * math.cos(math.radians(60.5)) + 11.65 * math.sin(math.radians(60.5)), -118 - 16 * math.sin(math.radians(60.5)) - 11.65 * math.cos(math.radians(60.5))), 60.5); r = ret(f, 0, 32, 0, 23.3)
    vit = dict(y=(731.3, 735.2), folha=1.7, fundo=.4, mont=.09, persiana=.03, cor=('#a7b3b2', '#4c5756'), caixilho='#e4e6e4'); v = lambda *vaos: [dict(vit, vaos=list(vaos))]
    m.volume(r, 726, 738.2, '#fbfaf7', {1: v((1.4, -1.4)), 2: v((1, 12), (21.6, 31)), 3: v((5.4, 15.4)), 0: [dict(y=(733, 735), larg=2, passo=6)]}, lambda q, y: m.faixas(q, y, 60.5, 1.5, ['#e6e2d6', '#d6d2c5']), .7, .35)
    m.cinta(r, 735.35, 735.6, .12, '#dfe0dd'); m.caixa(f, 22, 30, 3, 9, 738.2, 739.8, '#c9cecd'); m.maquinas(f, 24, 12, 738.25, 3, 3)
    def relevo(P, n, k, cores, fora):
        # pirâmides baixas de quatro águas, cada face num tom (o relevo de placas das fotos)
        for i in range(n):
            for j in range(k):
                q = [P(i / n, j / k, .1), P((i + 1) / n, j / k, .1), P((i + 1) / n, (j + 1) / k, .1), P(i / n, (j + 1) / k, .1)]; c = P((i + .5 + (.2 if (i + j) % 2 else -.2)) / n, (j + .5) / k, .3)
                for e in range(4): m.poli([q[e], q[(e + 1) % 4], c], cores[(i * 3 + j * 5 + e) % len(cores)], fora)
    a = math.radians(60.5); u, w = (math.cos(a), 0, math.sin(a)), (-math.sin(a), 0, math.cos(a))
    relevo(lambda s, t, d: (f(12.6 + 6.8 * s, 23.3 + d)[0], 731.2 + 5.3 * t, f(12.6 + 6.8 * s, 23.3 + d)[1]), 7, 5, ['#27418c', '#1d3270', '#3552a3', '#16275c', '#2c4a98'], w)
    relevo(lambda s, t, d: (f(-d, .1 + 3.5 * s)[0], 731.4 + 5.7 * t, f(-d, .1 + 3.5 * s)[1]), 4, 6, ['#c8202c', '#a8161f', '#d8343c', '#b41a25'], tuple(-k for k in u))
    return m


def prime():
    m = Malha('b33', 737); r = [(-180, 238), (-158, 218.5), (-154.5, 219.5), (-143, 235.5), (-144.5, 238.5), (-174, 246)]
    v = [dict(y=(737.4, 740), margem=(1, 1), folha=1.5, fundo=.3), dict(y=(741.2, 742.6), margem=(1, 1), folha=1.5, fundo=.3)]
    m.volume(r, 731, 743.4, '#eef0ee', {'*': v}, '#d3d6d2', .7, .35); m.cinta(r, 742.8, 743.8, .15, VERM); f = quadro((-166, 226), 0); m.maquinas(f, 0, 0, 743.45, 3, 2); return m


def terceiros():
    m = Malha('b28', 768.2); m.planta = False; f = quadro((245, 38), 27); par = '#eeefea'; j = [dict(y=(769.4, 771), larg=1.8, passo=3, folha=.9)]
    for r, y in (([(245, 38), (250, 35), (281, 52), (278, 60)], 773.2), ([(259, 40), (268, 25), (278, 29), (272, 47)], 774.4)): m.volume(r, 762, y, par, {'*': j}, '#eceeea', .3)
    m2 = Malha('b30', 773.6); r = [(288, 19), (303, 0), (310, 5), (296, 26)]; m2.volume(r, 766, 778, par, {'*': [dict(y=(774.8, 776.4), larg=1.8, passo=3, folha=.9)]}, lambda q, y: m2.faixas(q, y, -53, 1.6, ['#e6e4d8', '#d3d0c2']), .3)
    m3 = Malha('b52', 768.1); r = [(263, 51), (276, 64), (270, 71), (256, 62)]; m3.volume(r, 762, 771.4, '#c9c8c0', {'*': [dict(y=(769, 770.4), larg=1.8, passo=3.4)]}, lambda q, y: m3.faixas(q, y, 40, 2.2, ['#8d9290', '#a3a7a3']), .25)
    return [m, m2, m3]


def coluna():
    # Coluna Bradesco: fuste triangular de quinas chanfradas, topo vermelho em prisma, triangulado em duas vistas
    m = Malha('coluna', 751); c = (-388, 178.5); base = [(c[0] + 6.4 * math.cos(i * math.pi / 14), c[1] + 6.4 * math.sin(i * math.pi / 14)) for i in range(28)]
    m.prisma(base, 744, 752.1, '#d9d5c8', '#e4e0d3')
    tri = lambda r, corte: [(c[0] + r * math.cos(a + s * corte), c[1] + r * math.sin(a + s * corte)) for a in (math.pi / 2, math.pi / 2 + 2.0944, math.pi / 2 + 4.1888) for s in (-1, 1)]
    F = tri(2.55, .34); m.prisma(F, 752, 789.2, '#eef0ee')
    for i in range(0, 6, 2): m.poli([(F[i][0], 752, F[i][1]), (F[i + 1][0], 752, F[i + 1][1]), (F[i + 1][0], 789.2, F[i + 1][1]), (F[i][0], 789.2, F[i][1])], '#d5dadb', (F[i][0] + F[i + 1][0] - 2 * c[0], 0, F[i][1] + F[i + 1][1] - 2 * c[1]))
    m.prisma(tri(2.2, .3), 789.2, 789.7, '#7a1420'); T = tri(2.85, .06); m.volume(T, 789.7, 793.4, '#c8102e', {}, '#7a1420', .35, .3, '#e8e2dc', fundo=True, solido=False)
    m.planta = F; m.solidos = [(F, 789, 0)]; return m


def silos():
    m = Malha('silos', 738)
    for x, z, r, y in ((-294.3, 66.4, 2.15, 753.8), (-299.2, 69.6, 1.5, 746.2)):
        m.cilindro(x, z, r, 730, y, '#e9ecec', '#dfe3e3', 18); m.solidos.append(([(x + r * math.cos(i * math.pi / 5), z + r * math.sin(i * math.pi / 5)) for i in range(10)], y, 0))
        m.cilindro(x, z, r * .55, y, y + .5, '#d5dadb', n=12)
    f = quadro((-306, 74), 40); m.maquinas(f, 0, 0, 738, 4, 3, (2, 2), 2.4, 2.4); return m


def todos():
    out = []
    for f in (vermelho, rubi, prata, azul, cti, verde, marrom, unibrad, marfim, ginasio, museu, heliponto, hangar, coberto2, cge, saude, conviver, fitness, bem_estar1, bem_estar2, amarelo, cinza, fund1, adm, ensino_medio, fund2, agencia, prime, terceiros, coluna, silos):
        r = f(); out += r if isinstance(r, list) else [r]
    return out
