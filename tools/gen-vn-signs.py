#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Redraw Duong Viet traffic-sign icons in Vietnamese QCVN 41 style.

Overwrites every SVG in map/mapillary_signs/ in place, KEEPING FILENAMES
EXACTLY (code--gN.svg). Only the image content changes.
  warning       -> yellow TRIANGLE, red border, black pictogram (QCVN 41:2024 W)
  prohibition   -> white circle, red ring, black pictogram
                   (cam do = blue disc + red ring + 1 red slash;
                    cam dung va do = blue disc + red ring + red X)
  mandatory     -> blue circle, white pictogram
  information   -> blue rectangle, white pictogram
  complementary -> white rectangle, black border, black pictogram
  built-up area / living street -> blue rectangle, white skyline;
  end of either -> same skyline + red diagonal slash.
"""
import os, re, sys, random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIGN_DIR = os.path.join(ROOT, 'map', 'mapillary_signs')
DICT = os.path.join(ROOT, 'map', 'dictionary-signs.js')

RED = '#D22730'; BLUE = '#0072BC'; YEL = '#FFD400'; BLK = '#111111'; WHT = '#FFFFFF'
FONT = "Arial, Helvetica, sans-serif"

# ---------------------------------------------------------------- helpers
def G(inner, tx=0, ty=0, s=1.0):
    return f'<g transform="translate({50+tx:.1f} {50+ty:.1f}) scale({s}) translate(-50 -50)">{inner}</g>'

def txt(t, x=50, y=50, size=40, fill=BLK, weight=700, anchor='middle'):
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" '
            f'font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" '
            f'dominant-baseline="central">{t}</text>')

def line(x1, y1, x2, y2, c, w=7, dash=None, cap='round'):
    d = f' stroke-dasharray="{dash}"' if dash else ''
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" '
            f'stroke-width="{w}" stroke-linecap="{cap}"{d}/>')

def path(d, c, w=7, fill='none', dash=None, cap='round', join='round'):
    da = f' stroke-dasharray="{dash}"' if dash else ''
    st = f' stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="{join}"{da}' if c else ''
    return f'<path d="{d}" fill="{fill}"{st}/>'

def poly(points, fill):
    return f'<polygon points="{points}" fill="{fill}"/>'

def rect(x, y, w, h, fill, rx=0, stroke=None, sw=0):
    st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{st}/>'

def circ(cx, cy, r, fill, stroke=None, sw=0):
    st = f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"{st}/>'

def ell(cx, cy, rx, ry, fill):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}"/>'

# ---------------------------------------------------------------- pictograms
# Each pictogram is drawn in a 0..100 box, main colour c, cut-out colour b.
def p_arrow(c, b, direction='up'):
    rot = {'up': 0, 'right': 90, 'down': 180, 'left': 270,
           'up-right': 45, 'up-left': 315, 'down-right': 135, 'down-left': 225}[direction]
    a = poly('41,82 41,44 26,44 50,16 74,44 59,44 59,82', c)
    return f'<g transform="rotate({rot} 50 50)">{a}</g>' if rot else a

def p_turn(c, b, direction='right'):
    # bent arrow: comes from bottom, turns right (mirror for left)
    s = (path('M36 84 V46 Q36 32 50 32 H66', c, 13) +
         poly('58,18 84,32 58,46', c))
    if direction == 'left':
        s = f'<g transform="translate(100 0) scale(-1 1)">{s}</g>'
    return s

def p_curve(c, b, direction='right', double=False, hairpin=False):
    if hairpin:
        s = (path('M64 86 V44 Q64 22 50 22 Q36 22 36 44 V62', c, 11) +
             poly('24,56 36,82 48,56', c))
    elif double:
        s = (path('M38 86 C38 66 62 62 62 46 C62 34 54 28 66 24', c, 11) +
             poly('56,12 82,20 64,38', c))
    else:
        s = (path('M34 86 C34 56 44 38 66 32', c, 12) +
             poly('56,16 84,28 60,46', c))
    if direction == 'left':
        s = f'<g transform="translate(100 0) scale(-1 1)">{s}</g>'
    return s

def p_uturn(c, b, direction='left'):
    s = (path('M66 86 V44 Q66 24 50 24 Q34 24 34 44 V64', c, 12) +
         poly('21,58 34,86 47,58', c))
    if direction == 'right':
        s = f'<g transform="translate(100 0) scale(-1 1)">{s}</g>'
    return s

def p_roundabout(c, b):
    s = ''
    for a in (0, 120, 240):
        s += (f'<g transform="rotate({a} 50 50)">'
              + path('M50 18 A32 32 0 0 1 76 36', c, 10)
              + poly('64,24 84,42 58,46', c) + '</g>')
    return s

def p_chevron(c, b, direction='right'):
    s = path('M34 18 L68 50 L34 82', c, 16, cap='square')
    if direction == 'left':
        s = f'<g transform="translate(100 0) scale(-1 1)">{s}</g>'
    return s

def p_car_front(c, b):
    return (path('M26 52 L32 30 Q34 24 42 24 H58 Q66 24 68 30 L74 52', c, 0, fill=c)
            + rect(20, 50, 60, 24, c, rx=6)
            + rect(35, 31, 30, 15, b, rx=3)
            + circ(30, 62, 5, b) + circ(70, 62, 5, b)
            + rect(24, 72, 11, 12, c, rx=3) + rect(65, 72, 11, 12, c, rx=3))

def p_car_side(c, b):
    return (path('M12 66 L16 52 Q17 47 24 46 L36 45 L46 32 Q48 29 53 29 H64 '
                 'Q69 29 72 34 L78 45 L86 48 Q90 50 90 56 V66 Q90 70 85 70 '
                 'H80 A10 10 0 0 0 60 70 H42 A10 10 0 0 0 22 70 H15 Q12 70 12 66 Z', c, 0, fill=c)
            + path('M48 35 H54 V44 H41 Z', b, 0, fill=b)
            + path('M58 35 H63 Q66 35 68 38 L72 44 H58 Z', b, 0, fill=b)
            + circ(32, 70, 9, c) + circ(70, 70, 9, c)
            + circ(32, 70, 4, b) + circ(70, 70, 4, b))

def p_truck_side(c, b):
    return (rect(10, 26, 46, 38, c, rx=3)
            + path('M58 40 H74 L88 54 V64 H58 Z', c, 0, fill=c)
            + path('M63 45 H72 L82 55 H63 Z', b, 0, fill=b)
            + rect(10, 62, 78, 6, c)
            + circ(26, 72, 9, c) + circ(70, 72, 9, c)
            + circ(26, 72, 4, b) + circ(70, 72, 4, b))

def p_truck_front(c, b):
    return (rect(24, 18, 52, 44, c, rx=4) + rect(31, 26, 38, 20, b, rx=3)
            + circ(33, 55, 5, b) + circ(67, 55, 5, b)
            + rect(27, 62, 12, 16, c, rx=3) + rect(61, 62, 12, 16, c, rx=3))

def p_bus_front(c, b):
    return (rect(24, 14, 52, 58, c, rx=8) + rect(31, 22, 38, 20, b, rx=3)
            + line(50, 22, 50, 42, c, 4)
            + circ(34, 56, 5, b) + circ(66, 56, 5, b)
            + rect(40, 52, 20, 6, b, rx=3)
            + rect(27, 70, 12, 13, c, rx=3) + rect(61, 70, 12, 13, c, rx=3))

def p_bus_side(c, b):
    s = rect(10, 28, 80, 36, c, rx=7)
    for i in range(4):
        s += rect(17 + i * 18, 35, 13, 14, b, rx=2)
    s += circ(28, 68, 9, c) + circ(72, 68, 9, c) + circ(28, 68, 4, b) + circ(72, 68, 4, b)
    return s

def p_tram_front(c, b):
    return (path('M50 8 L36 24 M50 8 L64 24', c, 5)
            + rect(26, 24, 48, 44, c, rx=7) + rect(33, 31, 34, 17, b, rx=3)
            + line(50, 31, 50, 48, c, 4)
            + circ(37, 59, 4.5, b) + circ(63, 59, 4.5, b)
            + path('M32 82 L44 68 M68 82 L56 68 M26 86 H74', c, 5))

def p_train_front(c, b):
    return (rect(27, 20, 46, 46, c, rx=9) + rect(34, 28, 32, 16, b, rx=3)
            + circ(38, 56, 5, b) + circ(62, 56, 5, b)
            + path('M34 84 L45 66 M66 84 L55 66 M26 88 H74', c, 5))

def p_moto(c, b, rider=True):
    s = (circ(26, 74, 11, 'none', c, 7) + circ(76, 74, 11, 'none', c, 7)
         + path('M26 72 L44 52 H58 L76 72 M44 52 L38 72 M58 52 L66 38 H76', c, 7)
         + line(34, 44, 48, 44, c, 7))
    if rider:
        s += (circ(52, 22, 8, c)
              + path('M50 30 L44 48 L58 54 L64 40', c, 8)
              + path('M44 48 L40 66', c, 8))
    return s

def p_bike(c, b, rider=False):
    s = (circ(27, 70, 15, 'none', c, 6) + circ(75, 70, 15, 'none', c, 6)
         + path('M27 70 L46 46 H64 L75 70 M46 46 L52 70 L27 70 M64 46 L52 70', c, 6)
         + line(38, 40, 50, 40, c, 6) + line(64, 46, 60, 36, c, 6)
         + line(54, 34, 68, 34, c, 6))
    if rider:
        s += circ(52, 16, 8, c) + path('M50 24 L46 42 L60 34 M46 42 L52 60', c, 7)
    return s

def p_ped(c, b, child=False):
    s = (circ(52, 16, 9, c)
         + path('M50 26 L46 50', c, 9)
         + path('M46 50 L34 78 M46 50 L60 68 L58 84', c, 9)
         + path('M49 34 L34 48 M49 34 L64 44', c, 8))
    return G(s, 0, 6, 0.78) if child else s

def p_children(c, b):
    return G(p_ped(c, b), -16, 4, 0.82) + G(p_ped(c, b, child=True), 18, 10, 0.82)

def p_horse(c, b, rider=False):
    s = (ell(48, 46, 26, 14, c)
         + poly('64,40 82,16 90,20 76,48', c)
         + poly('80,14 96,20 92,30 78,26', c)
         + path('M30 56 L26 82 M42 58 L42 82 M60 58 L64 82 M70 54 L78 80', c, 7)
         + path('M24 38 Q14 52 18 70', c, 7))
    if rider:
        s += circ(50, 14, 8, c) + path('M50 22 L48 38 M48 38 L38 50 M50 28 L64 34', c, 7)
    return s

def p_animal(c, b, antlers=False, horns=False):
    s = (ell(46, 48, 27, 15, c)
         + poly('64,42 80,26 88,32 74,52', c)
         + ell(84, 30, 10, 7, c)
         + path('M28 58 L24 84 M40 60 L40 84 M58 60 L62 84 M68 56 L76 82', c, 7)
         + path('M21 40 Q12 52 16 66', c, 6))
    if antlers:
        s += path('M80 24 L74 8 M80 24 L88 8 M76 15 L68 12 M85 15 L93 12', c, 5)
    if horns:
        s += path('M78 24 Q72 14 64 16 M90 24 Q96 14 100 18', c, 5)
    return s

def p_elephant(c, b):
    return (ell(44, 48, 28, 19, c) + circ(72, 42, 15, c)
            + path('M84 48 Q92 62 84 76', c, 9)
            + path('M28 62 L28 84 M44 64 L44 84 M60 62 L60 84', c, 10)
            + ell(66, 42, 8, 11, b))

def p_tractor(c, b):
    return (circ(30, 68, 17, c) + circ(76, 74, 11, c)
            + circ(30, 68, 7, b) + circ(76, 74, 4.5, b)
            + rect(24, 24, 26, 34, c, rx=3) + rect(29, 29, 16, 18, b, rx=2)
            + path('M50 52 H78 L84 66 H50 Z', c, 0, fill=c)
            + line(70, 52, 70, 34, c, 6))

def p_tank(c, b):
    return (rect(14, 62, 72, 18, c, rx=9)
            + path('M24 62 L34 48 H62 L74 62 Z', c, 0, fill=c)
            + rect(40, 38, 24, 12, c, rx=4) + line(64, 43, 90, 38, c, 7)
            + circ(28, 71, 5, b) + circ(46, 71, 5, b) + circ(64, 71, 5, b))

def p_trailer(c, b, caravan=False):
    s = rect(16, 30, 58, 34, c, rx=10 if caravan else 3)
    if caravan:
        s += rect(26, 40, 18, 13, b, rx=2) + rect(52, 40, 14, 13, b, rx=2)
    s += (path('M74 58 L90 68', c, 6) + circ(38, 70, 10, c) + circ(38, 70, 4, b)
          + line(24, 64, 24, 76, c, 6))
    return s

def p_cart(c, b):
    return (path('M22 38 H66 L60 62 H30 Z', c, 0, fill=c)
            + circ(36, 74, 10, c) + circ(36, 74, 4, b)
            + path('M64 44 L88 62', c, 6) + line(56, 62, 56, 76, c, 6))

def p_handcart(c, b):
    return (rect(28, 44, 36, 10, c) + circ(46, 68, 12, c) + circ(46, 68, 5, b)
            + path('M60 48 L84 30 M32 54 L24 74', c, 6))

def p_rickshaw(c, b):
    return (circ(24, 74, 12, 'none', c, 6) + circ(78, 74, 12, 'none', c, 6)
            + path('M24 74 L44 52 H62 L78 74', c, 6)
            + path('M40 52 Q42 30 62 30 Q76 30 76 52', c, 7)
            + rect(44, 52, 28, 8, c))

def p_atv(c, b):
    return (circ(28, 72, 14, c) + circ(74, 72, 14, c)
            + circ(28, 72, 6, b) + circ(74, 72, 6, b)
            + path('M28 72 L40 52 H62 L74 72 M40 52 L34 40 H52 M62 52 L70 38 H80', c, 8)
            + circ(50, 24, 8, c) + path('M50 32 L46 48 L62 52', c, 8))

def p_snowmobile(c, b):
    return (path('M16 78 H58 L70 66 H86 L92 78', c, 8)
            + path('M34 66 L44 44 H62 L74 60', c, 8)
            + circ(50, 30, 8, c) + path('M50 38 L46 54 L62 58', c, 8))

def p_traffic_light(c, b):
    return (rect(36, 10, 28, 62, BLK, rx=8)
            + circ(50, 24, 8, RED) + circ(50, 41, 8, '#FFC400') + circ(50, 58, 8, '#1FA84A')
            + line(50, 72, 50, 88, c, 6))

def p_camera(c, b):
    return (rect(18, 34, 64, 42, c, rx=8) + rect(36, 24, 24, 12, c, rx=4)
            + circ(50, 55, 14, b) + circ(50, 55, 8, c) + circ(72, 43, 4, b))

def p_horn(c, b):
    return (poly('20,42 38,42 62,24 62,76 38,58 20,58', c)
            + path('M70 34 Q82 50 70 66 M78 26 Q96 50 78 74', c, 6))

def p_headlight(c, b, low=False):
    s = path('M28 28 A24 24 0 0 1 28 72 Z', c, 0, fill=c)
    for i, y in enumerate((34, 50, 66)):
        dy = 12 if low else 0
        s += line(44, y, 78, y + dy, c, 7)
    return s

def p_fuel(c, b):
    return (rect(28, 18, 36, 58, c, rx=5) + rect(36, 27, 20, 18, b, rx=2)
            + path('M64 34 L76 44 V70 Q76 78 84 78', c, 7)
            + line(22, 82, 72, 82, c, 7))

def p_skyline(c, b):
    s = (rect(14, 38, 16, 40, c) + rect(32, 24, 20, 54, c)
         + rect(54, 34, 15, 44, c) + rect(71, 46, 15, 32, c)
         + poly('32,24 42,14 52,24', c))
    for (x, y) in [(19, 46), (19, 58), (38, 34), (45, 34), (38, 48), (45, 48),
                   (38, 62), (45, 62), (59, 44), (59, 58), (76, 56), (76, 67)]:
        s += rect(x, y, 5, 6, b)
    s += line(10, 80, 90, 80, c, 5)
    return s

def p_tree(c, b):
    return (poly('50,8 72,44 60,44 78,70 22,70 40,44 28,44', c)
            + rect(45, 70, 10, 16, c))

def p_tent(c, b):
    return (poly('50,22 88,80 12,80', c) + poly('50,48 66,80 34,80', b))

def p_bed(c, b):
    return (rect(14, 30, 10, 44, c) + rect(14, 56, 72, 12, c)
            + rect(28, 44, 22, 12, c, rx=5)
            + path('M52 56 Q66 42 86 56 L86 68 H52 Z', c, 0, fill=c)
            + line(20, 68, 20, 82, c, 6) + line(80, 68, 80, 82, c, 6))

def p_food(c, b):
    return (path('M34 16 V40 M26 16 V30 Q26 40 34 40 Q42 40 42 30 V16 M34 40 V84', c, 7)
            + path('M66 16 Q78 34 66 50 V84', c, 7))

def p_phone(c, b):
    return path('M30 14 Q24 14 24 22 Q24 58 52 76 Q66 84 74 78 L80 70 Q82 64 74 60 '
                'L62 54 Q56 52 52 58 Q38 48 34 34 Q40 30 38 24 L34 16 Q32 14 30 14 Z', c, 0, fill=c)

def p_wifi(c, b):
    return (path('M22 44 Q50 20 78 44 M32 58 Q50 42 68 58', c, 8) + circ(50, 74, 7, c))

def p_bolt(c, b):
    return poly('56,6 26,54 44,54 38,94 74,42 54,42', '#FFC400' if c == BLK else c)

def p_snowflake(c, b):
    s = ''
    for a in (0, 60, 120):
        s += f'<g transform="rotate({a} 50 50)">' + line(50, 14, 50, 86, c, 7) \
             + path('M50 24 L40 14 M50 24 L60 14 M50 76 L40 86 M50 76 L60 86', c, 6) + '</g>'
    return s

def p_rain(c, b):
    s = path('M30 52 A16 16 0 0 1 34 22 A20 20 0 0 1 70 26 A14 14 0 0 1 72 52 Z', c, 0, fill=c)
    for x in (34, 50, 66):
        s += line(x, 62, x - 6, 80, c, 7)
    return s

def p_fog(c, b):
    s = path('M32 42 A15 15 0 0 1 36 14 A19 19 0 0 1 68 18 A13 13 0 0 1 70 42 Z', c, 0, fill=c)
    for y in (56, 68, 80):
        s += line(24, y, 78, y, c, 7, dash='14 8')
    return s

def p_wind(c, b):
    return (path('M16 38 H58 Q74 38 72 26 Q70 15 58 18', c, 8)
            + path('M12 56 H70 Q88 56 84 42', c, 8)
            + path('M20 74 H52 Q66 74 62 84 Q58 92 48 88', c, 8))

def p_waves(c, b, y=66):
    return (path(f'M12 {y} Q24 {y-12} 36 {y} T60 {y} T84 {y}', c, 8)
            + path(f'M12 {y+16} Q24 {y+4} 36 {y+16} T60 {y+16} T84 {y+16}', c, 8))

def p_tunnel(c, b):
    return (path('M16 86 V52 A34 34 0 0 1 84 52 V86 H68 V54 A18 18 0 0 0 32 54 V86 Z', c, 0, fill=c)
            + path('M42 86 L48 66 M58 86 L52 66', b, 5))

def p_bridge(c, b):
    return (path('M10 62 Q50 30 90 62', c, 8) + line(8, 66, 92, 66, c, 8)
            + path('M26 54 V66 M50 46 V66 M74 54 V66', c, 6)
            + p_waves(c, b, 78))

def p_cliff(c, b):
    return (poly('12,86 12,22 40,22 52,86', c)
            + circ(68, 38, 7, c) + circ(78, 58, 6, c) + circ(64, 76, 5, c)
            + line(56, 88, 90, 88, c, 6))

def p_rocks(c, b, side='right'):
    s = poly('58,86 88,86 88,24 72,24', c) if side == 'right' else poly('12,86 42,86 28,24 12,24', c)
    s += circ(38, 40, 7, c) + circ(28, 62, 6, c) + circ(46, 76, 5, c)
    if side == 'left':
        s = f'<g transform="translate(100 0) scale(-1 1)">{s}</g>'
    return s

def p_slope(c, b, up=True):
    if up:
        return poly('16,80 84,80 84,34', c) + txt('%', 64, 65, 24, b)
    return poly('16,34 84,80 16,80', c) + txt('%', 36, 65, 24, b)

def p_bump(c, b):
    return (path('M8 72 H34 A16 14 0 0 1 66 72 H92', c, 9)
            + line(8, 86, 92, 86, c, 6))

def p_uneven(c, b):
    return (path('M8 58 Q24 42 40 58 T72 58 T96 58', c, 9)
            + line(8, 80, 92, 80, c, 6))

def p_narrow(c, b, side=None):
    if side == 'left':
        return path('M30 14 V86 M74 14 L56 50 L74 86', c, 9)
    if side == 'right':
        return path('M70 14 V86 M26 14 L44 50 L26 86', c, 9)
    return path('M24 12 L40 50 L24 88 M76 12 L60 50 L76 88', c, 9)

def p_widen(c, b, side=None):
    if side == 'left':
        return path('M30 14 V86 M56 14 L74 50 L56 86', c, 9)
    if side == 'right':
        return path('M70 14 V86 M44 14 L26 50 L44 86', c, 9)
    return path('M40 12 L24 50 L40 88 M60 12 L76 50 L60 88', c, 9)

def p_junction(c, b, kind='cross'):
    if kind == 'cross':
        return path('M50 10 V90 M10 50 H90', c, 13)
    if kind == 't':
        return path('M50 90 V46 M12 46 H88', c, 13)
    if kind == 'y':
        return path('M50 90 V54 M50 54 L22 16 M50 54 L78 16', c, 13)
    if kind == 'side-left':
        return path('M58 10 V90 M58 50 H16', c, 13)
    if kind == 'side-right':
        return path('M42 10 V90 M42 50 H84', c, 13)
    if kind == 'side-both':
        return path('M50 10 V90 M14 36 H50 M50 64 H86', c, 13)
    if kind == 'merge-left':
        return path('M62 90 V10 M20 90 Q24 52 62 38', c, 12)
    if kind == 'merge-right':
        return path('M38 90 V10 M80 90 Q76 52 38 38', c, 12)
    if kind == 'offset':
        return path('M36 90 V54 H64 V10', c, 13)
    if kind == 'skew-left':
        return path('M58 90 V10 M58 56 L18 22', c, 13)
    if kind == 'skew-right':
        return path('M42 90 V10 M42 56 L82 22', c, 13)
    return path('M50 10 V90 M10 50 H90', c, 13)

def p_two_way(c, b):
    return (G(p_arrow(c, b, 'up'), -17, 0, 0.8) + G(p_arrow(c, b, 'down'), 17, 0, 0.8))

def p_rail_cross(c, b, barriers=False):
    s = (path('M26 22 L74 62 M74 22 L26 62', c, 10) + line(50, 42, 50, 88, c, 8))
    if barriers:
        s += path('M14 84 H86', RED, 9, dash='16 12')
    return s

def p_barrier(c, b):
    s = rect(12, 40, 14, 46, c)
    for i in range(4):
        s += rect(26 + i * 16, 36, 16, 15, RED if i % 2 == 0 else WHT,
                  stroke=c if i % 2 else None, sw=2)
    s += line(84, 51, 84, 86, c, 7)
    return s

def p_roadworks(c, b):
    return (poly('18,84 52,84 35,58', c)
            + path('M66 84 L48 44', c, 8) + poly('40,30 58,36 48,52', c)
            + circ(74, 66, 6, c) + circ(84, 78, 5, c))

def p_flagger(c, b):
    return G(p_ped(c, b), -10, 2, 0.9) + line(62, 30, 62, 62, c, 6) \
        + poly('62,30 88,38 62,48', RED)

def p_slippery(c, b, vehicle='car'):
    base = p_car_side(c, b) if vehicle == 'car' else (
        p_moto(c, b) if vehicle == 'moto' else p_bike(c, b))
    return G(base, 0, -12, 0.82) + path('M18 84 Q30 72 42 84 T66 84 T90 84', c, 7)

def p_plane(c, b):
    return poly('50,8 58,38 90,58 90,68 58,58 58,78 70,88 70,94 50,88 30,94 30,88 42,78 42,58 10,68 10,58 42,38', c)

def p_boat(c, b, ferry=False):
    s = (path('M14 62 H86 L76 84 H26 Z', c, 0, fill=c) + line(50, 62, 50, 20, c, 6)
         + poly('54,24 54,56 78,56', c))
    if ferry:
        s += G(p_car_side(c, b), 0, -26, 0.55)
    return s

def p_disabled(c, b):
    return (circ(56, 14, 8, c)
            + path('M54 24 L50 48 H70 L78 66', c, 9)
            + path('M52 34 L68 42', c, 8)
            + path('M64 44 A22 22 0 1 0 74 72', c, 8))

def p_stairs(c, b):
    return path('M16 84 H34 V66 H52 V48 H70 V30 H88', c, 9)

def p_clock(c, b):
    return (circ(50, 50, 36, 'none', c, 8)
            + path('M50 50 V30 M50 50 L64 58', c, 8))

def p_calendar(c, b):
    return (rect(18, 24, 64, 58, 'none', rx=6, stroke=c, sw=8)
            + line(18, 42, 82, 42, c, 8) + line(34, 14, 34, 32, c, 8)
            + line(66, 14, 66, 32, c, 8))

def p_eye(c, b):
    return (path('M8 50 Q50 14 92 50 Q50 86 8 50 Z', 'none', 7)
            .replace('stroke="none"', f'stroke="{c}"')
            + circ(50, 50, 13, c))

def p_seatbelt(c, b):
    return (path('M34 14 V62 H78', c, 12)
            + path('M36 20 L72 66', RED, 10)
            + circ(58, 50, 7, c))

def p_bin(c, b):
    return (path('M30 34 H70 L65 86 H35 Z', c, 0, fill=c)
            + rect(24, 24, 52, 9, c, rx=3) + line(50, 14, 50, 24, c, 7))

def p_recycle(c, b):
    s = ''
    for a in (0, 120, 240):
        s += (f'<g transform="rotate({a} 50 50)">'
              + path('M50 16 A34 34 0 0 1 79 34', c, 10)
              + poly('66,20 88,38 60,44', c) + '</g>')
    return s

def p_toll(c, b):
    return (poly('14,30 86,30 78,16 22,16', c)
            + rect(28, 38, 30, 46, c) + rect(35, 46, 16, 16, b)
            + path('M58 56 H90', RED, 9, dash='14 10'))

def p_charging(c, b):
    return rect(26, 16, 40, 62, c, rx=6) + G(p_bolt(b, c), -4, -4, 0.62) \
        + path('M66 32 L80 42 V68 Q80 78 88 78', c, 7)

def p_cross_med(c, b):
    return rect(40, 16, 20, 68, c) + rect(16, 40, 68, 20, c)

def p_danger_goods(c, b, kind='flame'):
    s = f'<g transform="rotate(45 50 50)">' + rect(24, 24, 52, 52, '#F58220', stroke=c, sw=4) + '</g>'
    if kind == 'flame':
        s += path('M50 26 Q64 44 58 58 Q54 68 50 68 Q46 68 42 58 Q36 44 50 26 Z', BLK, 0, fill=BLK)
    elif kind == 'explosive':
        s += poly('50,24 56,40 72,32 62,46 78,50 62,56 72,70 56,62 50,78 44,62 28,70 38,56 22,50 38,46 28,32 44,40', BLK)
    else:
        s += path('M50 26 Q66 48 66 60 A16 16 0 1 1 34 60 Q34 48 50 26 Z', BLK, 0, fill=BLK)
    return s

def p_tire(c, b, chains=False):
    s = circ(50, 50, 34, c) + circ(50, 50, 17, b) + circ(50, 50, 7, c)
    if chains:
        for a in range(0, 360, 45):
            s += f'<g transform="rotate({a} 50 50)">' + line(50, 12, 50, 26, RED, 7) + '</g>'
    return s

def p_measure(c, b, kind='height'):
    if kind == 'height':
        return (line(24, 18, 76, 18, c, 8) + line(24, 82, 76, 82, c, 8)
                + line(50, 24, 50, 76, c, 7)
                + poly('38,36 50,20 62,36', c) + poly('38,64 50,80 62,64', c)
                + txt('m', 72, 50, 24, c))
    if kind == 'width':
        return (line(18, 24, 18, 76, c, 8) + line(82, 24, 82, 76, c, 8)
                + line(24, 50, 76, 50, c, 7)
                + poly('36,38 20,50 36,62', c) + poly('64,38 80,50 64,62', c)
                + txt('m', 50, 36, 24, c))
    if kind == 'weight':
        return (path('M50 14 V40 M36 28 L50 44 L64 28', c, 9)
                + txt('t', 50, 70, 52, c))
    if kind == 'length':
        return G(p_truck_side(c, b), 0, -14, 0.85) + line(14, 84, 86, 84, c, 6) \
            + poly('26,76 12,84 26,92', c) + poly('74,76 88,84 74,92', c)
    if kind == 'axle':
        return (path('M36 12 V34 M24 22 L36 38 L48 22', c, 8)
                + circ(36, 66, 19, c) + circ(36, 66, 8, b)
                + txt('t', 74, 62, 44, c))
    return txt('!', 50, 50, 64, c)

def p_narrow_bridge(c, b):
    return (path('M22 12 L40 46 L22 88 M78 12 L60 46 L78 88', c, 8)
            + line(14, 46, 86, 46, c, 6) + p_waves(c, b, 62))

def p_hump_bridge(c, b):
    return (path('M8 66 Q50 26 92 66', c, 10) + line(8, 78, 92, 78, c, 6)
            + path('M28 54 V78 M72 54 V78', c, 6))

def p_swing_bridge(c, b):
    return (path('M10 70 H44 M62 70 H92', c, 9)
            + path('M44 70 L78 34', c, 10) + line(50, 84, 50, 70, c, 7)
            + p_waves(c, b, 80))

def p_ped_crossing(c, b):
    s = G(p_ped(c, b), 0, -10, 0.82)
    for i in range(4):
        s += rect(16 + i * 18, 80, 11, 9, c)
    return s

def p_queue(c, b):
    return (G(p_car_front(c, b), -20, 8, 0.62) + G(p_car_front(c, b), 16, -14, 0.62))

def p_crash(c, b):
    return (G(p_car_side(c, b), -18, 10, 0.58)
            + f'<g transform="translate(100 0) scale(-1 1)">' + G(p_car_side(c, b), -18, 10, 0.58) + '</g>'
            + poly('50,18 56,34 72,28 60,42 74,50 58,54 64,70 50,58 38,70 42,54 26,50 40,42 28,28 44,34', RED))

def p_cables(c, b):
    return (path('M8 22 Q50 40 92 22 M8 38 Q50 56 92 38', c, 6)
            + line(20, 14, 20, 86, c, 7) + line(80, 14, 80, 86, c, 7)
            + G(p_bolt(c, b), 0, 18, 0.55))

def p_ford(c, b):
    return (path('M8 40 L36 62 H64 L92 40', c, 9) + p_waves(c, b, 66))

def p_quay(c, b):
    return (poly('8,88 8,30 44,30 44,88', c) + p_waves(c, b, 62)
            + circ(66, 44, 6, c))

def p_soft_shoulder(c, b):
    return (path('M36 12 V88', c, 9)
            + poly('36,20 62,34 48,48 70,62 44,76 60,88 36,88', c))

def p_gravel(c, b):
    s = G(p_car_side(c, b), -8, -14, 0.8)
    for (x, y, r) in [(70, 66, 6), (84, 78, 5), (60, 82, 5), (88, 60, 4)]:
        s += circ(x, y, r, c)
    return s

def p_lines(c, b, n=3):
    s = ''
    for i in range(n):
        y = 34 + i * 17
        s += line(24, y, 76 if i < n - 1 else 58, y, c, 9)
    return s

def p_shield(c, b):
    return (path('M24 16 H76 V48 Q76 74 50 88 Q24 74 24 48 Z', c, 0, fill=c)
            + txt('QL', 50, 46, 30, b))

def p_star(c, b):
    return poly('50,10 61,38 91,38 67,56 76,86 50,68 24,86 33,56 9,38 39,38', c)

def p_slide(c, b):
    return (path('M28 84 V30 M28 44 H44 M28 60 H44 M28 76 H44', c, 7)
            + path('M44 34 Q66 58 88 62 L88 74 Q60 70 44 46 Z', c, 0, fill=c))

def p_divided(c, b, kind='starts'):
    s = rect(45, 12, 10, 76, c)
    if kind == 'starts':
        s += G(p_arrow(c, b, 'up'), -22, 6, 0.62) + G(p_arrow(c, b, 'down'), 22, -6, 0.62) \
            + path('M28 88 Q50 70 72 88', c, 7)
    elif kind == 'ends':
        s += G(p_arrow(c, b, 'up'), -22, -6, 0.62) + G(p_arrow(c, b, 'down'), 22, 6, 0.62) \
            + path('M28 14 Q50 32 72 14', c, 7)
    else:
        s += G(p_arrow(c, b, 'up'), -22, 0, 0.62) + G(p_arrow(c, b, 'down'), 22, 0, 0.62)
    return s

def p_lane_arrows(c, b, dirs):
    # dirs: list of arrow dirs / turn dirs, drawn side by side with lane lines
    n = len(dirs)
    s = ''
    for i in range(n + 1):
        x = 50 + (i - n / 2) * 30
        if 8 < x < 92:
            s += line(x, 14, x, 86, c, 4, dash='10 8')
    for i, d in enumerate(dirs):
        tx = (i - (n - 1) / 2) * 30
        if d in ('left', 'right'):
            pic = p_turn(c, b, d)
        elif d == 'uturn':
            pic = p_uturn(c, b)
        else:
            pic = p_arrow(c, b, d)
        s += G(pic, tx, 0, 0.66 if n > 1 else 0.9)
    return s

def combo(names, c, b, layout='side'):
    pics = [pic(n, c, b) for n in names]
    if len(pics) == 1:
        return pics[0]
    if layout == 'stack':
        return ''.join(G(p, 0, (i - (len(pics) - 1) / 2) * 38, 0.52)
                       for i, p in enumerate(pics))
    if layout == 'diag':
        return G(pics[0], -17, -14, 0.62) + G(pics[1], 17, 16, 0.62)
    return ''.join(G(p, (i - (len(pics) - 1) / 2) * 42, 0, 0.58)
                   for i, p in enumerate(pics))

def pic(name, c, b):
    """Pictogram dispatch. name may carry :params."""
    base, _, param = name.partition(':')
    if base == 'arrow':
        return p_arrow(c, b, param or 'up')
    if base == 'turn':
        return p_turn(c, b, param or 'right')
    if base == 'curve':
        return p_curve(c, b, param or 'right')
    if base == 'double-curve':
        return p_curve(c, b, param or 'right', double=True)
    if base == 'hairpin':
        return p_curve(c, b, param or 'right', hairpin=True)
    if base == 'uturn':
        return p_uturn(c, b, param or 'left')
    if base == 'chevron':
        return p_chevron(c, b, param or 'right')
    if base == 'text':
        t, _, sz = param.partition(':')
        return txt(t, 50, 50, int(sz) if sz else 44, c)
    if base == 'junction':
        return p_junction(c, b, param or 'cross')
    if base == 'narrow':
        return p_narrow(c, b, param or None)
    if base == 'widen':
        return p_widen(c, b, param or None)
    if base == 'slope':
        return p_slope(c, b, param != 'down')
    if base == 'measure':
        return p_measure(c, b, param or 'height')
    if base == 'danger':
        return p_danger_goods(c, b, param or 'flame')
    if base == 'headlight':
        return p_headlight(c, b, param == 'low')
    if base == 'animal':
        return p_animal(c, b, antlers=(param == 'antlers'), horns=(param == 'horns'))
    if base == 'horse':
        return p_horse(c, b, rider=(param == 'rider'))
    if base == 'moto':
        return p_moto(c, b, rider=(param != 'norider'))
    if base == 'bike':
        return p_bike(c, b, rider=(param == 'rider'))
    if base == 'ped':
        return p_ped(c, b, child=(param == 'child'))
    if base == 'slippery':
        return p_slippery(c, b, param or 'car')
    if base == 'divided':
        return p_divided(c, b, param or 'starts')
    if base == 'boat':
        return p_boat(c, b, ferry=(param == 'ferry'))
    if base == 'trailer':
        return p_trailer(c, b, caravan=(param == 'caravan'))
    if base == 'tire':
        return p_tire(c, b, chains=(param == 'chains'))
    if base == 'rail':
        return p_rail_cross(c, b, barriers=(param == 'barriers'))
    if base == 'rocks':
        return p_rocks(c, b, param or 'right')
    simple = {
        'car': p_car_front, 'car-side': p_car_side, 'truck': p_truck_side,
        'truck-front': p_truck_front, 'bus': p_bus_front, 'bus-side': p_bus_side,
        'tram': p_tram_front, 'train': p_train_front, 'children': p_children,
        'elephant': p_elephant, 'tractor': p_tractor, 'tank': p_tank,
        'cart': p_cart, 'handcart': p_handcart, 'rickshaw': p_rickshaw,
        'atv': p_atv, 'snowmobile': p_snowmobile,
        'traffic-light': p_traffic_light, 'camera': p_camera, 'horn': p_horn,
        'fuel': p_fuel, 'skyline': p_skyline, 'tree': p_tree, 'tent': p_tent,
        'bed': p_bed, 'food': p_food, 'phone': p_phone, 'wifi': p_wifi,
        'bolt': p_bolt, 'snowflake': p_snowflake, 'rain': p_rain, 'fog': p_fog,
        'wind': p_wind, 'waves': lambda c, b: p_waves(c, b),
        'tunnel': p_tunnel, 'bridge': p_bridge, 'cliff': p_cliff,
        'bump': p_bump, 'uneven': p_uneven, 'two-way': p_two_way,
        'barrier': p_barrier, 'roadworks': p_roadworks, 'flagger': p_flagger,
        'plane': p_plane, 'disabled': p_disabled, 'stairs': p_stairs,
        'clock': p_clock, 'calendar': p_calendar, 'eye': p_eye,
        'seatbelt': p_seatbelt, 'bin': p_bin, 'recycle': p_recycle,
        'toll': p_toll, 'charging': p_charging, 'cross-med': p_cross_med,
        'lines': lambda c, b: p_lines(c, b), 'shield': p_shield,
        'narrow-bridge': p_narrow_bridge, 'hump-bridge': p_hump_bridge,
        'swing-bridge': p_swing_bridge, 'ped-crossing': p_ped_crossing,
        'queue': p_queue, 'crash': p_crash, 'cables': p_cables,
        'ford': p_ford, 'quay': p_quay, 'soft-shoulder': p_soft_shoulder,
        'gravel': p_gravel,
        'star': p_star, 'slide': p_slide, 'roundabout': p_roundabout,
        'excl': lambda c, b: txt('!', 50, 50, 72, c),
        'mark-x': lambda c, b: path('M28 28 L72 72 M72 28 L28 72', c, 13),
        'mark-plus': lambda c, b: path('M50 24 V76 M24 50 H76', c, 13),
        'moon': lambda c, b: path('M66 14 A38 38 0 1 0 66 86 A30 30 0 1 1 66 14 Z', c, 0, fill=c),
        'dot': lambda c, b: circ(50, 50, 20, c),
        'bar': lambda c, b: rect(16, 42, 68, 16, c),
        'question': lambda c, b: txt('?', 50, 50, 64, c),
    }
    if base in simple:
        return simple[base](c, b)
    return txt('!', 50, 50, 72, c)

# ---------------------------------------------------------------- frames
def frame_warn(inner):
    # QCVN 41:2024 W: equilateral triangle, red border, yellow ground.
    return (f'<polygon points="50,5 95,86 5,86" fill="{YEL}" stroke="{RED}" '
            f'stroke-width="9" stroke-linejoin="round"/>'
            + G(inner, 0, 16, 0.55))

def frame_prohibit(inner):
    return circ(50, 50, 46, WHT, RED, 11) + G(inner, 0, 0, 0.78)

def frame_no_park(inner=None, x=False):
    s = circ(50, 50, 46, BLUE, RED, 10)
    if inner:
        s += G(inner, 0, 0, 0.62)
    s += line(22, 22, 78, 78, RED, 11)
    if x:
        s += line(78, 22, 22, 78, RED, 11)
    return s

def frame_blue_circle(inner):
    return circ(50, 50, 47, BLUE) + G(inner, 0, 0, 0.82)

def frame_info(inner, square=False):
    if square:
        return rect(10, 6, 80, 88, BLUE, rx=7) + G(inner, 0, 0, 0.84)
    return rect(4, 12, 92, 76, BLUE, rx=7) + G(inner, 0, 0, 0.84)

def frame_comp(inner):
    return (rect(5, 16, 90, 68, WHT, rx=6, stroke=BLK, sw=5)
            + G(inner, 0, 0, 0.80))

def dp_stripes(n=3):
    # DP end-of-prohibition: black diagonal stripes clipped to the disc.
    out = '<clipPath id="dpc"><circle cx="50" cy="50" r="44"/></clipPath><g clip-path="url(#dpc)">'
    for i in range(n):
        off = (i - (n - 1) / 2) * 26
        out += line(14 + off, 88, 88 + off, 14, BLK, 8)
    return out + '</g>'

def frame_end(inner=None, stripes=3):
    # DP.133/134/135: white disc, BLUE border, black pictogram + black stripes.
    out = circ(50, 50, 46, WHT, BLUE, 7)
    if inner:
        out += G(inner, 0, 0, 0.76)
    return out + dp_stripes(stripes)

def frame_end_mandatory(inner):
    # R.307/R.404 end of mandatory: blue sign + red diagonal slash.
    return inner + line(18, 82, 82, 18, RED, 10)

def frame_speed(num, kind='max'):
    size = 52 if len(num) < 3 else 42
    if kind == 'max':
        return circ(50, 50, 46, WHT, RED, 11) + txt(num, 50, 50, size, BLK)
    if kind == 'min':
        return circ(50, 50, 47, BLUE) + txt(num, 50, 50, size, WHT)
    if kind == 'end':  # DP.134
        return circ(50, 50, 46, WHT, BLUE, 7) + txt(num, 50, 50, size, BLK) + dp_stripes(3)
    if kind == 'endmin':  # R.307
        return circ(50, 50, 47, BLUE) + txt(num, 50, 50, size, WHT) \
            + line(20, 80, 80, 20, RED, 10)
    if kind == 'night':  # P.127a
        return (circ(50, 50, 46, BLK, RED, 11) + txt(num, 50, 42, size, WHT)
                + txt('ĐÊM', 50, 72, 17, WHT))
    if kind == 'advisory':
        return rect(8, 14, 84, 72, YEL, rx=7, stroke=BLK, sw=5) + txt(num, 50, 50, size, BLK)
    if kind == 'led':
        return (rect(6, 12, 88, 76, BLK, rx=8)
                + txt(num, 50, 50, size, '#FFD400'))
    return circ(50, 50, 46, WHT, RED, 11) + txt(num, 50, 50, size, BLK)

def frame_yield(inner=None):
    # W.208: inverted triangle, red border, YELLOW ground.
    s = (f'<polygon points="6,16 94,16 50,94" fill="{YEL}" stroke="{RED}" '
         f'stroke-width="11" stroke-linejoin="round"/>')
    if inner:
        s += G(inner, 0, -8, 0.52)
    return s

def frame_stop():
    pts = ' '.join(f'{50+46*__import__("math").cos(3.14159/8+i*3.14159/4):.1f},'
                   f'{50+46*__import__("math").sin(3.14159/8+i*3.14159/4):.1f}'
                   for i in range(8))
    inner = ' '.join(f'{50+40*__import__("math").cos(3.14159/8+i*3.14159/4):.1f},'
                     f'{50+40*__import__("math").sin(3.14159/8+i*3.14159/4):.1f}'
                     for i in range(8))
    return (poly(pts, RED)
            + f'<polygon points="{inner}" fill="none" stroke="{WHT}" stroke-width="3"/>'
            + txt('STOP', 50, 50, 25, WHT))

def frame_priority(end=False):
    s = (poly('50,2 98,50 50,98 2,50', WHT)
         + f'<polygon points="50,2 98,50 50,98 2,50" fill="none" stroke="#111111" stroke-width="2.5"/>'
         + poly('50,14 86,50 50,86 14,50', YEL))
    if end:
        s += line(24, 76, 76, 24, BLK, 9)
    return s

def frame_built_up(end=False):
    s = rect(4, 12, 92, 76, BLUE, rx=7) + G(pic('skyline', WHT, BLUE), 0, 0, 0.88)
    if end:
        s += line(14, 82, 86, 18, RED, 10)
    return s

def svg_wrap(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" '
            f'viewBox="0 0 100 100">{body}</svg>\n')

# ---------------------------------------------------------------- picker
VEHICLES = [
    ('heavy-goods', 'truck'), ('goods-vehicle', 'truck'), ('truck', 'truck'),
    ('tour-bus', 'bus'), ('bus', 'bus'), ('motorcycle', 'moto'),
    ('moped', 'moto'), ('tricycle', 'bike'), ('bicycle', 'bike'), ('cyclist', 'bike'),
    ('pedestrian', 'ped'), ('equestrian', 'horse:rider'), ('horse', 'horse'),
    ('tractor', 'tractor'), ('tram', 'tram'), ('train', 'train'),
    ('light-rail', 'tram'), ('tank', 'tank'), ('atv', 'atv'),
    ('snowmobile', 'snowmobile'), ('rickshaw', 'rickshaw'),
    ('hand-cart', 'handcart'), ('caravan-trailer', 'trailer:caravan'),
    ('caravan', 'trailer:caravan'), ('trailer', 'trailer'),
    ('cart', 'cart'), ('taxi', 'car'), ('car', 'car'), ('vehicle', 'car'),
]

def vehicles_in(s):
    found = []
    rest = s
    for phrase, repl in (('heavy-goods-vehicles', 'truck'), ('heavy-good-vehicles', 'truck'),
                         ('goods-vehicles', 'truck'), ('goods-vehicle', 'truck'),
                         ('motor-vehicles', 'car'), ('motor-vehicle', 'car'),
                         ('commercial-vehicles', 'truck'),
                         ('construction-vehicles', 'tractor'),
                         ('abnormal-vehicles', 'truck'),
                         ('low-speed-vehicles', 'tractor'),
                         ('low-speed-vehicle', 'tractor')):
        rest = rest.replace(phrase, repl)
    for kw, name in VEHICLES:
        if kw in rest:
            if name not in found:
                found.append(name)
            rest = rest.replace(kw, ' ')
    return found

def arrow_dirs(s):
    dirs = []
    if 'all-directions' in s:
        return ['left', 'up', 'right']
    if 'straight-or-turn-left' in s or 'straight-or-left' in s or 'left-turn-or-go-straight' in s \
            or 'turn-left-or-straight' in s:
        return ['left', 'up']
    if 'straight-or-turn-right' in s or 'straight-or-right' in s or 'right-turn-or-go-straight' in s \
            or 'turn-right-or-straight' in s:
        return ['up', 'right']
    if 'go-left-or-right' in s or 'turn-left-or-right' in s:
        return ['left', 'right']
    if 'left-or-u-turn' in s or 'turn-left-or-u-turn' in s:
        return ['uturn', 'left']
    if 'turn-left' in s or 'go-left' in s or 'left-turn' in s:
        dirs.append('left')
    if 'turn-right' in s or 'go-right' in s or 'right-turn' in s:
        dirs.append('right')
    if 'go-straight' in s or s.endswith('straight') or 'straight-through' in s:
        dirs.append('up')
    if 'u-turn' in s:
        dirs.append('uturn')
    return dirs

FALLBACKS = []

def choose(code):
    """Return full SVG body for a sign code."""
    cat, _, s = code.partition('--')
    num = re.search(r'-(\d+)$', s)
    num = num.group(1) if num else None

    def warn(name):
        return frame_warn(pic(name, BLK, YEL))
    def warn_combo(names, layout='side'):
        return frame_warn(combo(names, BLK, YEL, layout))
    SIDE = {'car': 'car-side', 'bus': 'bus-side'}
    def prohib(name):
        return frame_prohibit(pic(SIDE.get(name, name), BLK, WHT))
    def prohib_combo(names, layout='stack'):
        names = [SIDE.get(n, n) for n in names]
        return frame_prohibit(combo(names, BLK, WHT, layout))
    def prohib_slash(name):
        # QCVN 41:2024 prohibition slash: thick red diagonal upper-left ->
        # lower-right over the pictogram (P.103-P.114 vehicles/road users,
        # P.123/P.124/P.128/P.136-139 actions).
        return frame_prohibit(pic(SIDE.get(name, name), BLK, WHT)
                              + line(14, 14, 86, 86, RED, 11))
    def prohib_combo_slash(names, layout='stack'):
        names = [SIDE.get(n, n) for n in names]
        return frame_prohibit(combo(names, BLK, WHT, layout)
                              + line(14, 14, 86, 86, RED, 11))
    def blue(name):
        return frame_blue_circle(pic(name, WHT, BLUE))
    def blue_combo(names, layout='side'):
        return frame_blue_circle(combo(names, WHT, BLUE, layout))
    def info(name, square=False):
        return frame_info(pic(name, WHT, BLUE), square)
    def info_combo(names, layout='side'):
        return frame_info(combo(names, WHT, BLUE, layout))
    def comp(name):
        return frame_comp(pic(name, BLK, WHT))
    def comp_combo(names, layout='side'):
        return frame_comp(combo(names, BLK, WHT, layout))
    def end(name):
        return frame_end(pic(name, BLK, WHT))
    def end_combo(names, layout='side'):
        return frame_end(combo(names, BLK, WHT, layout))

    # ---- universal specials
    if s in ('built-up-area', 'living-street', 'urban-area'):
        return frame_built_up(False)
    if s in ('end-of-built-up-area', 'end-of-living-street'):
        return frame_built_up(True)
    if s == 'stop':
        return frame_stop()
    if s == 'yield':
        return frame_yield()
    if s == 'priority-road':
        return frame_priority(False)
    if s == 'end-of-priority-road':
        return frame_priority(True)
    if s == 'no-entry':
        return circ(50, 50, 47, RED) + rect(18, 42, 64, 16, WHT, rx=3)
    if s in ('no-parking-or-no-stopping', 'no-parking-or-stopping'):
        return frame_no_park(x=True)
    if s in ('no-parking', 'no-stopping'):
        return frame_no_park()
    if 'parking' in s and cat in ('information', 'regulatory'):
        if 'bicycle' in s:
            return info_combo(['text:P:52', 'bike'])
        if 'truck' in s:
            return info_combo(['text:P:52', 'truck'])
        if 'caravan' in s:
            return info_combo(['text:P:52', 'trailer:caravan'])
        if 'parallel' in s:
            return frame_info(G(pic('text:P:56', WHT, BLUE), -18, 0, 0.9)
                              + G(pic('car-side', WHT, BLUE), 20, 4, 0.62))
        if 'perpendicular' in s or 'slanted' in s:
            return frame_info(G(pic('text:P:56', WHT, BLUE), -18, 0, 0.9)
                              + G(pic('car', WHT, BLUE), 22, 2, 0.66))
        if 'fee' in s or 'reserved' in s or 'restrictions' in s:
            return info_combo(['text:P:52', 'text:$:44' if 'fee' in s else 'clock'])
        return info('text:P:64', square=True)
    if s == 'hospital' or s == 'emergency-facility':
        return info('text:H:62', square=True)
    if s == 'gas-station':
        return info('fuel', square=True)
    if s == 'charging-station':
        return info('charging', square=True)
    if 'speed-limit' in s or 'speed' in s and num:
        if num:
            if s.startswith('end-of-minimum-speed'):
                return frame_speed(num, 'endmin')
            if 'night' in s:
                return frame_speed(num, 'night')
            if s.startswith('end-of'):
                return frame_speed(num, 'end')
            if 'minimum' in s:
                return frame_speed(num, 'min')
            if 'advisory' in s:
                return frame_speed(num, 'advisory')
            if 'led' in s:
                return frame_speed(num, 'led')
            if cat == 'complementary':
                return frame_comp(G(frame_speed(num, 'max'), 0, 0, 0.86))
            if 'truck' in s:
                return frame_prohibit(G(pic('truck', BLK, WHT), 0, -20, 0.6)
                                      + txt(num, 50, 72, 34, BLK))
            return frame_speed(num, 'max')
    if 'minimum-speed' in s and num:
        return frame_speed(num, 'min')
    if s.startswith('end-of-minimum-speed') and num:
        return frame_speed(num, 'endmin')

    # ---- warning
    if cat == 'warning':
        W = [
            ('school-zone', 'children'), ('children', 'children'),
            ('playground', 'slide'), ('traffic-signals', 'traffic-light'),
            ('traffic-merges-at-signalized', 'traffic-light'),
            ('curve-left-with-junction', 'curve:left'),
            ('curve-right-with-junction', 'curve:right'),
            ('double-turn-first-left', 'double-curve:left'),
            ('double-turn-first-right', 'double-curve:right'),
            ('double-curve-first-left', 'double-curve:left'),
            ('double-curve-first-right', 'double-curve:right'),
            ('double-reverse-curve-left', 'double-curve:left'),
            ('double-reverse-curve-right', 'double-curve:right'),
            ('triple-curve-left', 'double-curve:left'),
            ('triple-curve-right', 'double-curve:right'),
            ('triple-reverse-curve-left', 'double-curve:left'),
            ('triple-reverse-curve-right', 'double-curve:right'),
            ('winding-road-first-left', 'double-curve:left'),
            ('winding-road-first-right', 'double-curve:right'),
            ('winding-road-to-left', 'double-curve:left'),
            ('winding-road-to-right', 'double-curve:right'),
            ('winding-road', 'double-curve:right'),
            ('single-reverse-curve', 'double-curve:right'),
            ('hairpin-curve-left', 'hairpin:left'),
            ('hairpin-curve-right', 'hairpin:right'),
            ('loop-270', 'hairpin:right'), ('loop-pretzel', 'hairpin:left'),
            ('sharp-turn', 'turn:right'),
            ('curve-left', 'curve:left'), ('curve-right', 'curve:right'),
            ('turn-left-or-right', None), ('turn-left', 'turn:left'),
            ('turn-right', 'turn:right'), ('u-turn', 'uturn'),
            ('horizontal-alignment-left', 'chevron:left'),
            ('horizontal-alignment-right', 'chevron:right'),
            ('steep-ascent-and-descent', 'slope:up'),
            ('steep-ascent', 'slope:up'), ('steep-descent', 'slope:down'),
            ('double-descent', 'slope:down'),
            ('slippery-bicycles', 'slippery:bike'),
            ('slippery-motorcycles', 'slippery:moto'),
            ('slippery', 'slippery:car'),
            ('icy-road', 'snowflake'), ('snow', 'snowflake'),
            ('foggy', 'fog'), ('severe-weather', 'rain'),
            ('crosswinds', 'wind'), ('wind', 'wind'),
            ('falling-rocks-or-debris-left', 'rocks:left'),
            ('falling-rocks-or-debris-right', 'rocks:right'),
            ('cliff', 'cliff'), ('quay-or-river-bank', 'quay'),
            ('ford', 'ford'), ('arch-bridge', 'hump-bridge'),
            ('narrow-bridge', 'narrow-bridge'), ('opening-or-swing-bridge', 'swing-bridge'),
            ('bridge', 'bridge'), ('tunnel', 'tunnel'),
            ('railroad-crossing-with-barriers', 'barrier'),
            ('railroad-crossing-without-barriers', 'train'),
            ('railroad-crossing', 'rail'), ('railroad-intersection', 'rail'),
            ('trams-crossing', 'tram'), ('light-rail', 'tram'),
            ('bicycles-caution-on-rail-tracks', 'bike'),
            ('bicycles-crossing', 'bike'), ('bicycles-and-others', 'bike'),
            ('motorcycles-crossing', 'moto'), ('trucks-crossing', 'truck'),
            ('trucks-rollover', 'truck'), ('vehicles-crossing', 'car'),
            ('vehicles-and-others', 'car'), ('pedestrians-crossing', 'ped-crossing'),
            ('disabled-persons-crossing', 'disabled'),
            ('equestrians-crossing', 'horse:rider'),
            ('horse-crossing', 'horse'), ('domestic-animals', 'animal:horns'),
            ('wild-animals', 'animal:antlers'), ('elephant', 'elephant'),
            ('animal-drawn', 'horse'), ('carts', 'cart'),
            ('rickshaws', 'rickshaw'), ('tractors', 'tractor'),
            ('tanks-crossing', 'tank'), ('golf-carts', 'atv'),
            ('atv', 'atv'), ('snowmobiles', 'snowmobile'),
            ('skiers', 'ped'), ('logging-vehicles', 'truck'),
            ('emergency-vehicles', 'cross-med'),
            ('roadworks', 'roadworks'), ('construction', 'roadworks'),
            ('flaggers', 'flagger'), ('road-blocks', 'barrier'),
            ('gate', 'barrier'), ('bollard', 'barrier'),
            ('checkpoint', 'barrier'), ('ramp-closed', 'barrier'),
            ('road-closed', 'barrier'),
            ('road-bump-with-speed-limit', 'bump'), ('road-bump', 'bump'),
            ('uneven', 'uneven'), ('dip', 'uneven'), ('ruts', 'uneven'),
            ('gravel', 'gravel'), ('loose-road', 'uneven'),
            ('soft-road', 'uneven'), ('soft-shoulder', 'soft-shoulder'),
            ('sand', 'uneven'), ('fresh-oil', 'uneven'),
            ('pavement-ends', 'uneven'), ('pavement-ahead', 'uneven'),
            ('low-ground-clearance', 'uneven'),
            ('road-narrows-left', 'narrow:left'),
            ('road-narrows-right', 'narrow:right'),
            ('road-narrows', 'narrow'),
            ('road-widens-left', 'widen:left'),
            ('road-widens-right', 'widen:right'),
            ('road-widens', 'widen'),
            ('crossroads-with-priority-to-the-right', 'junction:cross'),
            ('crossroads', 'junction:cross'),
            ('junction-with-a-side-road-acute-left', 'junction:skew-left'),
            ('junction-with-a-side-road-acute-right', 'junction:skew-right'),
            ('junction-with-a-side-road-perpendicular-left', 'junction:side-left'),
            ('junction-with-a-side-road-perpendicular-right', 'junction:side-right'),
            ('junction-with-side-roads', 'junction:side-both'),
            ('junction-with-merge-from-left', 'junction:merge-left'),
            ('junction-with-merge-from-right', 'junction:merge-right'),
            ('traffic-merges-left-and-right', 'junction:merge-left'),
            ('traffic-merges-left', 'junction:merge-left'),
            ('traffic-merges-right', 'junction:merge-right'),
            ('entering-roadway-merge', 'junction:merge-right'),
            ('added-lane', 'junction:merge-right'),
            ('curve-out-intersection-left', 'junction:side-left'),
            ('curve-out-intersection-right', 'junction:side-right'),
            ('double-side-roads-left', 'junction:side-left'),
            ('double-side-roads-right', 'junction:side-right'),
            ('skewed-t-roads-left', 'junction:skew-left'),
            ('skewed-t-roads-right', 'junction:skew-right'),
            ('t-roads', 'junction:t'), ('y-roads', 'junction:y'),
            ('offset-roads', 'junction:offset'),
            ('dead-end-go-left', 'turn:left'), ('dead-end-go-right', 'turn:right'),
            ('dead-end', 'junction:t'),
            ('divided-highway-ends', 'divided:ends'),
            ('divided-highway-on-left', 'divided:starts'),
            ('divided-highway-on-right', 'divided:starts'),
            ('divided-highway-to-left', 'divided:starts'),
            ('divided-highway-to-right', 'divided:starts'),
            ('divided-highway', 'divided:starts'),
            ('two-way-traffic', 'two-way'),
            ('roundabout', 'roundabout'),
            ('height-restriction', 'measure:height'),
            ('width-restriction', 'measure:width'),
            ('length-restriction', 'measure:length'),
            ('weight-limit-per-tandem-axle', 'measure:axle'),
            ('weight-limit', 'measure:weight'),
            ('axle-restriction', 'measure:axle'),
            ('camera', 'camera'), ('speed-camera', 'camera'),
            ('electricity', 'cables'), ('low-flying-aircraft', 'plane'),
            ('ferry', 'boat:ferry'), ('forest', 'tree'),
            ('limited-lighting-under-trees', 'tree'),
            ('village', 'skyline'), ('expressway', 'divided:starts'),
            ('reserved-lane', 'arrow:up'), ('reversible-lanes', 'two-way'),
            ('keep-distance', 'queue'), ('occupied-lanes', 'queue'),
            ('traffic-queues', 'queue'), ('traffic-slow', 'queue'),
            ('no-passing-zone', 'queue'), ('accident-area', 'crash'),
            ('restricted-zone', 'excl'), ('other-danger', 'excl'),
            ('texts', 'lines'), ('towing', 'car-side'),
            ('trail-crossing', 'ped'), ('bus-stop-ahead', 'bus'),
            ('road-toll-ahead', 'toll'), ('detour', 'arrow:up-right'),
            ('go-left', 'arrow:left'), ('go-right', 'arrow:right'),
            ('keep-left', 'arrow:down-left'), ('keep-right', 'arrow:down-right'),
            ('pass-left-or-right', 'two-way'),
            ('shared-lane-motorcycles-bicycles', None),
            ('lane-closed', 'barrier'), ('closed-lane', 'barrier'),
            ('descent-or-climbing-lanes', 'slope:up'),
            ('reduced-maximum-speed-limit', 'excl'),
            ('slow', None),
        ]
        if any(k in s for k in ('emu', 'kangaloo', 'kangaroo', 'kiwi', 'koala',
                                'monkey', 'panda', 'polar-bear', 'rabbit',
                                'raccoon', 'wombat', 'bear', 'camel', 'frog')):
            return warn('animal')
        if 'lane-closed' in s or 'closed-lane' in s:
            return frame_warn(G(pic('barrier', BLK, YEL), 0, 6, 0.9))
        if 'dual-lanes' in s or 'triple-lanes' in s:
            dirs = arrow_dirs(s) or ['up']
            if 'all-directions' in s:
                dirs = ['left', 'up', 'right']
            return frame_warn(p_lane_arrows(BLK, YEL, dirs))
        if 'stop-ahead' in s:
            return frame_warn(G(frame_stop(), 0, 0, 0.8))
        if 'yield-ahead' in s:
            return frame_warn(G(frame_yield(), 0, 0, 0.82))
        if s == 'slow':
            return frame_warn(txt('ĐI CHẬM', 50, 50, 21, BLK))
        if 'reduced-maximum-speed-limit' in s:
            return frame_warn(G(frame_speed('40', 'max'), 0, 0, 0.85))
        if 'dual-path' in s:
            return warn_combo(['bike', 'ped'])
        if 'curve' in s and 'junction' in s:
            return warn_combo(['curve:' + ('left' if 'left' in s else 'right'),
                               'junction:side-' + ('left' if 'left' in s else 'right')])
        if 'shared-lane' in s:
            return warn_combo(['moto', 'bike'])
        if 'turn-left-or-right' in s:
            return frame_warn(p_lane_arrows(BLK, YEL, ['left', 'right']))
        if 'crossing' in s and not any(k in s for k, _ in W):
            v = vehicles_in(s)
            return warn(v[0] if v else 'ped')
        for kw, name in W:
            if kw in s and name:
                return warn(name)
        v = vehicles_in(s)
        if v:
            return warn(v[0])
        FALLBACKS.append(code)
        return warn('excl')

    # ---- complementary (bien phu)
    if cat == 'complementary':
        if s.startswith('except-') or s.startswith('including-'):
            v = vehicles_in(s)
            if s.startswith('except-') and 'polluting' not in s:
                name = v[0] if v else 'car'
                name = {'car': 'car-side', 'bus': 'bus-side'}.get(name, name)
                return frame_comp(pic(name, BLK, WHT)
                                  + line(18, 82, 82, 18, RED, 10))
            mark = 'mark-x' if s.startswith('except-') else 'mark-plus'
            if 'polluting' in s:
                dots = circ(34, 50, 13, '#1FA84A')
                if 'yellow' in s:
                    dots += circ(56, 50, 13, '#FFC400')
                if 'red' in s:
                    dots += circ(78, 50, 13, RED)
                return frame_comp(dots + G(pic(mark, BLK, WHT), -26, -22, 0.6))
            return comp_combo([v[0] if v else 'car', mark])
        if 'chevron' in s:
            return (rect(5, 16, 90, 68, YEL, rx=6, stroke=BLK, sw=5)
                    + G(pic('chevron:' + ('left' if 'left' in s else 'right'),
                            BLK, YEL), 0, 0, 0.95))
        if 'obstacle-delineator' in s:
            post = ''
            for i in range(4):
                post += rect(40, 18 + i * 17, 20, 17, RED if i % 2 == 0 else WHT,
                             stroke=BLK, sw=3)
            return frame_comp(post)
        if 'dangerous-or-pollutant' in s:
            return comp('danger:flame')
        if 'height-limit' in s:
            return comp('measure:height')
        if 'width-limit' in s:
            return comp('measure:width')
        if 'weight-limit' in s:
            return comp('measure:weight')
        if 'distance' in s:
            return comp_combo(['arrow:left', 'arrow:right'])
        if 'time-restrictions' in s or 'working-days' in s or 'weekends' in s:
            return comp('clock' if 'time' in s else 'calendar')
        if 'when-' in s or s == 'snow':
            if 'rain' in s and 'snow' in s:
                return comp_combo(['rain', 'snowflake'])
            if 'rain' in s or 'wet' in s:
                return comp('rain')
            if 'fog' in s:
                return comp('fog')
            return comp('snowflake')
        if 'camera' in s or 'photo-enforced' in s:
            return comp('camera')
        if 'tow-away' in s:
            return comp_combo(['car-side', 'arrow:up-right'])
        if 'dead-end' in s:
            return comp('junction:t')
        if 'one-direction' in s:
            return comp('arrow:' + ('left' if 'left' in s else 'right'))
        if 'detour' in s:
            v = vehicles_in(s)
            if v:
                return comp_combo(v[:2] + ['arrow:up-right'])
            return comp('arrow:up-right')
        if 'both-directions' in s or 'restriction-in-both-directions' in s:
            return comp_combo(['arrow:left', 'arrow:right'])
        if ('pass-' in s or 'keep-' in s or 'go-' in s
                or 'turn-' in s or 'roundabout-go' in s or 'lane-control' in s) \
                and not vehicles_in(s):
            dirs = arrow_dirs(s)
            if 'roundabout' in s:
                return comp('roundabout')
            if dirs:
                return frame_comp(p_lane_arrows(BLK, WHT, dirs))
        if 'steep-ascent' in s:
            return comp('slope:up')
        if 'steep-descent' in s:
            return comp('slope:down')
        if 'slippery' in s:
            return comp('slippery:car')
        if 'soft-shoulder' in s:
            return comp('uneven')
        if 'traffic-queues' in s or 'accident-area' in s:
            return comp('car' if 'queues' in s else 'excl')
        if 'playground' in s:
            return comp('slide')
        if 'trees' in s:
            return comp('tree')
        if 'disabled' in s:
            return comp('disabled')
        if 'priority-route' in s:
            # S.506: thick line = priority road direction.
            return frame_comp(path('M50 12 V88', BLK, 16)
                              + path('M50 50 H84 M50 50 H16', BLK, 7))
        if 'end-of-road-works' in s:
            return end('roadworks')
        if 'two-way-traffic' in s:
            return comp('two-way')
        if 'advisory' in s:
            return frame_comp(G(frame_speed('40', 'advisory'), 0, 0, 0.82))
        if 'lane-control' in s:
            return frame_comp(p_lane_arrows(BLK, WHT, ['up', 'up']))
        if s.startswith('pass-') or s.startswith('keep-'):
            return comp('arrow:down-' + ('left' if 'left' in s else 'right'))
        if 'bike-route' in s:
            return comp_combo(['bike', 'arrow:up-right'])
        if 'railroad' in s:
            return comp('rail')
        v = vehicles_in(s)
        if v:
            dirs = arrow_dirs(s)
            if dirs and ('turn' in s or 'go-' in s):
                return comp_combo([v[0], 'turn:' + dirs[0]] if dirs[0] in ('left', 'right')
                                  else [v[0], 'arrow:' + dirs[0]])
            if 'detour' in s:
                return comp_combo([v[0], 'arrow:up-right'])
            v = [{'car': 'car-side', 'bus': 'bus-side'}.get(x, x) for x in v]
            return comp_combo(v[:2]) if len(v) > 1 else comp(v[0])
        if 'pedestrian' in s:
            return comp('ped')
        FALLBACKS.append(code)
        return comp('excl')

    # ---- information (chi dan)
    if cat == 'information':
        if s.startswith('end-of-'):
            rest = s[7:]
            if 'built-up' in rest or 'living' in rest:
                return frame_built_up(True)
            if 'minimum-speed' in rest and num:
                return frame_speed(num, 'end')
            if 'advisory' in rest and num:
                return frame_end(txt(num, 50, 50, 42, BLK))
            v = vehicles_in(rest)
            if 'bicycle-lane' in rest or 'car-pool' in rest:
                return frame_end_mandatory(blue('bike' if 'bicycle' in rest else 'car'))
            if 'motorway' in rest or 'limited-access' in rest:
                return frame_end_mandatory(
                    rect(4, 12, 92, 76, '#009444', rx=7)
                    + G(pic('divided:starts', WHT, '#009444'), 0, 0, 0.84))
            if 'tunnel' in rest:
                return frame_end_mandatory(info('tunnel'))
            if 'overtaking' in rest:
                return frame_end(G(pic('truck', BLK, WHT), -19, 6, 0.60)
                                 + G(pic('car-side', BLK, WHT), 19, 6, 0.60))
            if 'road-works' in rest:
                return end('roadworks')
            if 'two-way' in rest:
                return end('two-way')
            return end(v[0] if v else 'excl')
        I = [
            ('airport', 'plane'), ('flight-port', 'plane'),
            ('bus-stop', 'bus'), ('tram-bus-stop', 'tram'),
            ('train-or-light-rail-station', 'train'), ('subway', 'train'),
            ('vehicles-on-rails', 'tram'), ('trams-crossing', 'tram'),
            ('camera', 'camera'), ('camp', 'tent'), ('trailer-camping', 'tent'),
            ('lodging', 'bed'), ('food', 'food'), ('picnic', 'tree'),
            ('rest-area', 'tree'), ('playground', 'slide'),
            ('children', 'children'), ('disabled', 'disabled'),
            ('telephone', 'phone'), ('wireless-internet', 'wifi'),
            ('toll-station', 'toll'), ('tunnel', 'tunnel'),
            ('dead-end', 'junction:t'), ('directions', 'arrow:up-right'),
            ('highway-directions', 'arrow:up-right'),
            ('exit-ahead', 'arrow:up-right'), ('highway-exit', 'arrow:up-right'),
            ('motorway-exit-ahead', 'arrow:up-right'),
            ('highway-interchange', 'junction:cross'),
            ('interstate-route', 'shield'), ('highway-interstate-route', 'shield'),
            ('highway-reference-location', 'shield'),
            ('motorway', 'divided:starts'), ('limited-access-road', 'divided:starts'),
            ('central-lane', 'arrow:up'), ('car-pool-lane', 'car'),
            ('hazardous-goods-vehicles-lane', 'danger:flame'),
            ('height-limit', 'measure:height'), ('weight-limit', 'measure:weight'),
            ('weight-and-height-limit', 'measure:weight'),
            ('litter-container', 'bin'), ('recycle', 'recycle'),
            ('recreational-vehicle-sanitary', 'trailer:caravan'),
            ('park-and-ride', 'text:P:52'), ('cargo-loading', 'truck'),
            ('passenger-loading', 'ped'), ('emergency-facility', 'cross-med'),
            ('equestrians-permitted', 'horse:rider'),
            ('hiking', 'ped'), ('road-skating', 'ped'), ('stairs', 'stairs'),
            ('safety-zone', 'ped'), ('pedestrians-crossing', 'ped'),
            ('pedestrians-only', 'ped'), ('pedestrians-permitted', 'ped'),
            ('trail-crossing', 'ped'), ('tourism-information', 'text:i:64'),
            ('tourist-attraction', 'star'), ('tsunami', 'waves'),
            ('hurricane', 'wind'), ('water-protection-zone', 'danger:drop'),
            ('road-bump', 'bump'), ('stop-line', 'bar'),
            ('stop-permitted', 'text:P:52'),
            ('street-name', 'lines'),
            ('general-speed-limit-at-city-border', 'skyline'),
            ('overtaking-allowed', None), ('traffic-merges-left', 'junction:merge-left'),
            ('traffic-merges-right', 'junction:merge-right'),
            ('pass-on-either-side', 'arrow:down-left'),
            ('shared-path', None),
        ]
        if 'dead-end' in s:
            # I.405: blue square, white T, red top bar.
            body = path('M50 84 V42 M20 42 H80', WHT, 13) + rect(16, 26, 68, 13, RED)
            if 'right' in s:
                body = path('M24 84 V42 H78', WHT, 13) + rect(66, 26, 13, 32, RED)
            elif 'left' in s:
                body = path('M76 84 V42 H22', WHT, 13) + rect(21, 26, 13, 32, RED)
            return frame_info(body, square=True)
        if s in ('pedestrians-crossing', 'children-crossing'):
            return frame_info(pic('ped-crossing' if 'pedestrians' in s else 'children',
                                  WHT, BLUE), square=True)
        if s in ('motorway', 'limited-access-road'):
            return (rect(4, 12, 92, 76, '#009444', rx=7)
                    + G(pic('divided:starts', WHT, '#009444'), 0, 0, 0.84))
        if 'general-speed-limit-at-city-border' in s:
            return frame_info(G(pic('skyline', WHT, BLUE), -16, 0, 0.72)
                              + G(frame_speed('50', 'max'), 26, 0, 0.55))
        if 'lane-control' in s or 'truck-lane' in s or 'truck-trailer-lane' in s \
                or 'bus-lane' in s or 'bicycle-lane' in s or 'highway-preferential-lane' in s:
            dirs = arrow_dirs(s) or ['up']
            base = frame_info(p_lane_arrows(WHT, BLUE, dirs))
            if 'bus' in s:
                return info_combo(['bus', 'arrow:up'])
            if 'bicycle' in s:
                return info_combo(['bike', 'arrow:up'])
            if 'truck' in s:
                return info_combo(['truck', 'arrow:' + dirs[0]])
            return base
        if 'go-' in s or 'turn-' in s:
            dirs = arrow_dirs(s)
            if dirs:
                return frame_info(p_lane_arrows(WHT, BLUE, dirs))
        if 'bike-route' in s:
            return info_combo(['bike', 'arrow:up-right'])
        if 'cycling-two-abreast' in s:
            return info_combo(['bike', 'bike'])
        if 'bicycles-crossing' in s or 'bicycle' in s:
            return info('bike')
        if 'shared-path' in s:
            return frame_info(G(pic('bike', WHT, BLUE), -20, 0, 0.66)
                              + line(50, 20, 50, 80, WHT, 5)
                              + G(pic('ped', WHT, BLUE), 20, 0, 0.66))
        if 'overtaking-allowed' in s:
            return info_combo(['car', 'truck'])
        for kw, name in I:
            if kw in s and name:
                return info(name, square=s in ('bus-stop', 'hospital', 'tram-bus-stop', 'emergency-facility'))
        v = vehicles_in(s)
        if v:
            return info_combo(v[:2]) if len(v) > 1 else info(v[0])
        FALLBACKS.append(code)
        return info('excl')

    # ---- regulatory (cam & hieu lenh)
    if cat == 'regulatory':
        if s.startswith('end-of-'):
            rest = s[7:]
            if 'maximum-speed-limit' in rest:
                return frame_speed(num, 'end') if num else frame_end(None, stripes=5)
            if 'priority-road' in rest:
                return frame_priority(True)
            if 'no-parking' in rest:
                return frame_end(G(frame_no_park(x='stopping' in rest), 0, 0, 0.8))
            if 'no-horn' in rest:
                return end('horn')
            if 'no-overtaking' in rest:
                # DP.133: blue border, two black cars, black stripes.
                v = vehicles_in(rest)
                left = v[0] if v and v[0] != 'car' else 'car-side'
                left = {'bus': 'bus-side'}.get(left, left)
                return frame_end(G(pic(left, BLK, WHT), -19, 6, 0.60)
                                 + G(pic('car-side', BLK, WHT), 19, 6, 0.60))
            if 'one-way' in rest:
                return frame_end_mandatory(frame_info(pic('arrow:up', WHT, BLUE)))
            if 'school-zone' in rest:
                return end('children')
            if 'prohibition' in rest:
                return frame_end(None, stripes=5)  # DP.135
            if 'speed-limit-zone' in rest:
                return frame_end(None, stripes=5)
            if 'low-beam' in rest:
                return frame_end_mandatory(blue('headlight:low'))
            if 'snow-chains' in rest:
                return frame_end_mandatory(blue('tire:chains'))
            if 'parking-zone' in rest:
                return frame_end_mandatory(info('text:P:64', square=True))
            if 'shared-path' in rest or 'dual-path' in rest:
                return frame_end_mandatory(blue_combo(['bike', 'ped']))
            v = vehicles_in(rest)
            if v:
                # R.404: blue mandatory sign + red slash.
                names = v[:2]
                if set(names) <= {'ped'}:
                    body = blue('ped')
                elif set(names) <= {'bike'}:
                    body = blue('bike')
                elif len(names) > 1:
                    body = frame_info(combo(names, WHT, BLUE))
                else:
                    body = frame_info(pic(names[0], WHT, BLUE))
                return frame_end_mandatory(body)
            return frame_end(None, stripes=5)
        if s.startswith('no-') or s.startswith('do-not-'):
            rest = s[3:] if s.startswith('no-') else s[7:]
            if 'parking' in rest or 'stopping' in rest:
                if 'bicycle' in rest or 'motorcycle' in rest:
                    return frame_no_park(G(pic('bike', WHT, BLUE), 0, 0, 0.9))
                if 'bus-stop' in rest:
                    return frame_no_park(G(pic('bus', WHT, BLUE), 0, 0, 0.9))
                return frame_no_park(x=('stopping' in rest and 'parking' in rest))
            slash = line(14, 14, 86, 86, RED, 11)
            if 'go-straight-or-turn-left' in rest:
                return frame_prohibit(combo(['turn:left', 'arrow:up'], BLK, WHT) + slash)
            if 'go-straight-or-turn-right' in rest:
                return frame_prohibit(combo(['arrow:up', 'turn:right'], BLK, WHT) + slash)
            if 'left-or-u-turn' in rest:
                return frame_prohibit(combo(['uturn', 'turn:left'], BLK, WHT) + slash)
            if 'u-turn' in rest:
                return prohib_slash('uturn')
            if 'turn-on-red' in rest or 'right-turn-on-red' in rest:
                return frame_prohibit(combo(['turn:right', 'traffic-light'], BLK, WHT) + slash)
            if 'turns' in rest:
                return frame_prohibit(combo(['turn:left', 'turn:right'], BLK, WHT) + slash)
            if 'left-turn' in rest:
                return prohib_slash('turn:left')
            if 'right-turn' in rest:
                return prohib_slash('turn:right')
            if 'straight' in rest:
                return prohib_slash('arrow:up')
            if 'overtaking' in rest or rest == 'pass' or 'passing' in rest:
                # P.125: RED car on the LEFT, black car on the right.
                # P.126: RED truck on the left, black car on the right.
                v = vehicles_in(rest)
                left = v[0] if v and v[0] != 'car' else 'car-side'
                left = {'bus': 'bus-side'}.get(left, left)
                return frame_prohibit(
                    G(pic(left, RED, WHT), -19, 6, 0.60)
                    + G(pic('car-side', BLK, WHT), 19, 6, 0.60))
            if 'horn' in rest:
                return prohib_slash('horn')
            if 'lane-change-to-left' in rest:
                return prohib_slash('arrow:up-left')
            if 'lane-change-to-right' in rest:
                return prohib_slash('arrow:up-right')
            if 'horizontal-turn' in rest:
                return prohib_slash('turn:right')
            if 'through-trucks' in rest:
                return prohib_slash('truck')
            if 'learner' in rest:
                return prohib_slash('text:L:56')
            if 'two-stage' in rest:
                return prohib_slash('moto')
            if 'hawkers' in rest:
                return prohib_slash('ped')
            if 'skiing' in rest:
                return prohib_slash('ped')
            if 'studded-snow-chains' in rest:
                return prohib_slash('tire:chains')
            if 'dangerous' in rest or 'explosives' in rest or 'pollutant' in rest:
                kind = 'explosive' if 'explosives' in rest else (
                    'drop' if 'water' in rest else 'flame')
                return frame_prohibit(pic('truck', BLK, WHT)
                                      + G(pic('danger:' + kind, BLK, WHT), -14, -16, 0.42)
                                      + slash)
            if 'cargo-loading' in rest:
                return prohib_slash('truck')
            if 'passenger-loading' in rest:
                return prohib_slash('ped')
            if 'block-intersection' in rest:
                return prohib_slash('junction:cross')
            if 'stop-on-tracks' in rest:
                return prohib_slash('train')
            if 'abnormal-vehicles' in rest:
                return prohib_slash('truck')
            v = vehicles_in(rest)
            if v:
                return prohib_combo_slash(v[:3]) if len(v) > 1 else prohib_slash(v[0])
            FALLBACKS.append(code)
            return prohib_slash('excl')
        if 'light-rail-do-not-pass' in s:
            return frame_prohibit(G(pic('tram', RED, WHT), -19, 6, 0.60)
                                  + G(pic('car-side', BLK, WHT), 19, 6, 0.60))
        if 'one-way' in s:
            d = 'left' if 'left' in s else ('right' if 'right' in s else 'up')
            return frame_info(pic('arrow:' + d, WHT, BLUE))
        if s in ('yield-or-stop-for-pedestrians', 'give-way-to-bicycles',
                 'bicycles-yield-or-use-signal', 'turning-vehicles-yield-to-pedestrians'):
            v = vehicles_in(s)
            return warn(v[0] if v else 'ped')
        if 'give-way-to-oncoming' in s:
            # P.132: red ring, RED arrow up (own direction), black arrow down.
            return frame_prohibit(G(pic('arrow:up', RED, WHT), -17, 0, 0.8)
                                  + G(pic('arrow:down', BLK, WHT), 17, 0, 0.8))
        if 'priority-over-oncoming' in s:
            # I.406: blue square, WHITE arrow up, red arrow down.
            return frame_info(G(pic('arrow:up', WHT, BLUE), -17, 0, 0.8)
                              + G(pic('arrow:down', RED, BLUE), 17, 0, 0.8), square=True)
        if 'dual-lanes' in s or 'triple-lanes' in s or 'lane-control' in s \
                or 'reversible-lanes' in s or 'stay-in-lane' in s:
            if 'bicyclists-and-pedestrians' in s:
                return blue_combo(['bike', 'ped'])
            dirs = arrow_dirs(s) or ['up']
            if 'all-directions' in s:
                dirs = ['left', 'up', 'right']
            if 'no-u-turn' in s:
                dirs = ['left']
            return frame_blue_circle(p_lane_arrows(WHT, BLUE, dirs))
        if 'dual-path' in s or 'shared-path' in s:
            names = []
            if 'bicycle' in s:
                names.append('bike')
            if 'pedestrian' in s:
                names.append('ped')
            if 'equestrian' in s:
                names.append('horse:rider')
            names = names or ['bike', 'ped']
            body = ''
            for i, n in enumerate(names[:3]):
                body += G(pic(n, WHT, BLUE), (i - (len(names[:3]) - 1) / 2) * 34, 0, 0.56)
            return frame_blue_circle(body)
        if 'height-limit' in s:
            return prohib('measure:height')
        if 'width-limit' in s:
            return prohib('measure:width')
        if 'length-limit' in s:
            return prohib('measure:length')
        if 'weight-limit' in s or 'axle-limit' in s:
            if 'with-trucks' in s:
                return prohib_combo(['truck', 'measure:weight'])
            return prohib('measure:axle' if 'axle' in s else 'measure:weight')
        if 'minimum-safe-distance' in s:
            # P.121: red ring, two cars, distance value.
            return frame_prohibit(
                G(pic('car-side', BLK, WHT), -20, -8, 0.55)
                + G(pic('car-side', BLK, WHT), 20, -8, 0.55)
                + txt('50m', 50, 76, 26, BLK))
        if 'advisory-maximum-speed-limit' in s:
            return frame_comp(G(frame_speed('40', 'advisory'), 0, 0, 0.82))
        if 'dual-speed-limits' in s:
            return frame_prohibit(G(frame_speed('50', 'max'), -20, 0, 0.62)
                                  + G(frame_speed('80', 'max'), 20, 0, 0.62))
        if 'your-speed' in s:
            return frame_comp(txt('KM/H', 50, 50, 30, BLK))
        if 'speed-limit-zone' in s:
            return frame_info(G(frame_speed('30', 'max'), 0, 0, 0.78), square=True)
        if 'speeding-fines' in s:
            return prohib_slash('camera')
        if 'radar-enforced' in s or 'photo-enforced' in s:
            return comp('camera')
        if 'fine-for-littering' in s:
            return prohib_slash('bin')
        if s == 'text':
            return frame_comp(pic('lines', BLK, WHT))
        if 'state-route' in s:
            return comp('shield')
        if 'toll-pass' in s:
            return info('toll')
        if 'road-closed' in s:
            return circ(50, 50, 46, WHT, RED, 11)  # P.101 duong cam: plain ring
        if 'wrong-way' in s:
            return rect(4, 22, 92, 56, RED, rx=7) + txt('NGƯỢC', 50, 50, 28, WHT)
        if 'divided-highway' in s:
            kind = 'ends' if 'ends' in s else 'starts'
            return warn('divided:' + kind)
        if 'circular-intersection' in s or 'roundabout' in s:
            return blue('roundabout')
        if 'keep-left' in s:
            return blue('arrow:down-left')
        if 'keep-right' in s:
            return blue('arrow:down-right')
        if 'pass-on-either-side' in s:
            return blue_combo(['arrow:down-left', 'arrow:down-right'])
        if 'detour' in s:
            return blue('arrow:' + ('left' if 'left' in s else 'right'))
        if 'go-' in s or 'turn-' in s or s == 'u-turn' or 'all-directions' in s \
                or 'all-way' in s:
            if 'bicycles' in s:
                dirs = arrow_dirs(s) or ['up']
                return blue_combo(['bike', 'arrow:' + dirs[0]])
            dirs = arrow_dirs(s) or ['up']
            return frame_blue_circle(p_lane_arrows(WHT, BLUE, dirs))
        if 'horn' in s:
            return blue('horn')
        if 'headlights' in s:
            return blue('headlight:low' if 'low' in s else 'headlight')
        if 'snow-chains' in s:
            return blue('tire:chains')
        if 'wear-seat-belt' in s:
            return blue('seatbelt')
        if 'look' in s:
            return blue('eye')
        if 'cross-only' in s or 'crosswalk' in s or 'use-crosswalk' in s \
                or 'in-street-pedestrian-crossing' in s:
            return blue_combo(['ped', 'traffic-light']) if 'signal' in s or 'green' in s \
                else blue('ped')
        if 'cyclists-dismount' in s:
            return blue_combo(['ped', 'bike'])
        if 'bicycles-push-button' in s or 'pedestrians-push-button' in s:
            return blue_combo(['bike' if 'bicycle' in s else 'ped', 'dot'])
        if 'bicycles-stop-on-red' in s or 'stop-here-on-red' in s \
                or 'stop-signals' in s or 'left-turn-yield-on-green' in s:
            return blue_combo(['traffic-light', 'turn:left' if 'left-turn' in s else 'bike'
                               if 'bicycle' in s else 'car'])
        if 'bicycles-wrong-way' in s:
            return prohib_slash('bike')
        if 'except-railroad-crossing' in s:
            return comp('rail')
        if 'building-direction' in s:
            return info_combo(['skyline', 'arrow:right'])
        if 'trucks-on-right' in s:
            return blue_combo(['truck', 'arrow:down-right'])
        if 'passing-lane-ahead' in s:
            return blue_combo(['car', 'arrow:up'])
        if 'pass-with-care' in s:
            return frame_end(G(pic('car-side', BLK, WHT), -19, 6, 0.60)
                             + G(pic('car-side', BLK, WHT), 19, 6, 0.60))
        if 'two-way' in s:
            return warn('two-way')
        if 'two-stage-right-turn' in s:
            return blue_combo(['moto', 'turn:right'])
        if 'pedestrians-keep-left' in s:
            return blue_combo(['ped', 'arrow:left'])
        if 'pedestrians-priority-zone' in s:
            return blue('ped')
        if 'sidewalk-closed' in s:
            return prohib_slash('ped')
        if 'dangerous-goods' in s or 'explosives' in s or 'hazardous' in s:
            kind = 'explosive' if 'explosives' in s else 'flame'
            return blue_combo(['truck', 'danger:' + kind])
        if 'only' in s or 'permitted' in s or 'lane' in s or 'route' in s \
                or 'restriction' in s:
            v = vehicles_in(s)
            if 'bicycle-lane-left' in s:
                return frame_info(combo(['bike', 'arrow:up'], WHT, BLUE))
            if v:
                if set(v) <= {'ped'}:
                    return blue('ped')
                if set(v) <= {'bike'}:
                    return blue('bike')
                if len(v) > 1:
                    return frame_info(combo(v[:3], WHT, BLUE))
                return frame_info(pic(v[0], WHT, BLUE))
            return frame_info(pic('car', WHT, BLUE))
        v = vehicles_in(s)
        if v:
            return blue_combo(v[:2]) if len(v) > 1 else blue(v[0])
        FALLBACKS.append(code)
        return blue('excl')

    FALLBACKS.append(code)
    return frame_comp(pic('excl', BLK, WHT))

# ---------------------------------------------------------------- main
def main():
    files = sorted(f for f in os.listdir(SIGN_DIR) if f.endswith('.svg'))
    cache = {}
    for fn in files:
        code = re.sub(r'--g\d+\.svg$', '', fn)
        if code not in cache:
            cache[code] = svg_wrap(choose(code))
        with open(os.path.join(SIGN_DIR, fn), 'w', encoding='utf-8') as fh:
            fh.write(cache[code])
    print(f'overwritten {len(files)} files, {len(cache)} codes')
    print(f'generic fallbacks: {len(FALLBACKS)}')
    for c in FALLBACKS:
        print('  fallback:', c)

def contact_sheet(codes, out, cols=6, cell=170):
    import io
    import cairosvg
    from PIL import Image, ImageDraw, ImageFont
    rows = (len(codes) + cols - 1) // cols
    img = Image.new('RGB', (cols * cell, rows * (cell + 34)), (245, 245, 245))
    dr = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 15)
    except Exception:
        font = ImageFont.load_default()
    for i, code in enumerate(codes):
        x, y = (i % cols) * cell, (i // cols) * (cell + 34)
        png = cairosvg.svg2png(bytestring=svg_wrap(choose(code)).encode(),
                               output_width=cell - 30, output_height=cell - 30)
        sign = Image.open(io.BytesIO(png)).convert('RGBA')
        img.paste(sign, (x + 15, y + 6), sign)
        label = code
        while dr.textlength(label, font=font) > cell - 8 and len(label) > 4:
            label = label[:-2]
        dr.text((x + 4, y + cell + 2), label, fill=(20, 20, 20), font=font)
    img.save(out)
    print('wrote', out, img.size)

if __name__ == '__main__':
    if '--contact' in sys.argv:
        s = open(DICT, encoding='utf-8').read()
        rows = re.findall(r'\{"code": "([^"]+)", "name": "([^"]+)", "group": "([^"]+)", "common": (true|false)\}', s)
        common = [r[0] for r in rows if r[3] == 'true']
        common += ['information--built-up-area', 'information--end-of-built-up-area',
                   'information--living-street', 'information--end-of-living-street']
        contact_sheet(common, os.path.join(ROOT, 'signs-vn-contact-common.png'), cols=6)
        all_codes = [r[0] for r in rows]
        random.seed(42)
        sample = []
        for cat in ('warning', 'regulatory', 'information', 'complementary'):
            pool = [c for c in all_codes if c.startswith(cat + '--')]
            sample += random.sample(pool, 15)
        contact_sheet(sample, os.path.join(ROOT, 'signs-vn-contact-sample.png'), cols=6)
        prohib_codes = [
            'regulatory--road-closed', 'regulatory--no-entry',
            'regulatory--no-motor-vehicles', 'regulatory--no-motorcycles',
            'regulatory--no-heavy-goods-vehicles', 'regulatory--no-buses',
            'regulatory--no-tour-buses', 'regulatory--no-tractors',
            'regulatory--no-bicycles', 'regulatory--no-mopeds-or-bicycles',
            'regulatory--no-pedestrians', 'regulatory--no-hand-carts',
            'regulatory--no-carts', 'regulatory--weight-limit',
            'regulatory--axle-limit', 'regulatory--height-limit',
            'regulatory--width-limit', 'regulatory--length-limit',
            'regulatory--minimum-safe-distance', 'regulatory--no-left-turn',
            'regulatory--no-right-turn', 'regulatory--no-u-turn',
            'regulatory--no-overtaking',
            'regulatory--no-overtaking-by-heavy-goods-vehicles',
            'regulatory--maximum-speed-limit-50', 'regulatory--night-speed-limit-50',
            'regulatory--no-horn', 'regulatory--no-parking-or-no-stopping',
            'regulatory--no-parking', 'regulatory--give-way-to-oncoming-traffic',
            'regulatory--end-of-no-overtaking',
            'regulatory--end-of-maximum-speed-limit-50',
            'regulatory--end-of-prohibition', 'regulatory--no-straight-through',
            'regulatory--no-turns', 'regulatory--no-go-straight-or-turn-left',
            'regulatory--no-go-straight-or-turn-right',
            'regulatory--no-low-speed-vehicles', 'regulatory--stop',
            'regulatory--yield', 'regulatory--priority-road',
            'regulatory--end-of-priority-road',
            'regulatory--priority-over-oncoming-vehicles',
            'regulatory--one-way-straight', 'information--parking',
            'information--hospital', 'information--gas-station',
            'information--minimum-speed-60', 'information--end-of-minimum-speed-60',
            'regulatory--roundabout', 'regulatory--keep-right',
            'regulatory--horn', 'regulatory--bicycles-only',
            'regulatory--pedestrians-only', 'regulatory--trucks-only',
            'regulatory--end-of-trucks-only', 'information--built-up-area',
            'information--end-of-built-up-area']
        contact_sheet(prohib_codes, os.path.join(ROOT, 'signs-vn-contact-prohib.png'), cols=6)
        print('fallbacks during contact:', len(FALLBACKS), FALLBACKS[:10])
    else:
        main()
