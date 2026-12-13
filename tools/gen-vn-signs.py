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
    if len(str(t)) > 3:
        size = min(size, 92 / (0.60 * len(str(t))))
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
    # filled walking silhouette (head/torso/limbs with real thickness)
    s = (circ(54, 15, 10, c)
         + poly('46,24 60,27 54,52 40,50', c)
         + path('M52 32 L36 46 L30 60', c, 10)
         + path('M54 34 L68 44 L74 58', c, 10)
         + path('M47 50 L36 70 L28 86', c, 12)
         + path('M47 50 L62 64 L60 86', c, 12))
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
# Per-code pictogram fit inside the warning triangle: (scale, ty offset).
# Computed 2026-12-12 by rendering each pictogram and searching the largest
# scale (cap 0.55) and vertical offset keeping every ink pixel >= 2.5 units
# (100-box) clear of the triangle's inner edge (apex 50,5 / base y=86,
# stroke 9), preferring optical centre cy~59.5. Pictograms fill their square
# box, so one shared transform either overflowed the base/sides (old
# scale 0.55, ty 16: 233/245 codes touched or crossed an edge) or shrank
# everything. Recompute this table if pictogram shapes change.
WARN_FIT = {
    'warning--accident-area': (0.55, 9.5), 'warning--added-lane-from-entering-roadway': (0.49, 6.5), 'warning--added-lane-left': (0.49, 6.5),
    'warning--added-lane-right': (0.49, 6.5), 'warning--animal-drawn-vehicles': (0.4, 14.5), 'warning--arch-bridge': (0.55, 9.5),
    'warning--atv-and-snowmobiles': (0.49, 9.5), 'warning--atv-crossing': (0.54, 9.5), 'warning--axle-restriction': (0.5, 11.0),
    'warning--bear-crossing': (0.43, 12.5), 'warning--bicycles-and-others': (0.55, 8.0), 'warning--bicycles-caution-on-rail-tracks': (0.55, 8.0),
    'warning--bicycles-crossing': (0.55, 8.0), 'warning--bollard': (0.46, 10.0), 'warning--bridge': (0.46, 4.0),
    'warning--bus-stop-ahead': (0.54, 10.0), 'warning--camel-crossing': (0.43, 12.5), 'warning--camera': (0.55, 9.5),
    'warning--carts': (0.55, 9.5), 'warning--checkpoint': (0.46, 10.0), 'warning--children': (0.55, 5.5),
    'warning--cliff': (0.43, 11.0), 'warning--closed-lane-in-triple-lanes': (0.51, 8.0), 'warning--construction-ahead': (0.55, 8.0),
    'warning--crossroads': (0.45, 8.0), 'warning--crossroads-with-priority-to-the-right': (0.45, 8.0), 'warning--curve-left': (0.48, 9.0),
    'warning--curve-left-with-junction': (0.53, 14.5), 'warning--curve-out-intersection-left': (0.49, 6.0), 'warning--curve-out-intersection-right': (0.49, 6.0),
    'warning--curve-right': (0.48, 9.0), 'warning--curve-right-with-junction': (0.55, 14.0), 'warning--dangerous-crosswinds-left': (0.47, 8.5),
    'warning--dangerous-crosswinds-right': (0.47, 8.5), 'warning--dead-end': (0.45, 8.0), 'warning--dead-end-go-left': (0.5, 8.5),
    'warning--dead-end-go-right': (0.49, 9.0), 'warning--descent-or-climbing-lanes-in-triple-lanes': (0.55, 8.0), 'warning--detour-ahead': (0.55, 9.5),
    'warning--detour-or-construction-ahead': (0.55, 8.0), 'warning--dip': (0.5, 11.5), 'warning--disabled-persons-crossing': (0.55, 7.0),
    'warning--divided-highway': (0.51, 8.0), 'warning--divided-highway-ends': (0.49, 10.0), 'warning--divided-highway-on-left': (0.51, 8.0),
    'warning--divided-highway-on-right': (0.51, 8.0), 'warning--divided-highway-to-left': (0.51, 8.0), 'warning--divided-highway-to-right': (0.51, 8.0),
    'warning--domestic-animals': (0.36, 14.5), 'warning--double-curve-first-left': (0.46, 9.5), 'warning--double-curve-first-right': (0.46, 9.5),
    'warning--double-descent': (0.55, 11.5), 'warning--double-reverse-curve-left': (0.46, 9.5), 'warning--double-reverse-curve-right': (0.46, 9.5),
    'warning--double-side-roads-left': (0.49, 6.0), 'warning--double-side-roads-right': (0.49, 6.0), 'warning--double-turn-first-left': (0.46, 9.5),
    'warning--double-turn-first-right': (0.46, 9.5), 'warning--dual-lanes-all-directions-on-left': (0.42, 13.0), 'warning--dual-lanes-all-directions-on-right': (0.42, 13.0),
    'warning--dual-lanes-go-straight-or-turn-left': (0.45, 12.0), 'warning--dual-lanes-go-straight-or-turn-right': (0.45, 12.0), 'warning--dual-lanes-left-turn': (0.55, 8.0),
    'warning--dual-lanes-left-turn-or-go-straight': (0.45, 12.0), 'warning--dual-lanes-right-turn': (0.54, 8.5), 'warning--dual-lanes-right-turn-or-go-straight': (0.45, 12.0),
    'warning--dual-lanes-turn-left': (0.55, 8.0), 'warning--dual-lanes-turn-left-or-right': (0.45, 12.0), 'warning--dual-lanes-turn-right': (0.54, 8.5),
    'warning--dual-path-cyclists-and-pedestrians': (0.55, 9.5), 'warning--electricity': (0.39, 12.5), 'warning--elephant-crossing': (0.5, 9.5),
    'warning--emergency-vehicles': (0.55, 9.5), 'warning--emu-crossing': (0.43, 12.5), 'warning--entering-roadway-merge': (0.49, 6.5),
    'warning--equestrians-crossing': (0.4, 14.5), 'warning--expressway': (0.51, 8.0), 'warning--falling-rocks-or-debris-left': (0.46, 12.5),
    'warning--falling-rocks-or-debris-right': (0.46, 12.5), 'warning--ferry': (0.55, 9.5), 'warning--flaggers-in-road': (0.51, 8.5),
    'warning--foggy-road': (0.55, 9.5), 'warning--ford': (0.43, 10.5), 'warning--forest': (0.55, 9.0),
    'warning--fresh-oil': (0.5, 11.5), 'warning--frog-crossing': (0.43, 12.5), 'warning--gate': (0.46, 10.0),
    'warning--gate-left': (0.46, 10.0), 'warning--gate-right': (0.46, 10.0), 'warning--go-left': (0.55, 9.5),
    'warning--go-right': (0.55, 9.5), 'warning--golf-carts-crossing': (0.55, 9.5), 'warning--gravel-road-surface': (0.52, 9.5),
    'warning--hairpin-curve-left': (0.55, 6.0), 'warning--hairpin-curve-right': (0.55, 6.0), 'warning--height-restriction': (0.48, 11.5),
    'warning--horizontal-alignment-left': (0.48, 8.5), 'warning--horizontal-alignment-right': (0.48, 8.0), 'warning--horse-crossing': (0.4, 14.5),
    'warning--icy-road': (0.49, 9.5), 'warning--junction-with-a-side-road-acute-left': (0.41, 10.0), 'warning--junction-with-a-side-road-acute-right': (0.41, 10.0),
    'warning--junction-with-a-side-road-perpendicular-left': (0.49, 6.0), 'warning--junction-with-a-side-road-perpendicular-right': (0.49, 6.0), 'warning--junction-with-merge-from-left': (0.49, 6.5),
    'warning--junction-with-merge-from-right': (0.49, 6.5), 'warning--junction-with-side-roads': (0.43, 9.0), 'warning--kangaloo-crossing': (0.43, 12.5),
    'warning--keep-distance': (0.55, 11.0), 'warning--keep-left': (0.55, 9.5), 'warning--keep-right': (0.55, 9.5),
    'warning--kiwi-crossing': (0.43, 12.5), 'warning--koala-crossing': (0.43, 12.5), 'warning--lane-closed-in-dual-lanes-left': (0.51, 8.0),
    'warning--lane-closed-in-dual-lanes-right': (0.51, 8.0), 'warning--length-restriction': (0.43, 10.0), 'warning--light-rail-transit-vehicles': (0.55, 8.0),
    'warning--limited-lighting-under-trees': (0.55, 9.0), 'warning--logging-vehicles': (0.47, 13.5), 'warning--loop-270-degree': (0.55, 6.0),
    'warning--loop-pretzel': (0.55, 6.0), 'warning--loose-road-surface': (0.5, 11.5), 'warning--low-flying-aircraft': (0.55, 5.0),
    'warning--low-ground-clearance': (0.5, 11.5), 'warning--monkey-crossing': (0.43, 12.5), 'warning--motorcycles-crossing': (0.55, 8.0),
    'warning--narrow-bridge': (0.43, 11.0), 'warning--no-passing-zone': (0.55, 11.0), 'warning--occupied-lanes': (0.55, 11.0),
    'warning--offset-roads': (0.45, 8.0), 'warning--opening-or-swing-bridge': (0.44, 4.0), 'warning--other-danger': (0.55, 9.5),
    'warning--panda-crossing': (0.43, 12.5), 'warning--pass-left-or-right': (0.55, 9.5), 'warning--pavement-ahead': (0.5, 11.5),
    'warning--pavement-ends': (0.5, 11.5), 'warning--pedestrians-crossing': (0.55, 7.5), 'warning--playground': (0.55, 8.5),
    'warning--polar-bear-crossing': (0.43, 12.5), 'warning--quay-or-river-bank': (0.44, 11.5), 'warning--rabbit-crossing': (0.43, 12.5),
    'warning--raccoon-crossing': (0.43, 12.5), 'warning--railroad-crossing': (0.48, 9.0), 'warning--railroad-crossing-with-barriers': (0.46, 10.0),
    'warning--railroad-crossing-without-barriers': (0.55, 6.5), 'warning--railroad-intersection': (0.48, 9.0), 'warning--ramp-closed': (0.46, 10.0),
    'warning--reduced-maximum-speed-limit': (0.44, 9.5), 'warning--reserved-lane': (0.55, 9.5), 'warning--restricted-zone': (0.55, 9.5),
    'warning--reversible-lanes': (0.55, 9.5), 'warning--rickshaws-crossing': (0.55, 7.5), 'warning--road-blocks': (0.46, 10.0),
    'warning--road-bump': (0.55, 7.5), 'warning--road-bump-with-speed-limit': (0.55, 7.5), 'warning--road-closed': (0.46, 10.0),
    'warning--road-narrows': (0.43, 10.0), 'warning--road-narrows-left': (0.46, 10.0), 'warning--road-narrows-left-ahead': (0.46, 10.0),
    'warning--road-narrows-right': (0.46, 10.0), 'warning--road-narrows-right-ahead': (0.46, 10.0), 'warning--road-toll-ahead': (0.5, 12.0),
    'warning--road-widens': (0.55, 5.5), 'warning--road-widens-left': (0.48, 9.5), 'warning--road-widens-right': (0.48, 9.5),
    'warning--roadworks': (0.55, 8.0), 'warning--roadworks-go-left-or-straight': (0.55, 8.0), 'warning--roadworks-go-right-or-straight': (0.55, 8.0),
    'warning--roundabout': (0.55, 9.5), 'warning--ruts': (0.5, 11.5), 'warning--sand': (0.5, 11.5),
    'warning--sand-drift': (0.5, 11.5), 'warning--school-zone': (0.55, 5.5), 'warning--severe-weather': (0.55, 9.5),
    'warning--shared-lane-motorcycles-bicycles': (0.55, 10.0), 'warning--sharp-turn': (0.49, 9.0), 'warning--single-reverse-curve': (0.46, 9.5),
    'warning--skewed-t-roads-left': (0.41, 10.0), 'warning--skewed-t-roads-right': (0.41, 10.0), 'warning--skiers': (0.55, 6.0),
    'warning--slippery-bicycles': (0.55, 5.0), 'warning--slippery-motorcycles': (0.54, 5.5), 'warning--slippery-road-surface': (0.53, 6.0),
    'warning--slow': (0.53, 15.5), 'warning--snow-tractors': (0.49, 9.5), 'warning--snowmobiles': (0.49, 9.5),
    'warning--snowmobiles-and-others': (0.49, 9.5), 'warning--soft-road-surface': (0.5, 11.5), 'warning--soft-shoulder': (0.52, 7.0),
    'warning--speed-camera': (0.55, 9.5), 'warning--steep-ascent': (0.55, 11.5), 'warning--steep-ascent-and-descent': (0.55, 11.5),
    'warning--steep-descent': (0.55, 11.5), 'warning--stop-ahead': (0.54, 10.0), 'warning--t-roads': (0.45, 8.0),
    'warning--tanks-crossing': (0.49, 14.0), 'warning--texts': (0.55, 9.5), 'warning--towing': (0.55, 9.5),
    'warning--tractors': (0.55, 9.5), 'warning--traffic-merges-at-signalized-intersections': (0.55, 6.5), 'warning--traffic-merges-left': (0.49, 6.5),
    'warning--traffic-merges-left-and-right': (0.49, 6.5), 'warning--traffic-merges-left-buses': (0.49, 6.5), 'warning--traffic-merges-right': (0.49, 6.5),
    'warning--traffic-merges-right-buses': (0.49, 6.5), 'warning--traffic-queues-likely': (0.55, 11.0), 'warning--traffic-signals': (0.55, 6.5),
    'warning--traffic-slow': (0.55, 11.0), 'warning--trail-crossing': (0.55, 6.0), 'warning--trams-crossing': (0.55, 8.0),
    'warning--triple-curve-left': (0.46, 9.5), 'warning--triple-curve-right': (0.46, 9.5), 'warning--triple-lanes-left-turn': (0.55, 8.0),
    'warning--triple-lanes-left-turn-or-go-straight': (0.45, 12.0), 'warning--triple-lanes-right-turn': (0.54, 8.5), 'warning--triple-lanes-right-turn-or-go-straight': (0.45, 12.0),
    'warning--triple-lanes-with-directions': (0.55, 8.0), 'warning--triple-reverse-curve-left': (0.46, 9.5), 'warning--triple-reverse-curve-right': (0.46, 9.5),
    'warning--trucks-crossing': (0.47, 13.5), 'warning--trucks-rollover': (0.47, 13.5), 'warning--tunnel': (0.55, 8.0),
    'warning--turn-left': (0.5, 8.5), 'warning--turn-left-or-right': (0.45, 12.0), 'warning--turn-right': (0.49, 9.0),
    'warning--two-way-traffic': (0.55, 9.5), 'warning--u-turn': (0.55, 6.0), 'warning--uneven-road': (0.5, 11.5),
    'warning--uneven-roads-ahead': (0.5, 11.5), 'warning--vehicles-and-others': (0.55, 9.5), 'warning--vehicles-crossing': (0.55, 9.5),
    'warning--village': (0.54, 11.0), 'warning--weight-limit': (0.55, 8.0), 'warning--weight-limit-per-tandem-axle': (0.5, 11.0),
    'warning--width-restriction': (0.48, 13.5), 'warning--wild-animals': (0.37, 14.0), 'warning--wind': (0.47, 8.5),
    'warning--winding-road': (0.46, 9.5), 'warning--winding-road-first-left': (0.46, 9.5), 'warning--winding-road-first-right': (0.46, 9.5),
    'warning--winding-road-to-left': (0.46, 9.5), 'warning--winding-road-to-right': (0.46, 9.5), 'warning--wombat-crossing': (0.43, 12.5),
    'warning--y-roads': (0.41, 9.5), 'warning--yield-ahead': (0.41, 11.5),
}

def frame_warn(inner, code=None):
    # QCVN 41:2024 W: equilateral triangle, red border, yellow ground.
    # Pictogram fitted per code (WARN_FIT) so it sits optically centred with
    # clear margin from all three edges; unknown codes get a safe default.
    s, ty = WARN_FIT.get(code, (0.44, 8))
    return (f'<polygon points="50,5 95,86 5,86" fill="{YEL}" stroke="{RED}" '
            f'stroke-width="9" stroke-linejoin="round"/>'
            + G(inner, 0, ty, s))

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
        return frame_warn(pic(name, BLK, YEL), code)
    def warn_combo(names, layout='side'):
        return frame_warn(combo(names, BLK, YEL, layout), code)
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
            return frame_warn(G(pic('barrier', BLK, YEL), 0, 6, 0.9), code)
        if 'dual-lanes' in s or 'triple-lanes' in s:
            dirs = arrow_dirs(s) or ['up']
            if 'all-directions' in s:
                dirs = ['left', 'up', 'right']
            return frame_warn(p_lane_arrows(BLK, YEL, dirs), code)
        if 'stop-ahead' in s:
            return frame_warn(G(frame_stop(), 0, 0, 0.8), code)
        if 'yield-ahead' in s:
            return frame_warn(G(frame_yield(), 0, 0, 0.82), code)
        if s == 'slow':
            return frame_warn(txt('ĐI CHẬM', 50, 50, 21, BLK), code)
        if 'reduced-maximum-speed-limit' in s:
            return frame_warn(G(frame_speed('40', 'max'), 0, 0, 0.85), code)
        if 'dual-path' in s:
            return warn_combo(['bike', 'ped'])
        if 'curve' in s and 'junction' in s:
            return warn_combo(['curve:' + ('left' if 'left' in s else 'right'),
                               'junction:side-' + ('left' if 'left' in s else 'right')])
        if 'shared-lane' in s:
            return warn_combo(['moto', 'bike'])
        if 'turn-left-or-right' in s:
            return frame_warn(p_lane_arrows(BLK, YEL, ['left', 'right']), code)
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

# ---------------------------------------------------------------- VN catalog
# QCVN 41:2024 Vietnamese sign set (user order 2026-12-12: "cai nao ko co o
# vn cut het"). The picker/dictionary contains ONLY these signs. Icon spec:
# a Mapillary code (true equivalent exists, file already in mapillary_signs/)
# or 'draw:<key>' -> VN_DRAW[key]() drawn here, written as vn--<code>--g1.svg
# (e.g. vn--p103b--g1.svg) so signIconUrl() works unchanged. Non-VN icon
# files stay on disk for the Mapillary map layer.
GREEN = '#009444'
def frame_rect(bg, inner, x=4, y=12, w=92, h=76, border=None):
    s = rect(x, y, w, h, bg, rx=7, stroke=border, sw=4 if border else 0)
    return s + G(inner, 0, 0, 0.84)
def frame_green(inner):
    return frame_rect(GREEN, inner, border=WHT)
def frame_blue_rect(inner):
    return frame_rect(BLUE, inner)
def frame_comp2(inner):
    return rect(5, 16, 90, 68, WHT, rx=6, stroke=BLK, sw=5) + G(inner, 0, 0, 0.82)
def prohib_slash_pic(name):
    return frame_prohibit(pic(name, BLK, WHT) + line(14, 14, 86, 86, RED, 11))
def warn_pic(name, code):
    return frame_warn(pic(name, BLK, YEL), code)
def blue_pic(name):
    return frame_blue_circle(pic(name, WHT, BLUE))
def mirror(s):
    return f'<g transform="translate(100 0) scale(-1 1)">{s}</g>'

def p_wrench(c, b):
    return (circ(64, 30, 19, c) + circ(64, 30, 10, b)
            + poly('52,42 66,56 38,86 24,72', c)
            + poly('64,12 82,22 68,34 56,24', b))
def p_fuel_pump(c, b):
    return (rect(24, 16, 34, 62, c, rx=4) + rect(31, 24, 20, 18, b, rx=2)
            + path('M58 30 L72 40 V66 a7 7 0 0 0 14 0 V44 L78 34', c, 7)
            + rect(18, 78, 46, 7, c))
def p_phone_handset(c, b):
    return path('M30 14 h16 l6 22 -10 8 a34 34 0 0 0 14 14 l8-10 22 6 v16 a8 8 0 0 1-9 8 A72 72 0 0 1 22 23 a8 8 0 0 1 8-9 Z', c, 0, fill=c)
def p_tent_pic(c, b):
    return (poly('50,18 92,82 8,82', c) + poly('50,44 68,82 32,82', b))
def p_bed_pic(c, b):
    return (path('M12 66 V30 M12 54 H88 V66 M12 66 H88', c, 8)
            + circ(28, 44, 8, c) + path('M40 54 Q58 40 88 54', c, 8))
def p_food_pic(c, b):
    return (path('M28 14 V40 M18 14 V30 a10 10 0 0 0 20 0 V14 M28 40 V86', c, 7)
            + path('M72 14 Q60 34 72 48 V86', c, 7))
def p_market(c, b):
    return (path('M16 38 L24 18 H76 L84 38 a9 9 0 0 1-17 0 a9 9 0 0 1-17 0 a9 9 0 0 1-17 0 a9 9 0 0 1-17 0 Z', c, 0, fill=c)
            + rect(24, 50, 52, 32, c) + rect(42, 60, 16, 22, b))
def p_hotel(c, b):
    return (rect(26, 12, 48, 76, c, rx=3)
            + ''.join(rect(34 + (i % 2) * 20, 22 + (i // 2) * 18, 11, 11, b) for i in range(6))
            + rect(44, 68, 13, 20, b))
def p_police(c, b):
    return (path('M50 10 L80 20 V46 Q80 72 50 90 Q20 72 20 46 V20 Z', c, 0, fill=c)
            + poly('50,26 56,42 73,42 59,52 64,68 50,58 36,68 41,52 27,42 44,42', b))
def p_historic(c, b):
    return (path('M14 82 H86 M22 82 V44 M38 82 V44 M62 82 V44 M78 82 V44', c, 8)
            + poly('50,12 92,38 8,38', c))
def p_car_wash(c, b):
    return (G(p_car_side(c, b), 0, 14, 0.82)
            + path('M24 12 q4 8 0 12 M50 8 q4 8 0 12 M76 12 q4 8 0 12', c, 6))
def p_weigh(c, b):
    return (rect(14, 66, 72, 10, c) + G(p_truck_side(c, b), 0, -12, 0.8)
            + txt('t', 50, 24, 30, c))
def p_escape_lane(c, b):
    return (path('M20 88 L44 30 H60 L84 88', c, 8)
            + ''.join(line(34 + i * 8, 76 - i * 12, 66 - i * 8, 76 - i * 12, c, 6) for i in range(4))
            + poly('44,30 60,30 52,14', c))
def p_toll_pic(c, b):
    return (rect(16, 30, 68, 44, c, rx=4) + rect(26, 40, 20, 24, b)
            + rect(54, 40, 20, 24, b) + path('M10 30 L50 12 L90 30', c, 8))
def p_radio(c, b):
    return (circ(50, 62, 7, c) + path('M50 62 L50 20 M34 34 a22 22 0 0 1 32 0 M24 22 a36 36 0 0 1 52 0', c, 7)
            + path('M36 88 L50 62 L64 88', c, 7))
def p_km_post(c, b):
    return rect(28, 8, 44, 84, WHT, rx=5, stroke=BLK, sw=4) + txt('Km', 50, 34, 24, BLK) + txt('12', 50, 66, 34, BLK)
def p_chevron_pic(c, b, direction='right'):
    s = poly('28,14 62,50 28,86 44,86 78,50 44,14', c)
    return mirror(s) if direction == 'left' else s
def p_obstacle(c, b, side='both'):
    s = rect(43, 40, 14, 34, c) + path('M43 48 L57 64 M57 48 L43 64', b, 5)
    if side in ('both', 'left'):
        s += path('M32 88 V42 Q32 26 18 24', c, 11) + poly('4,10 34,24 6,40', c)
    if side in ('both', 'right'):
        s += path('M68 88 V42 Q68 26 82 24', c, 11) + poly('96,10 66,24 94,40', c)
    return s
def p_junction_shape(c, b, kind):
    # thick = priority road, thin = side road (W.205/W.207 shapes)
    T, t = 17, 10
    if kind == 'cross':
        return line(50, 12, 50, 88, c, T) + line(12, 50, 88, 50, c, T)
    if kind == 'cross-thin':
        return line(50, 12, 50, 88, c, T) + line(12, 50, 88, 50, c, t)
    if kind == 't-down':
        return line(12, 34, 88, 34, c, T) + line(50, 34, 50, 88, c, T)
    if kind == 't-up':
        return line(12, 66, 88, 66, c, T) + line(50, 12, 50, 66, c, T)
    if kind == 'y':
        return path('M50 88 V52 M50 52 L24 16 M50 52 L76 16', c, T)
    if kind == 'side-left':
        return line(50, 12, 50, 88, c, T) + line(12, 44, 50, 44, c, t)
    if kind == 'side-right':
        return line(50, 12, 50, 88, c, T) + line(50, 44, 88, 44, c, t)
    if kind == 'side-both-offset':
        return line(50, 12, 50, 88, c, T) + line(12, 38, 50, 38, c, t) + line(50, 62, 88, 62, c, t)
    if kind == 'curve-priority':
        return path('M50 88 V46 Q50 30 66 30 H88', c, T) + line(12, 46, 50, 46, c, t)
    return line(50, 12, 50, 88, c, T)
def p_rail_diag(c, b, tracks=1):
    s = ''
    for i in range(tracks):
        cx = 50 + i * 30 - (tracks - 1) * 15
        s += line(cx - 9, 12, cx - 9, 88, c, 7) + line(cx + 9, 12, cx + 9, 88, c, 7)
        for k in range(5):
            y = 22 + k * 15
            s += line(cx - 15, y, cx + 15, y, c, 5)
    return s
def p_lane_vehicle(c, b, name, end=False):
    s = G(pic(name, c, b), 0, 6, 0.8) + line(16, 88, 84, 88, c, 6)
    if end:
        s += line(16, 84, 84, 16, RED, 9)
    return s
def p_zone_sign(inner, end=False):
    s = rect(8, 8, 84, 84, WHT, rx=8, stroke=BLK, sw=4) + G(inner, 0, 0, 0.8)
    if end:
        s += line(14, 86, 86, 14, RED, 9)
    return s

VN_DRAW = {
    # --- P: prohibition variants without Mapillary equivalent
    'p103a': lambda: prohib_slash_pic('car-side'),
    'p105': lambda: frame_prohibit(combo(['car-side', 'moto'], BLK, WHT, 'stack') + line(14, 14, 86, 86, RED, 11)),
    'p103b': lambda: prohib_slash_pic('car-side') ,
    'p103c': lambda: prohib_slash_pic('car-side'),
    'p106b': lambda: frame_prohibit(G(pic('truck', BLK, WHT), 0, -8, 0.72) + txt('10t', 50, 78, 24, BLK) + line(14, 14, 86, 86, RED, 11)),
    'p107b': lambda: frame_prohibit(G(pic('car-side', BLK, WHT), 0, 4, 0.8) + rect(34, 20, 32, 14, BLK, rx=3) + txt('TAXI', 50, 27, 11, WHT) + line(14, 14, 86, 86, RED, 11)),
    'p108a': lambda: prohib_slash_pic('trailer'),
    'p110b': lambda: prohib_slash_pic('bike'),
    'p111a': lambda: prohib_slash_pic('moto:norider'),
    'p119': lambda: frame_prohibit(G(pic('car-side', BLK, WHT), 0, -10, 0.66) + path('M18 76 H82 M18 68 V84 M82 68 V84', BLK, 6) + txt('m', 50, 90, 20, BLK)),
    'p120': lambda: frame_prohibit(G(pic('trailer', BLK, WHT), 0, -10, 0.66) + path('M18 76 H82 M18 68 V84 M82 68 V84', BLK, 6) + txt('m', 50, 90, 20, BLK)),
    'p124b': lambda: frame_prohibit(G(pic('car-side', BLK, WHT), 0, 12, 0.6) + G(p_uturn(BLK, WHT), 0, -22, 0.55) + line(14, 14, 86, 86, RED, 11)),
    'p124c': lambda: frame_prohibit(combo(['turn:left', 'uturn'], BLK, WHT) + line(14, 14, 86, 86, RED, 11)),
    'p124d': lambda: frame_prohibit(combo(['turn:right', 'uturn'], BLK, WHT) + line(14, 14, 86, 86, RED, 11)),
    'p127b': lambda: frame_rect(WHT, G(p_lane_arrows(BLK, WHT, ['up', 'up']), 0, 12, 0.78) + txt('50', 35, 22, 24, BLK) + txt('40', 65, 22, 24, BLK), border=BLK),
    'p127c': lambda: frame_rect(WHT, G(pic('car-side', BLK, WHT), -22, 8, 0.5) + G(pic('moto', BLK, WHT), 24, 8, 0.5) + txt('50   40', 50, 20, 20, BLK), border=BLK),
    'p127d': lambda: frame_end(txt('50', 50, 50, 46, BLK), 3),
    'p129': lambda: frame_prohibit(txt('KIỂM', 50, 38, 24, BLK) + txt('TRA', 50, 64, 24, BLK)),
    'p131b': lambda: frame_no_park(rect(43, 24, 14, 52, WHT)),
    'p131c': lambda: frame_no_park(txt('II', 50, 50, 36, WHT)),
    'p140': lambda: prohib_slash_pic('tractor'),
    # --- W: warning variants
    'w212': lambda: frame_warn(path('M26 14 L40 52 L26 88 M74 14 L60 52 L74 88', BLK, 9) + p_waves(BLK, YEL, 64), 'warning--narrow-bridge'),
    'w201c': lambda: warn_pic('curve:right', 'warning--curve-right'),
    'w201d': lambda: warn_pic('curve:left', 'warning--curve-left'),
    'w202a': lambda: warn_pic('double-curve:right', 'warning--double-curve-first-right'),
    'w202b': lambda: warn_pic('double-curve:left', 'warning--double-curve-first-left'),
    'w205a': lambda: frame_warn(p_junction_shape(BLK, YEL, 'cross'), 'warning--crossroads'),
    'w205b': lambda: frame_warn(p_junction_shape(BLK, YEL, 't-down'), 'warning--t-roads'),
    'w205c': lambda: frame_warn(p_junction_shape(BLK, YEL, 'y'), 'warning--y-roads'),
    'w205d': lambda: frame_warn(p_junction_shape(BLK, YEL, 'side-both-offset'), 'warning--offset-roads'),
    'w207a': lambda: frame_warn(p_junction_shape(BLK, YEL, 'cross-thin'), 'warning--crossroads'),
    'w207b': lambda: frame_warn(p_junction_shape(BLK, YEL, 'side-left'), 'warning--junction-with-a-side-road-perpendicular-left'),
    'w207c': lambda: frame_warn(p_junction_shape(BLK, YEL, 'side-right'), 'warning--junction-with-a-side-road-perpendicular-right'),
    'w207d': lambda: frame_warn(p_junction_shape(BLK, YEL, 'curve-priority'), 'warning--curve-out-intersection-right'),
    'w211b': lambda: warn_pic('tram', 'warning--trams-crossing'),
    'w213': lambda: warn_pic('bridge', 'warning--bridge'),
    'w215a': lambda: warn_pic('quay', 'warning--quay-or-river-bank'),
    'w215b': lambda: warn_pic('cliff', 'warning--cliff'),
    'w215c': lambda: frame_warn(mirror(pic('cliff', BLK, YEL)), 'warning--cliff'),
    'w216a': lambda: warn_pic('ford', 'warning--ford'),
    'w216b': lambda: frame_warn(pic('ford', BLK, YEL) + G(p_waves(BLK, YEL, 30), 0, 0, 0.9), 'warning--ford'),
    'w221a': lambda: warn_pic('uneven', 'warning--uneven-road'),
    'w221b': lambda: warn_pic('bump', 'warning--road-bump'),
    'w222a': lambda: warn_pic('slippery:car', 'warning--slippery-road-surface'),
    'w222b': lambda: warn_pic('soft-shoulder', 'warning--soft-shoulder'),
    'w223a': lambda: warn_pic('rocks:right', 'warning--falling-rocks-or-debris-right'),
    'w223b': lambda: warn_pic('rocks:left', 'warning--falling-rocks-or-debris-left'),
    'w228a': lambda: warn_pic('rocks:right', 'warning--falling-rocks-or-debris-right'),
    'w228b': lambda: warn_pic('rocks:left', 'warning--falling-rocks-or-debris-left'),
    'w228c': lambda: warn_pic('gravel', 'warning--gravel-road-surface'),
    'w228d': lambda: warn_pic('soft-shoulder', 'warning--soft-shoulder'),
    'w229': lambda: warn_pic('plane', 'warning--low-flying-aircraft'),
    'w234': lambda: warn_pic('two-way', 'warning--two-way-traffic'),
    'w235': lambda: warn_pic('divided:starts', 'warning--divided-highway'),
    'w236': lambda: warn_pic('divided:ends', 'warning--divided-highway-ends'),
    'w237': lambda: warn_pic('hump-bridge', 'warning--arch-bridge'),
    'w238': lambda: frame_warn(G(frame_green(pic('car-side', WHT, GREEN)), 0, 0, 0.8), 'warning--expressway'),
    'w242a': lambda: frame_warn(p_rail_diag(BLK, YEL, 1), 'warning--railroad-crossing'),
    'w242b': lambda: frame_warn(p_rail_diag(BLK, YEL, 2), 'warning--railroad-crossing'),
    'w243a': lambda: frame_warn(p_rail_diag(BLK, YEL, 1), 'warning--railroad-crossing'),
    'w245a': lambda: frame_warn(txt('ĐI CHẬM', 50, 50, 21, BLK), 'warning--slow'),
    'w245b': lambda: frame_warn(txt('ĐI CHẬM', 50, 50, 21, BLK), 'warning--slow'),
    'w246a': lambda: frame_warn(p_obstacle(BLK, YEL, 'both'), 'warning--road-blocks'),
    'w246b': lambda: frame_warn(p_obstacle(BLK, YEL, 'left'), 'warning--road-blocks'),
    'w246c': lambda: frame_warn(p_obstacle(BLK, YEL, 'right'), 'warning--road-blocks'),
    'w247': lambda: frame_warn(G(pic('car-side', BLK, YEL), 0, 6, 0.85) + txt('P', 50, 24, 26, BLK), 'warning--vehicles-crossing'),
    # --- R: mandatory
    'r301d': lambda: blue_pic('turn:right'),
    'r301e': lambda: blue_pic('turn:left'),
    'r301h': lambda: blue_pic('arrow:left') ,
    'r302c': lambda: frame_blue_circle(combo(['arrow:down-left', 'arrow:down-right'], WHT, BLUE)),
    'r304': lambda: blue_pic('bike'),
    'r308a': lambda: frame_blue_rect(p_lane_arrows(WHT, BLUE, ['up', 'up'])),
    'r308b': lambda: frame_blue_rect(p_lane_arrows(WHT, BLUE, ['left', 'up'])),
    'r310a': lambda: frame_blue_circle(G(pic('truck', WHT, BLUE), 0, 10, 0.62) + G(p_arrow(WHT, BLUE, 'up'), 0, -26, 0.5)),
    'r310b': lambda: frame_blue_circle(G(pic('truck', WHT, BLUE), 0, 10, 0.62) + G(p_arrow(WHT, BLUE, 'left'), 0, -26, 0.5)),
    'r310c': lambda: frame_blue_circle(G(pic('truck', WHT, BLUE), 0, 10, 0.62) + G(p_arrow(WHT, BLUE, 'right'), 0, -26, 0.5)),
    'r403a': lambda: frame_blue_rect(pic('car-side', WHT, BLUE)),
    'r403b': lambda: frame_blue_rect(combo(['car-side', 'moto'], WHT, BLUE)),
    'r404a': lambda: frame_blue_rect(pic('car-side', WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    'r404b': lambda: frame_blue_rect(combo(['car-side', 'moto'], WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    'r411': lambda: frame_blue_rect(p_lane_arrows(WHT, BLUE, ['left', 'up', 'right'])),
    'r412a': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'bus-side')),
    'r412b': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'car-side')),
    'r412c': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'truck')),
    'r412d': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'moto')),
    'r412f': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'car-side')),
    'r413a': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'bus-side', end=True)),
    'r413b': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'car-side', end=True)),
    'r413c': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'truck', end=True)),
    'r413d': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'moto', end=True)),
    'r415': lambda: frame_blue_rect(combo(['bus-side', 'car-side'], WHT, BLUE)),
    're9a': lambda: p_zone_sign(frame_no_park()),
    're9b': lambda: p_zone_sign(frame_no_park() + rect(24, 70, 52, 17, WHT) + txt('7-19h', 50, 79, 17, BLK)),
    're9c': lambda: p_zone_sign(frame_blue_rect(txt('P', 50, 50, 56, WHT))),
    're9d': lambda: p_zone_sign(frame_speed('40', 'max')),
    're10a': lambda: p_zone_sign(frame_no_park(), end=True),
    're10b': lambda: p_zone_sign(frame_no_park() + rect(24, 70, 52, 17, WHT) + txt('7-19h', 50, 79, 17, BLK), end=True),
    're10c': lambda: p_zone_sign(frame_blue_rect(txt('P', 50, 50, 56, WHT)), end=True),
    're10d': lambda: p_zone_sign(frame_speed('40', 'max'), end=True),
    're11a': lambda: frame_blue_rect(pic('tunnel', WHT, BLUE)),
    're11b': lambda: frame_blue_rect(pic('tunnel', WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    # --- I: information
    'i405a': lambda: frame_blue_rect(pic('bar', WHT, BLUE)),
    'i408a': lambda: frame_blue_rect(txt('P', 36, 50, 52, WHT) + G(pic('car-side', WHT, BLUE), 24, 16, 0.55)),
    'i409': lambda: frame_blue_rect(p_uturn(WHT, BLUE)),
    'i410': lambda: frame_blue_rect(combo(['uturn', 'uturn'], WHT, BLUE)),
    'i413a': lambda: frame_blue_rect(G(pic('bus-side', WHT, BLUE), 0, 8, 0.8) + G(p_arrow(WHT, BLUE, 'up'), 0, -28, 0.45)),
    'i413b': lambda: frame_blue_rect(G(pic('bus-side', WHT, BLUE), 0, 8, 0.8) + G(p_arrow(WHT, BLUE, 'right'), 0, -28, 0.45)),
    'i413c': lambda: frame_blue_rect(G(pic('bus-side', WHT, BLUE), 0, 8, 0.8) + G(p_arrow(WHT, BLUE, 'left'), 0, -28, 0.45)),
    'i414': lambda: frame_blue_rect(txt('ĐÀ LẠT', 42, 36, 22, WHT) + txt('12 km', 42, 62, 20, WHT) + G(p_arrow(WHT, BLUE, 'right'), 30, 0, 0.55)),
    'i415': lambda: frame_blue_rect(txt('HÀ NỘI', 42, 36, 22, WHT) + txt('50 km', 42, 62, 20, WHT) + G(p_arrow(WHT, BLUE, 'up'), 30, 0, 0.55)),
    'i416': lambda: frame_blue_rect(txt('ĐI VÒNG', 50, 32, 22, WHT) + G(p_arrow(WHT, BLUE, 'right'), 0, 16, 0.6)),
    'i417': lambda: frame_blue_rect(G(pic('truck', WHT, BLUE), -20, 6, 0.6) + G(p_arrow(WHT, BLUE, 'right'), 26, 0, 0.6)),
    'i418': lambda: frame_blue_rect(p_turn(WHT, BLUE, 'right')),
    'i419': lambda: frame_rect(WHT, txt('ĐỒNG NAI', 50, 50, 24, BLK), border=BLK),
    'i422': lambda: frame_rect('#7A4A21', p_historic(WHT, '#7A4A21')),
    'i423a': lambda: frame_blue_rect(pic('ped-crossing', WHT, BLUE)),
    'i423b': lambda: frame_blue_rect(pic('ped-crossing', WHT, BLUE)),
    'i423c': lambda: frame_blue_rect(pic('ped', WHT, BLUE)),
    'i424a': lambda: frame_blue_rect(path('M14 66 H86 M24 66 V40 H76 V66', WHT, 8) + G(p_ped(WHT, BLUE), 0, -16, 0.55)),
    'i424b': lambda: frame_blue_rect(path('M14 66 H86 M24 66 V40 H76 V66', WHT, 8) + G(p_ped(WHT, BLUE), 0, -16, 0.55)),
    'i424c': lambda: frame_blue_rect(path('M14 40 H86 M30 40 V66 H70 V40', WHT, 8) + G(p_ped(WHT, BLUE), 0, 14, 0.5)),
    'i424d': lambda: frame_blue_rect(path('M14 40 H86 M30 40 V66 H70 V40', WHT, 8) + G(p_ped(WHT, BLUE), 0, 14, 0.5)),
    'i425': lambda: frame_blue_rect(txt('H', 50, 50, 62, WHT)),
    'i426': lambda: frame_blue_rect(pic('cross-med', WHT, BLUE)),
    'i427a': lambda: frame_blue_rect(p_wrench(WHT, BLUE)),
    'i427b': lambda: frame_blue_rect(p_weigh(WHT, BLUE)),
    'i428': lambda: frame_blue_rect(p_fuel_pump(WHT, BLUE)),
    'i429': lambda: frame_blue_rect(p_car_wash(WHT, BLUE)),
    'i430': lambda: frame_blue_rect(p_phone_handset(WHT, BLUE)),
    'i431': lambda: frame_blue_rect(p_food_pic(WHT, BLUE)),
    'i432': lambda: frame_blue_rect(p_bed_pic(WHT, BLUE)),
    'i433a': lambda: frame_blue_rect(pic('tree', WHT, BLUE)),
    'i433b': lambda: frame_blue_rect(p_tent_pic(WHT, BLUE)),
    'i433e': lambda: frame_blue_rect(p_hotel(WHT, BLUE)),
    'i434a': lambda: frame_blue_rect(pic('bus-side', WHT, BLUE)),
    'i434b': lambda: frame_blue_rect(pic('truck', WHT, BLUE)),
    'i435': lambda: frame_blue_rect(pic('tram', WHT, BLUE)),
    'i436': lambda: frame_blue_rect(p_police(WHT, BLUE)),
    'i437': lambda: frame_green(pic('car-side', WHT, GREEN)),
    'i438': lambda: frame_green(pic('car-side', WHT, GREEN)) + line(14, 82, 86, 18, RED, 10),
    'i439': lambda: frame_blue_rect(txt('CẦU', 50, 36, 26, WHT) + txt('...', 50, 64, 26, WHT)),
    'i440': lambda: frame_blue_rect(pic('roadworks', WHT, BLUE)),
    'i441a': lambda: frame_blue_rect(G(pic('roadworks', WHT, BLUE), 0, 6, 0.8) + txt('500m', 50, 20, 20, WHT)),
    'i442': lambda: frame_blue_rect(p_market(WHT, BLUE)),
    'i443': lambda: frame_blue_rect(pic('trailer', WHT, BLUE)),
    'i444': lambda: frame_blue_rect(txt('ĐỊA DANH', 50, 38, 22, WHT) + txt('5 km', 50, 64, 20, WHT)),
    'i445': lambda: frame_blue_rect(pic('uneven', WHT, BLUE)),
    'i446': lambda: frame_blue_rect(txt('P', 34, 50, 52, WHT) + G(pic('disabled', WHT, BLUE), 26, 4, 0.62)),
    'i447a': lambda: frame_blue_rect(path('M20 84 V30 Q20 16 40 16 H84 M20 56 H60', WHT, 9) + poly('70,6 92,16 70,26', WHT)),
    'i448': lambda: frame_blue_rect(p_escape_lane(WHT, BLUE)),
    'i449': lambda: frame_blue_rect(txt('TÊN ĐƯỜNG', 50, 50, 24, WHT)),
    # --- S: supplementary
    's501': lambda: frame_comp2(txt('100 m', 50, 42, 30, BLK) + path('M24 66 H76 M24 58 V74 M76 58 V74', BLK, 6)),
    's502': lambda: frame_comp2(txt('200 m', 50, 50, 32, BLK)),
    's503a': lambda: frame_comp2(p_arrow(BLK, WHT, 'left')),
    's503b': lambda: frame_comp2(combo(['arrow:left', 'arrow:right'], BLK, WHT)),
    's503c': lambda: frame_comp2(p_arrow(BLK, WHT, 'right')),
    's503d': lambda: frame_comp2(p_arrow(BLK, WHT, 'up')),
    's503e': lambda: frame_comp2(combo(['arrow:up', 'arrow:right'], BLK, WHT)),
    's503f': lambda: frame_comp2(combo(['arrow:left', 'arrow:up'], BLK, WHT)),
    's504': lambda: frame_comp2(p_arrow(BLK, WHT, 'down')),
    's505a': lambda: frame_comp2(pic('truck', BLK, WHT)),
    's505b': lambda: frame_comp2(G(pic('truck', BLK, WHT), -20, 0, 0.58) + txt('10t', 76, 50, 24, BLK)),
    's505c': lambda: frame_comp2(G(pic('truck', BLK, WHT), -20, 0, 0.58) + txt('6t', 76, 50, 24, BLK)),
    's506a': lambda: frame_comp2(path('M50 84 V40 Q50 26 66 26 H84', BLK, 13) + line(16, 40, 50, 40, BLK, 7)),
    's506b': lambda: frame_comp2(path('M50 84 V26', BLK, 13) + line(16, 44, 84, 44, BLK, 7)),
    's507': lambda: frame_rect('#FFD400', p_chevron_pic(BLK, YEL, 'right'), border=BLK),
    's508a': lambda: frame_comp2(txt('7h-19h', 50, 50, 30, BLK)),
    's508b': lambda: frame_comp2(txt('6h-22h', 50, 50, 30, BLK)),
    's509a': lambda: frame_comp2(txt('TRỪ XE', 50, 38, 24, BLK) + txt('BUÝT', 50, 64, 24, BLK)),
    's509b': lambda: frame_comp2(txt('CHỈ XE', 50, 38, 24, BLK) + txt('TẢI', 50, 64, 24, BLK)),
    's510': lambda: frame_comp2(pic('snowflake', BLK, WHT)),
    # --- IE: expressway (green)
    'ie450a': lambda: frame_blue_rect(txt('NÚT GIAO', 50, 36, 22, WHT) + txt('2 km', 50, 64, 22, WHT)),
    'ie450b': lambda: frame_blue_rect(txt('NÚT GIAO', 50, 50, 24, WHT)),
    'ie451a': lambda: frame_blue_rect(txt('LỐI VÀO', 50, 36, 24, WHT) + txt('1 km', 50, 64, 22, WHT)),
    'ie451b': lambda: frame_blue_rect(txt('LỐI VÀO', 50, 36, 24, WHT) + G(p_arrow(WHT, BLUE, 'right'), 0, 18, 0.5)),
    'ie452': lambda: frame_green(txt('BẮT ĐẦU', 50, 34, 24, WHT) + txt('CAO TỐC', 50, 62, 24, WHT)),
    'ie453a': lambda: frame_green(txt('HẾT CAO TỐC', 50, 36, 21, WHT) + txt('2 km', 50, 64, 22, WHT)),
    'ie453b': lambda: frame_green(txt('KẾT THÚC', 50, 36, 24, WHT) + txt('CAO TỐC', 50, 62, 24, WHT)),
    'ie454': lambda: frame_green(txt('LỐI RA', 50, 34, 26, WHT) + txt('500 m', 50, 62, 24, WHT)),
    'ie455a': lambda: frame_green(txt('LỐI RA 1', 50, 34, 24, WHT) + txt('3 km', 50, 62, 22, WHT)),
    'ie456a': lambda: frame_green(txt('TRẠM DỪNG', 50, 34, 23, WHT) + txt('NGHỈ 5 km', 50, 62, 23, WHT)),
    'ie456b': lambda: frame_green(txt('TRẠM DỪNG', 50, 34, 23, WHT) + G(p_arrow(WHT, GREEN, 'right'), 0, 18, 0.5)),
    'ie457a': lambda: frame_green(txt('P', 34, 50, 52, WHT) + G(p_food_pic(WHT, GREEN), 26, 0, 0.6)),
    'ie458': lambda: frame_green(txt('DỪNG NGHỈ', 50, 34, 23, WHT) + txt('TIẾP 20 km', 50, 62, 23, WHT)),
    'ie459a': lambda: frame_green(txt('KHU DU LỊCH', 50, 36, 21, WHT) + txt('4 km', 50, 64, 22, WHT)),
    'ie460': lambda: frame_green(p_km_post(WHT, GREEN)),
    'ie461a': lambda: frame_green(txt('KHU DỊCH VỤ', 50, 36, 21, WHT) + txt('6 km', 50, 64, 22, WHT)),
    'ie461d': lambda: frame_rect('#7A4A21', txt('KHU GIẢI TRÍ', 50, 36, 20, WHT) + G(p_arrow(WHT, '#7A4A21', 'right'), 0, 18, 0.5)),
    'ie462': lambda: frame_green(G(p_radio(WHT, GREEN), 0, 10, 0.8) + txt('FM 91', 50, 18, 20, WHT)),
    'ie463a': lambda: frame_green(txt('KIỂM TRA', 50, 32, 23, WHT) + txt('TẢI TRỌNG', 50, 58, 23, WHT)),
    'ie464a': lambda: frame_green(txt('ĐỊA DANH', 50, 34, 23, WHT) + G(p_arrow(WHT, GREEN, 'right'), 0, 18, 0.55)),
    'ie464b': lambda: frame_green(txt('ĐỊA DANH', 50, 34, 23, WHT) + G(p_arrow(WHT, GREEN, 'up'), 0, 18, 0.55)),
    'ie465a': lambda: frame_green(txt('HÀ NỘI', 50, 36, 24, WHT) + txt('50 km', 50, 64, 22, WHT)),
    'ie466': lambda: frame_green(path('M30 84 V24 M30 54 Q30 40 48 40 H74', WHT, 10) + poly('62,28 86,40 62,52', WHT)),
    'ie467a': lambda: frame_green(path('M34 84 V20 M66 84 Q66 44 40 30', WHT, 10)),
    'ie467b': lambda: frame_green(path('M34 84 V20 M66 84 Q66 44 40 30', WHT, 10) + txt('NHẬP LÀN', 50, 20, 19, WHT)),
    'ie468a': lambda: frame_rect('#FFD400', p_obstacle(BLK, YEL, 'both'), border=BLK),
    'ie468b': lambda: frame_rect('#FFD400', p_obstacle(BLK, YEL, 'left'), border=BLK),
    'ie468c': lambda: frame_rect('#FFD400', p_obstacle(BLK, YEL, 'right'), border=BLK),
    'ie469a': lambda: frame_rect('#FFD400', p_chevron_pic(BLK, YEL, 'right'), border=BLK),
    'ie469b': lambda: frame_rect('#FFD400', p_chevron_pic(BLK, YEL, 'left'), border=BLK),
    'ie470': lambda: frame_green(G(p_phone_handset(WHT, GREEN), 0, 10, 0.78) + txt('SOS', 50, 18, 22, WHT)),
    'ie471': lambda: frame_rect('#FFD400', combo(['car-side', 'car-side'], BLK, YEL) + txt('50 m', 50, 20, 22, BLK), border=BLK),
    'ie472a': lambda: frame_green(G(p_toll_pic(WHT, GREEN), 0, 12, 0.8) + txt('1 km', 50, 18, 20, WHT)),
    'ie472b': lambda: frame_green(p_toll_pic(WHT, GREEN)),
    'ie472c': lambda: frame_green(txt('ETC', 50, 38, 34, WHT) + txt('KHÔNG DỪNG', 50, 66, 17, WHT)),
    'ie472e': lambda: frame_green(txt('THU PHÍ', 50, 50, 28, WHT)),
    'ie473': lambda: frame_rect('#FFD400', txt('GIẢM', 50, 36, 28, BLK) + txt('TỐC ĐỘ', 50, 64, 28, BLK), border=BLK),
    'ie474': lambda: frame_green(txt('LỐI RA', 50, 34, 28, WHT) + G(p_arrow(WHT, GREEN, 'right'), 0, 18, 0.55)),
    'dp127': lambda: frame_end(txt('50', 50, 50, 46, BLK), 3),
    'p111b': lambda: prohib_slash_pic('rickshaw'),
    'p111c': lambda: prohib_slash_pic('rickshaw'),
    'p111d': lambda: prohib_slash_pic('rickshaw'),
    'p124e': lambda: frame_prohibit(G(pic('car-side', BLK, WHT), 0, 16, 0.55) + G(combo(['turn:left', 'uturn'], BLK, WHT), 0, -20, 0.55) + line(14, 14, 86, 86, RED, 11)),
    'p124f': lambda: frame_prohibit(G(pic('car-side', BLK, WHT), 0, 16, 0.55) + G(combo(['turn:right', 'uturn'], BLK, WHT), 0, -20, 0.55) + line(14, 14, 86, 86, RED, 11)),
    'w205e': lambda: frame_warn(p_junction_shape(BLK, YEL, 'side-both-offset'), 'warning--offset-roads'),
    'w207e': lambda: frame_warn(mirror(p_junction_shape(BLK, YEL, 'curve-priority')), 'warning--curve-out-intersection-left'),
    'w207f': lambda: frame_warn(p_junction_shape(BLK, YEL, 't-down'), 'warning--t-roads'),
    'w207g': lambda: frame_warn(p_junction_shape(BLK, YEL, 't-up'), 'warning--t-roads'),
    'w207h': lambda: frame_warn(p_junction_shape(BLK, YEL, 'y'), 'warning--y-roads'),
    'w207i': lambda: frame_warn(p_junction_shape(BLK, YEL, 'side-left'), 'warning--junction-with-a-side-road-perpendicular-left'),
    'w207j': lambda: frame_warn(p_junction_shape(BLK, YEL, 'side-right'), 'warning--junction-with-a-side-road-perpendicular-right'),
    'w207k': lambda: frame_warn(p_junction_shape(BLK, YEL, 'side-both-offset'), 'warning--offset-roads'),
    'w207l': lambda: frame_warn(p_junction_shape(BLK, YEL, 'cross-thin'), 'warning--crossroads'),
    'w243b': lambda: frame_warn(G(p_rail_diag(BLK, YEL, 1), 0, 0, 0.9), 'warning--railroad-crossing'),
    'w243c': lambda: frame_warn(mirror(p_rail_diag(BLK, YEL, 1)), 'warning--railroad-crossing'),
    'r403c': lambda: frame_blue_rect(pic('bus-side', WHT, BLUE)),
    'r403d': lambda: frame_blue_rect(pic('car-side', WHT, BLUE)),
    'r403e': lambda: frame_blue_rect(pic('moto', WHT, BLUE)),
    'r403f': lambda: frame_blue_rect(combo(['moto', 'bike'], WHT, BLUE)),
    'r404c': lambda: frame_blue_rect(pic('bus-side', WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    'r404d': lambda: frame_blue_rect(pic('car-side', WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    'r404e': lambda: frame_blue_rect(pic('moto', WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    'r404f': lambda: frame_blue_rect(combo(['moto', 'bike'], WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    'r412e': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'bus-side')),
    'r412g': lambda: frame_blue_rect(combo(['moto', 'bike'], WHT, BLUE)),
    'r412h': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'bike')),
    'r412i': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'bus-side', end=True)),
    'r412j': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'car-side', end=True)),
    'r412k': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'truck', end=True)),
    'r412l': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'moto', end=True)),
    'r412m': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'bus-side', end=True)),
    'r412n': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'car-side', end=True)),
    'r412o': lambda: frame_blue_rect(combo(['moto', 'bike'], WHT, BLUE)) + line(14, 82, 86, 18, RED, 10),
    'r412p': lambda: frame_blue_rect(p_lane_vehicle(WHT, BLUE, 'bike', end=True)),
    'i405c': lambda: frame_blue_rect(path('M38 84 V30 H62 V84', WHT, 10) + rect(30, 18, 40, 12, RED)),
    'i407c': lambda: frame_blue_rect(p_arrow(WHT, BLUE, 'left')),
    'i414a': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('12 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'up'), 30, 0, 0.55)),
    'i414b': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('12 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'right'), 30, 0, 0.55)),
    'i414c': lambda: frame_blue_rect(txt('ĐỊA DANH', 58, 36, 20, WHT) + txt('12 km', 58, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'left'), -30, 0, 0.55)),
    'i414d': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('12 km', 42, 62, 19, WHT) + G(p_turn(WHT, BLUE, 'right'), 30, 0, 0.55)),
    'i417a': lambda: frame_blue_rect(G(pic('truck', WHT, BLUE), -20, 6, 0.6) + G(p_arrow(WHT, BLUE, 'up'), 26, 0, 0.6)),
    'i417b': lambda: frame_blue_rect(G(pic('truck', WHT, BLUE), -20, 6, 0.6) + G(p_arrow(WHT, BLUE, 'right'), 26, 0, 0.6)),
    'i417c': lambda: frame_blue_rect(G(pic('bus-side', WHT, BLUE), -20, 6, 0.6) + G(p_arrow(WHT, BLUE, 'left'), 26, 0, 0.6)),
    'i419a': lambda: frame_rect(WHT, txt('ĐỒNG NAI', 50, 50, 24, BLK), border=BLK),
    'i419b': lambda: frame_rect(WHT, txt('BIÊN HÒA', 50, 50, 24, BLK), border=BLK),
    'i422a': lambda: frame_rect('#7A4A21', p_historic(WHT, '#7A4A21')),
    'i422b': lambda: frame_rect('#7A4A21', G(p_historic(WHT, '#7A4A21'), 0, 6, 0.85) + txt('DI TÍCH', 50, 20, 18, WHT)),
    'i428a': lambda: frame_blue_rect(p_fuel_pump(WHT, BLUE)),
    'i428b': lambda: frame_blue_rect(G(p_fuel_pump(WHT, BLUE), -14, 0, 0.85) + G(p_arrow(WHT, BLUE, 'right'), 28, 0, 0.5)),
    'i428c': lambda: frame_blue_rect(G(p_fuel_pump(WHT, BLUE), 14, 0, 0.85) + G(p_arrow(WHT, BLUE, 'left'), -28, 0, 0.5)),
    'i433c': lambda: frame_blue_rect(combo(['tent', 'trailer:caravan'], WHT, BLUE)),
    'i433d': lambda: frame_blue_rect(pic('trailer:caravan', WHT, BLUE)),
    'i441b': lambda: frame_blue_rect(G(pic('roadworks', WHT, BLUE), 0, 6, 0.8) + txt('200m', 50, 20, 20, WHT)),
    'i441c': lambda: frame_blue_rect(G(pic('roadworks', WHT, BLUE), 0, 6, 0.8) + txt('100m', 50, 20, 20, WHT)),
    'i447b': lambda: frame_blue_rect(path('M20 84 V30 Q20 16 40 16 H84 M20 56 H60', WHT, 9) + poly('70,6 92,16 70,26', WHT)),
    'i447c': lambda: frame_blue_rect(mirror(path('M20 84 V30 Q20 16 40 16 H84 M20 56 H60', WHT, 9) + poly('70,6 92,16 70,26', WHT))),
    'i447d': lambda: frame_blue_rect(path('M16 84 V36 H84 V84 M16 60 H84', WHT, 9) + G(p_arrow(WHT, BLUE, 'up'), 0, -14, 0.5)),
    's503': lambda: frame_comp2(combo(['arrow:left', 'arrow:right'], BLK, WHT)),
    's505': lambda: frame_comp2(txt('7h-19h', 50, 50, 30, BLK)),
    's506': lambda: frame_comp2(txt('TRỪ XE', 50, 38, 24, BLK) + txt('BUÝT', 50, 64, 24, BLK)),
    'i444a': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'up'), 30, 0, 0.55)),
    'i444b': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'right'), 30, 0, 0.55)),
    'i444c': lambda: frame_blue_rect(txt('ĐỊA DANH', 58, 36, 20, WHT) + txt('5 km', 58, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'left'), -30, 0, 0.55)),
    'i444d': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'up'), 30, 0, 0.55)),
    'i444e': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'right'), 30, 0, 0.55)),
    'i444f': lambda: frame_blue_rect(txt('ĐỊA DANH', 58, 36, 20, WHT) + txt('5 km', 58, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'left'), -30, 0, 0.55)),
    'i444g': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'up'), 30, 0, 0.55)),
    'i444h': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'right'), 30, 0, 0.55)),
    'i444i': lambda: frame_blue_rect(txt('ĐỊA DANH', 58, 36, 20, WHT) + txt('5 km', 58, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'left'), -30, 0, 0.55)),
    'i444j': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'up'), 30, 0, 0.55)),
    'i444k': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'right'), 30, 0, 0.55)),
    'i444l': lambda: frame_blue_rect(txt('ĐỊA DANH', 58, 36, 20, WHT) + txt('5 km', 58, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'left'), -30, 0, 0.55)),
    'i444m': lambda: frame_blue_rect(txt('ĐỊA DANH', 42, 36, 20, WHT) + txt('5 km', 42, 62, 19, WHT) + G(p_arrow(WHT, BLUE, 'up'), 30, 0, 0.55)),
    'i445a': lambda: frame_blue_rect(pic('uneven', WHT, BLUE)),
    'i445b': lambda: frame_blue_rect(pic('bump', WHT, BLUE)),
    'i445c': lambda: frame_blue_rect(pic('curve:right', WHT, BLUE)),
    'i445d': lambda: frame_blue_rect(pic('curve:left', WHT, BLUE)),
    'i445e': lambda: frame_blue_rect(pic('narrow', WHT, BLUE)),
    'i445f': lambda: frame_blue_rect(pic('slope:down', WHT, BLUE)),
    'i445g': lambda: frame_blue_rect(pic('slope:up', WHT, BLUE)),
    'i445h': lambda: frame_blue_rect(pic('slippery:car', WHT, BLUE)),
}

# (QCVN code, Vietnamese name, group, icon) — icon: Mapillary code or draw:key
VN_CATALOG = [
 # Biển cấm P.101-P.140 + DP
 ('P.101','Đường cấm','Biển cấm','regulatory--road-closed'),
 ('P.102','Cấm đi ngược chiều','Biển cấm','regulatory--no-entry'),
 ('P.103a','Cấm ô tô','Biển cấm','draw:p103a'),
 ('P.103b','Cấm ô tô rẽ phải','Biển cấm','draw:p103b'),
 ('P.104','Cấm mô tô','Biển cấm','regulatory--no-motorcycles'),
 ('P.105','Cấm ô tô và mô tô','Biển cấm','draw:p105'),
 ('P.106a','Cấm ô tô tải','Biển cấm','regulatory--no-heavy-goods-vehicles'),
 ('P.106b','Cấm ô tô tải theo trọng lượng','Biển cấm','draw:p106b'),
 ('P.106c','Cấm ô tô tải chở hàng nguy hiểm','Biển cấm','regulatory--no-vehicles-carrying-dangerous-goods'),
 ('P.107','Cấm ô tô khách và ô tô tải','Biển cấm','regulatory--no-heavy-goods-vehicles-or-buses'),
 ('P.107a','Cấm ô tô khách','Biển cấm','regulatory--no-buses'),
 ('P.107b','Cấm xe taxi','Biển cấm','draw:p107b'),
 ('P.108','Cấm ô tô kéo rơ-moóc','Biển cấm','regulatory--no-trailers'),
 ('P.108a','Cấm xe sơ-mi rơ-moóc','Biển cấm','draw:p108a'),
 ('P.109','Cấm máy kéo','Biển cấm','regulatory--no-tractors'),
 ('P.110a','Cấm xe đạp','Biển cấm','regulatory--no-bicycles'),
 ('P.110b','Cấm xe đạp thồ','Biển cấm','draw:p110b'),
 ('P.111a','Cấm xe gắn máy','Biển cấm','draw:p111a'),
 ('P.112','Cấm người đi bộ','Biển cấm','regulatory--no-pedestrians'),
 ('P.113','Cấm xe người kéo, đẩy','Biển cấm','regulatory--no-hand-carts'),
 ('P.114','Cấm xe súc vật kéo','Biển cấm','regulatory--no-carts'),
 ('P.115','Hạn chế trọng lượng xe','Biển cấm','regulatory--weight-limit'),
 ('P.116','Hạn chế trọng lượng trên trục xe','Biển cấm','regulatory--axle-limit'),
 ('P.117','Hạn chế chiều cao','Biển cấm','regulatory--height-limit'),
 ('P.118','Hạn chế chiều ngang','Biển cấm','regulatory--width-limit'),
 ('P.119','Hạn chế chiều dài ô tô','Biển cấm','draw:p119'),
 ('P.120','Hạn chế chiều dài ô tô kéo moóc','Biển cấm','draw:p120'),
 ('P.121','Cự ly tối thiểu giữa hai xe','Biển cấm','regulatory--minimum-safe-distance'),
 ('P.123a','Cấm rẽ trái','Biển cấm','regulatory--no-left-turn'),
 ('P.123b','Cấm rẽ phải','Biển cấm','regulatory--no-right-turn'),
 ('P.124a','Cấm quay đầu xe','Biển cấm','regulatory--no-u-turn'),
 ('P.124b','Cấm ô tô quay đầu','Biển cấm','draw:p124b'),
 ('P.124c','Cấm rẽ trái và quay đầu xe','Biển cấm','draw:p124c'),
 ('P.125','Cấm vượt','Biển cấm','regulatory--no-overtaking'),
 ('P.126','Cấm ô tô tải vượt','Biển cấm','regulatory--no-overtaking-by-heavy-goods-vehicles'),
 ('P.127','Tốc độ tối đa cho phép','Biển cấm','regulatory--maximum-speed-limit-50'),
 ('P.127a','Tốc độ tối đa cho phép về ban đêm','Biển cấm','regulatory--night-speed-limit-50'),
 ('P.127b','Tốc độ tối đa trên từng làn đường','Biển cấm','draw:p127b'),
 ('P.127d','Hết hạn chế tốc độ tối đa','Biển cấm','draw:p127d'),
 ('P.128','Cấm bóp còi','Biển cấm','regulatory--no-horn'),
 ('P.129','Kiểm tra','Biển cấm','draw:p129'),
 ('P.130','Cấm dừng và đỗ xe','Biển cấm','regulatory--no-parking-or-no-stopping'),
 ('P.131a','Cấm đỗ xe','Biển cấm','regulatory--no-parking'),
 ('P.131b','Cấm đỗ xe ngày lẻ','Biển cấm','draw:p131b'),
 ('P.132','Nhường cho xe ngược chiều qua đường hẹp','Biển cấm','regulatory--give-way-to-oncoming-traffic'),
 ('DP.133','Hết cấm vượt','Biển cấm','regulatory--end-of-no-overtaking'),
 ('DP.134','Hết hạn chế tốc độ tối đa','Biển cấm','regulatory--end-of-maximum-speed-limit-50'),
 ('DP.135','Hết tất cả các lệnh cấm','Biển cấm','regulatory--end-of-prohibition'),
 ('P.136','Cấm đi thẳng','Biển cấm','regulatory--no-straight-through'),
 ('P.137','Cấm rẽ trái và rẽ phải','Biển cấm','regulatory--no-turns'),
 ('P.138','Cấm đi thẳng và rẽ trái','Biển cấm','regulatory--no-go-straight-or-turn-left'),
 ('P.139','Cấm đi thẳng và rẽ phải','Biển cấm','regulatory--no-go-straight-or-turn-right'),
 ('P.140','Cấm xe công nông và các loại xe tương tự','Biển cấm','draw:p140'),
 # Cảnh báo W.201-W.247
 ('W.201a','Chỗ ngoặt nguy hiểm bên trái','Cảnh báo','warning--curve-left'),
 ('W.201b','Chỗ ngoặt nguy hiểm bên phải','Cảnh báo','warning--curve-right'),
 ('W.201c','Chỗ ngoặt nguy hiểm có nguy cơ lật bên phải','Cảnh báo','draw:w201c'),
 ('W.201d','Chỗ ngoặt nguy hiểm có nguy cơ lật bên trái','Cảnh báo','draw:w201d'),
 ('W.202a','Nhiều chỗ ngoặt nguy hiểm liên tiếp','Cảnh báo','draw:w202a'),
 ('W.203a','Đường bị hẹp cả hai bên','Cảnh báo','warning--road-narrows'),
 ('W.203b','Đường bị hẹp bên trái','Cảnh báo','warning--road-narrows-left'),
 ('W.203c','Đường bị hẹp bên phải','Cảnh báo','warning--road-narrows-right'),
 ('W.204','Đường hai chiều','Cảnh báo','warning--two-way-traffic'),
 ('W.205a','Nơi giao nhau của đường đồng cấp','Cảnh báo','draw:w205a'),
 ('W.205b','Nơi giao nhau của đường đồng cấp','Cảnh báo','draw:w205b'),
 ('W.205c','Nơi giao nhau của đường đồng cấp','Cảnh báo','draw:w205c'),
 ('W.206','Giao nhau chạy theo vòng xuyến','Cảnh báo','warning--roundabout'),
 ('W.207a','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207a'),
 ('W.207b','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207b'),
 ('W.207c','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207c'),
 ('W.208','Giao nhau với đường ưu tiên','Cảnh báo','regulatory--yield'),
 ('W.209','Giao nhau có tín hiệu đèn','Cảnh báo','warning--traffic-signals'),
 ('W.210','Giao nhau với đường sắt có rào chắn','Cảnh báo','warning--railroad-crossing-with-barriers'),
 ('W.211a','Giao nhau với đường sắt không có rào chắn','Cảnh báo','warning--railroad-crossing-without-barriers'),
 ('W.211b','Giao nhau với đường tàu điện','Cảnh báo','draw:w211b'),
 ('W.212','Cầu hẹp','Cảnh báo','draw:w212'),
 ('W.213','Cầu tạm','Cảnh báo','draw:w213'),
 ('W.214','Cầu xoay - cầu cất','Cảnh báo','warning--opening-or-swing-bridge'),
 ('W.215a','Kè, vực sâu phía trước','Cảnh báo','draw:w215a'),
 ('W.215b','Kè, vực sâu bên đường phía bên phải','Cảnh báo','draw:w215b'),
 ('W.216a','Đường ngầm','Cảnh báo','draw:w216a'),
 ('W.217','Bến phà','Cảnh báo','warning--ferry'),
 ('W.218','Cửa chui','Cảnh báo','warning--tunnel'),
 ('W.219','Dốc xuống nguy hiểm','Cảnh báo','warning--steep-descent'),
 ('W.220','Dốc lên nguy hiểm','Cảnh báo','warning--steep-ascent'),
 ('W.221a','Đường ổ gà, sống trâu','Cảnh báo','draw:w221a'),
 ('W.221b','Đường có gồ giảm tốc','Cảnh báo','draw:w221b'),
 ('W.222a','Đường trơn','Cảnh báo','draw:w222a'),
 ('W.222b','Lề đường nguy hiểm','Cảnh báo','draw:w222b'),
 ('W.223a','Vách núi nguy hiểm','Cảnh báo','draw:w223a'),
 ('W.224','Đường người đi bộ cắt ngang','Cảnh báo','warning--pedestrians-crossing'),
 ('W.225','Trẻ em','Cảnh báo','warning--children'),
 ('W.226','Đường người đi xe đạp cắt ngang','Cảnh báo','warning--bicycles-crossing'),
 ('W.227','Công trường','Cảnh báo','warning--roadworks'),
 ('W.228a','Đá lở','Cảnh báo','draw:w228a'),
 ('W.228c','Sỏi đá bắn lên','Cảnh báo','draw:w228c'),
 ('W.228d','Nền đường yếu','Cảnh báo','draw:w228d'),
 ('W.229','Dải máy bay lên xuống','Cảnh báo','draw:w229'),
 ('W.230','Gia súc','Cảnh báo','warning--domestic-animals'),
 ('W.231','Thú rừng vượt qua đường','Cảnh báo','warning--wild-animals'),
 ('W.232','Gió ngang','Cảnh báo','warning--wind'),
 ('W.233','Nguy hiểm khác','Cảnh báo','warning--other-danger'),
 ('W.234','Giao nhau với đường hai chiều','Cảnh báo','draw:w234'),
 ('W.235','Đường đôi','Cảnh báo','draw:w235'),
 ('W.236','Hết đường đôi','Cảnh báo','draw:w236'),
 ('W.237','Đường có độ vòng lớn','Cảnh báo','draw:w237'),
 ('W.238','Đường cao tốc phía trước','Cảnh báo','draw:w238'),
 ('W.239','Đường cáp điện ở phía trên','Cảnh báo','warning--electricity'),
 ('W.240','Đường hầm phía trước','Cảnh báo','warning--tunnel'),
 ('W.241','Ùn tắc giao thông','Cảnh báo','warning--traffic-queues-likely'),
 ('W.242a','Nơi đường sắt giao vuông góc với đường bộ','Cảnh báo','draw:w242a'),
 ('W.242b','Nơi hai đường sắt giao nhau với đường bộ','Cảnh báo','draw:w242b'),
 ('W.243a','Nơi đường sắt giao không vuông góc với đường bộ','Cảnh báo','draw:w243a'),
 ('W.244','Đoạn đường hay xảy ra tai nạn','Cảnh báo','warning--accident-area'),
 ('W.245a','Đi chậm','Cảnh báo','draw:w245a'),
 ('W.246a','Chú ý chướng ngại vật: vòng tránh sang hai bên','Cảnh báo','draw:w246a'),
 ('W.246b','Chú ý chướng ngại vật: vòng tránh sang bên trái','Cảnh báo','draw:w246b'),
 ('W.246c','Chú ý chướng ngại vật: vòng tránh sang bên phải','Cảnh báo','draw:w246c'),
 ('W.247','Chú ý xe đỗ','Cảnh báo','draw:w247'),
 # Hiệu lệnh R.122, R.301-R.310, R.403-R.421, R.E
 ('R.122','Dừng lại','Hiệu lệnh','regulatory--stop'),
 ('R.301a','Các xe chỉ được đi thẳng','Hiệu lệnh','regulatory--go-straight'),
 ('R.301b','Các xe chỉ được rẽ phải','Hiệu lệnh','regulatory--turn-right'),
 ('R.301c','Các xe chỉ được rẽ trái','Hiệu lệnh','regulatory--turn-left'),
 ('R.301d','Các xe chỉ được rẽ phải','Hiệu lệnh','draw:r301d'),
 ('R.301f','Các xe chỉ được đi thẳng và rẽ phải','Hiệu lệnh','regulatory--go-straight-or-turn-right'),
 ('R.301g','Các xe chỉ được đi thẳng và rẽ trái','Hiệu lệnh','regulatory--go-straight-or-turn-left'),
 ('R.301h','Các xe chỉ được rẽ trái và phải','Hiệu lệnh','regulatory--turn-left-or-right'),
 ('R.302a','Hướng phải đi vòng chướng ngại vật','Hiệu lệnh','regulatory--keep-right'),
 ('R.302b','Hướng phải đi vòng chướng ngại vật','Hiệu lệnh','regulatory--keep-left'),
 ('R.302c','Hướng phải đi vòng chướng ngại vật','Hiệu lệnh','draw:r302c'),
 ('R.303','Nơi giao nhau chạy theo vòng xuyến','Hiệu lệnh','regulatory--roundabout'),
 ('R.304','Đường dành cho xe thô sơ','Hiệu lệnh','draw:r304'),
 ('R.305','Đường dành cho người đi bộ','Hiệu lệnh','regulatory--pedestrians-only'),
 ('R.306','Tốc độ tối thiểu cho phép','Hiệu lệnh','information--minimum-speed-60'),
 ('R.307','Hết hạn chế tốc độ tối thiểu','Hiệu lệnh','information--end-of-minimum-speed-60'),
 ('R.308a','Tuyến đường cầu vượt cắt qua','Hiệu lệnh','draw:r308a'),
 ('R.308b','Tuyến đường cầu vượt cắt qua','Hiệu lệnh','draw:r308b'),
 ('R.309','Ấn còi','Hiệu lệnh','regulatory--horn'),
 ('R.310a','Hướng đi phải theo cho xe chở hàng nguy hiểm','Hiệu lệnh','draw:r310a'),
 ('R.310b','Hướng đi phải theo cho xe chở hàng nguy hiểm','Hiệu lệnh','draw:r310b'),
 ('R.403a','Đường dành cho ô tô','Hiệu lệnh','draw:r403a'),
 ('R.403b','Đường dành cho ô tô, xe máy','Hiệu lệnh','draw:r403b'),
 ('R.404a','Hết đoạn đường dành cho ô tô','Hiệu lệnh','draw:r404a'),
 ('R.404b','Hết đoạn đường dành cho ô tô và xe máy','Hiệu lệnh','draw:r404b'),
 ('R.411','Hướng đi trên mỗi làn đường phải theo','Hiệu lệnh','draw:r411'),
 ('R.412a','Làn đường dành cho xe khách','Hiệu lệnh','draw:r412a'),
 ('R.412b','Làn đường dành cho xe con','Hiệu lệnh','draw:r412b'),
 ('R.412c','Làn đường dành cho xe tải','Hiệu lệnh','draw:r412c'),
 ('R.412d','Làn đường dành cho xe mô tô','Hiệu lệnh','draw:r412d'),
 ('R.413a','Kết thúc làn đường dành cho xe khách','Hiệu lệnh','draw:r413a'),
 ('R.413b','Kết thúc làn đường dành cho xe con','Hiệu lệnh','draw:r413b'),
 ('R.413c','Kết thúc làn đường dành cho xe tải','Hiệu lệnh','draw:r413c'),
 ('R.415','Biển gộp làn đường theo phương tiện','Hiệu lệnh','draw:r415'),
 ('R.420','Bắt đầu khu đông dân cư','Hiệu lệnh','information--built-up-area'),
 ('R.421','Hết khu đông dân cư','Hiệu lệnh','information--end-of-built-up-area'),
 ('R.E,9a','Cấm đỗ xe trong khu vực','Hiệu lệnh','draw:re9a'),
 ('R.E,9b','Cấm đỗ xe theo giờ trong khu vực','Hiệu lệnh','draw:re9b'),
 ('R.E,9c','Khu vực đỗ xe','Hiệu lệnh','draw:re9c'),
 ('R.E,9d','Hạn chế tốc độ tối đa trong khu vực','Hiệu lệnh','draw:re9d'),
 ('R.E,10a','Hết cấm đỗ xe trong khu vực','Hiệu lệnh','draw:re10a'),
 ('R.E,10b','Hết cấm đỗ xe theo giờ trong khu vực','Hiệu lệnh','draw:re10b'),
 ('R.E,10c','Hết khu vực đỗ xe','Hiệu lệnh','draw:re10c'),
 ('R.E,10d','Hết hạn chế tốc độ tối đa trong khu vực','Hiệu lệnh','draw:re10d'),
 ('R.E,11a','Báo hiệu có hầm chui','Hiệu lệnh','draw:re11a'),
 ('R.E,11b','Kết thúc hầm chui','Hiệu lệnh','draw:re11b'),
 # Chỉ dẫn I.401-I.449
 ('I.401','Bắt đầu đường ưu tiên','Chỉ dẫn','regulatory--priority-road'),
 ('I.402','Hết đoạn đường ưu tiên','Chỉ dẫn','regulatory--end-of-priority-road'),
 ('I.405a','Đường cụt','Chỉ dẫn','information--dead-end'),
 ('I.405b','Đường cụt','Chỉ dẫn','information--dead-end-left'),
 ('I.406','Được ưu tiên qua đường hẹp','Chỉ dẫn','regulatory--priority-over-oncoming-vehicles'),
 ('I.407a','Đường một chiều','Chỉ dẫn','regulatory--one-way-straight'),
 ('I.407b','Đường một chiều','Chỉ dẫn','regulatory--one-way-right'),
 ('I.408','Nơi đỗ xe','Chỉ dẫn','information--parking'),
 ('I.408a','Nơi đỗ xe một phần trên hè phố','Chỉ dẫn','draw:i408a'),
 ('I.409','Chỗ quay xe','Chỉ dẫn','draw:i409'),
 ('I.410','Khu vực quay xe','Chỉ dẫn','draw:i410'),
 ('I.413a','Đường phía trước có làn đường dành cho ô tô khách','Chỉ dẫn','draw:i413a'),
 ('I.413b','Rẽ ra đường có làn dành cho xe khách','Chỉ dẫn','draw:i413b'),
 ('I.414','Chỉ hướng đường','Chỉ dẫn','draw:i414'),
 ('I.415','Chỉ hướng đi','Chỉ dẫn','draw:i415'),
 ('I.416','Lối đi vòng','Chỉ dẫn','draw:i416'),
 ('I.417','Chỉ hướng đường cho từng loại xe','Chỉ dẫn','draw:i417'),
 ('I.418','Lối đi ở những chỗ cấm rẽ','Chỉ dẫn','draw:i418'),
 ('I.419','Chỉ dẫn địa giới','Chỉ dẫn','draw:i419'),
 ('I.422','Di tích lịch sử','Chỉ dẫn','draw:i422'),
 ('I.423a','Đường người đi bộ sang ngang','Chỉ dẫn','draw:i423a'),
 ('I.423c','Điểm bắt đầu đường đi bộ','Chỉ dẫn','draw:i423c'),
 ('I.424a','Cầu vượt qua đường cho người đi bộ','Chỉ dẫn','draw:i424a'),
 ('I.424b','Cầu vượt qua đường cho người đi bộ','Chỉ dẫn','draw:i424b'),
 ('I.424c','Hầm chui qua đường cho người đi bộ','Chỉ dẫn','draw:i424c'),
 ('I.425','Bệnh viện','Chỉ dẫn','information--hospital'),
 ('I.426','Trạm cấp cứu','Chỉ dẫn','draw:i426'),
 ('I.427a','Trạm sửa chữa','Chỉ dẫn','draw:i427a'),
 ('I.427b','Công trình kiểm soát tải trọng xe','Chỉ dẫn','draw:i427b'),
 ('I.428','Cửa hàng xăng dầu','Chỉ dẫn','information--gas-station'),
 ('I.429','Nơi rửa xe','Chỉ dẫn','draw:i429'),
 ('I.430','Điện thoại','Chỉ dẫn','draw:i430'),
 ('I.431','Trạm dừng nghỉ','Chỉ dẫn','draw:i431'),
 ('I.432','Khách sạn','Chỉ dẫn','draw:i432'),
 ('I.433a','Nơi nghỉ mát','Chỉ dẫn','draw:i433a'),
 ('I.433b','Nơi cắm trại, nhà nghỉ lưu động','Chỉ dẫn','draw:i433b'),
 ('I.433e','Nhà trọ','Chỉ dẫn','draw:i433e'),
 ('I.434a','Bến xe buýt','Chỉ dẫn','information--bus-stop'),
 ('I.434b','Bến xe tải','Chỉ dẫn','draw:i434b'),
 ('I.435','Bến xe điện','Chỉ dẫn','draw:i435'),
 ('I.436','Trạm cảnh sát giao thông','Chỉ dẫn','draw:i436'),
 ('I.437','Đường cao tốc','Chỉ dẫn','draw:i437'),
 ('I.438','Hết đường cao tốc','Chỉ dẫn','draw:i438'),
 ('I.439','Tên cầu','Chỉ dẫn','draw:i439'),
 ('I.440','Đoạn đường thi công','Chỉ dẫn','draw:i440'),
 ('I.441a','Báo hiệu phía trước có công trường thi công','Chỉ dẫn','draw:i441a'),
 ('I.442','Chợ','Chỉ dẫn','draw:i442'),
 ('I.443','Xe kéo rơ-moóc','Chỉ dẫn','draw:i443'),
 ('I.444','Biển chỉ dẫn địa điểm','Chỉ dẫn','draw:i444'),
 ('I.445','Biển mô tả tình trạng đường','Chỉ dẫn','draw:i445'),
 ('I.446','Nơi đỗ xe dành cho người khuyết tật','Chỉ dẫn','draw:i446'),
 ('I.447a','Cầu vượt liên thông','Chỉ dẫn','draw:i447a'),
 ('I.448','Làn đường cứu nạn','Chỉ dẫn','draw:i448'),
 ('I.449','Biển tên đường','Chỉ dẫn','draw:i449'),
 # Biển phụ S.501-S.510
 ('S.501','Phạm vi tác dụng của biển','Biển phụ','draw:s501'),
 ('S.502','Khoảng cách đến đối tượng báo hiệu','Biển phụ','draw:s502'),
 ('S.503a','Hướng tác dụng của biển','Biển phụ','draw:s503a'),
 ('S.503b','Hướng tác dụng của biển','Biển phụ','draw:s503b'),
 ('S.503c','Hướng tác dụng của biển','Biển phụ','draw:s503c'),
 ('S.503d','Hướng tác dụng của biển','Biển phụ','draw:s503d'),
 ('S.503e','Hướng tác dụng của biển','Biển phụ','draw:s503e'),
 ('S.503f','Hướng tác dụng của biển','Biển phụ','draw:s503f'),
 ('S.504','Làn đường','Biển phụ','draw:s504'),
 ('S.505a','Loại xe','Biển phụ','draw:s505a'),
 ('S.505b','Loại xe hạn chế qua cầu','Biển phụ','draw:s505b'),
 ('S.505c','Tải trọng trục hạn chế qua cầu','Biển phụ','draw:s505c'),
 ('S.506a','Hướng đường ưu tiên','Biển phụ','draw:s506a'),
 ('S.506b','Hướng đường ưu tiên','Biển phụ','draw:s506b'),
 ('S.507','Hướng rẽ','Biển phụ','draw:s507'),
 ('S.508a','Biển cấm theo giờ','Biển phụ','draw:s508a'),
 ('S.508b','Biển cấm theo giờ','Biển phụ','draw:s508b'),
 ('S.509a','Thuyết minh biển chính','Biển phụ','draw:s509a'),
 ('S.509b','Thuyết minh biển chính','Biển phụ','draw:s509b'),
 ('S.510','Chú ý đường trơn có băng tuyết','Biển phụ','draw:s510'),
 # Cao tốc IE.450-IE.474
 ('IE.450a','Khoảng cách đến nút giao với đường dẫn vào cao tốc','Cao tốc','draw:ie450a'),
 ('IE.450b','Nút giao với đường dẫn vào cao tốc','Cao tốc','draw:ie450b'),
 ('IE.451a','Khoảng cách đến lối vào cao tốc','Cao tốc','draw:ie451a'),
 ('IE.451b','Lối vào cao tốc','Cao tốc','draw:ie451b'),
 ('IE.452','Bắt đầu đường cao tốc','Cao tốc','draw:ie452'),
 ('IE.453a','Khoảng cách đến điểm kết thúc cao tốc','Cao tốc','draw:ie453a'),
 ('IE.453b','Kết thúc đường cao tốc','Cao tốc','draw:ie453b'),
 ('IE.454','Khoảng cách đến lối ra phía trước','Cao tốc','draw:ie454'),
 ('IE.455a','Khoảng cách đến các lối ra tiếp theo','Cao tốc','draw:ie455a'),
 ('IE.456a','Khoảng cách đến trạm dừng nghỉ','Cao tốc','draw:ie456a'),
 ('IE.456b','Hướng rẽ vào trạm dừng nghỉ','Cao tốc','draw:ie456b'),
 ('IE.457a','Nơi đỗ xe trong trạm dừng nghỉ','Cao tốc','draw:ie457a'),
 ('IE.458','Khoảng cách đến trạm dừng nghỉ tiếp theo','Cao tốc','draw:ie458'),
 ('IE.459a','Khoảng cách đến khu tham quan, du lịch','Cao tốc','draw:ie459a'),
 ('IE.460','Cột lý trình kilômét','Cao tốc','draw:ie460'),
 ('IE.461a','Khoảng cách đến khu dịch vụ công cộng, giải trí','Cao tốc','draw:ie461a'),
 ('IE.461d','Hướng rẽ vào khu giải trí','Cao tốc','draw:ie461d'),
 ('IE.462','Tần số trên sóng radio','Cao tốc','draw:ie462'),
 ('IE.463a','Khoảng cách đến trạm kiểm tra tải trọng xe','Cao tốc','draw:ie463a'),
 ('IE.464a','Địa điểm và phương hướng','Cao tốc','draw:ie464a'),
 ('IE.464b','Địa điểm và phương hướng','Cao tốc','draw:ie464b'),
 ('IE.465a','Địa điểm và khoảng cách','Cao tốc','draw:ie465a'),
 ('IE.466','Sơ đồ lối ra một chiều','Cao tốc','draw:ie466'),
 ('IE.467a','Khoảng cách đến vị trí nhập làn','Cao tốc','draw:ie467a'),
 ('IE.467b','Vị trí nhập làn','Cao tốc','draw:ie467b'),
 ('IE.468a','Chướng ngại vật phía trước','Cao tốc','draw:ie468a'),
 ('IE.468b','Chướng ngại vật phía trước','Cao tốc','draw:ie468b'),
 ('IE.468c','Chướng ngại vật phía trước','Cao tốc','draw:ie468c'),
 ('IE.469a','Hướng rẽ','Cao tốc','draw:ie469a'),
 ('IE.469b','Hướng rẽ','Cao tốc','draw:ie469b'),
 ('IE.470','Số điện thoại khẩn cấp','Cao tốc','draw:ie470'),
 ('IE.471','Giữ khoảng cách lái xe an toàn','Cao tốc','draw:ie471'),
 ('IE.472a','Khoảng cách đến trạm thu phí','Cao tốc','draw:ie472a'),
 ('IE.472b','Trạm thu phí','Cao tốc','draw:ie472b'),
 ('IE.472c','Thu phí không dừng','Cao tốc','draw:ie472c'),
 ('IE.472e','Thu phí','Cao tốc','draw:ie472e'),
 ('IE.473','Giảm tốc độ','Cao tốc','draw:ie473'),
 ('IE.474','Lối ra','Cao tốc','draw:ie474'),
 ('DP.127','Hết tốc độ tối đa theo biển ghép','Biển cấm','draw:dp127'),
 ('I.405c','Đường cụt','Chỉ dẫn','draw:i405c'),
 ('I.407c','Đường một chiều','Chỉ dẫn','draw:i407c'),
 ('I.413c','Đường có làn dành cho ô tô khách','Chỉ dẫn','draw:i413c'),
 ('I.414a','Chỉ hướng đường','Chỉ dẫn','draw:i414a'),
 ('I.414b','Chỉ hướng đường','Chỉ dẫn','draw:i414b'),
 ('I.414c','Chỉ hướng đường','Chỉ dẫn','draw:i414c'),
 ('I.414d','Chỉ hướng đường','Chỉ dẫn','draw:i414d'),
 ('I.417a','Chỉ hướng đường cho từng loại xe','Chỉ dẫn','draw:i417a'),
 ('I.417b','Chỉ hướng đường cho từng loại xe','Chỉ dẫn','draw:i417b'),
 ('I.417c','Chỉ hướng đường cho từng loại xe','Chỉ dẫn','draw:i417c'),
 ('I.419a','Chỉ dẫn địa giới','Chỉ dẫn','draw:i419a'),
 ('I.419b','Chỉ dẫn địa giới','Chỉ dẫn','draw:i419b'),
 ('I.422a','Di tích lịch sử','Chỉ dẫn','draw:i422a'),
 ('I.422b','Di tích lịch sử','Chỉ dẫn','draw:i422b'),
 ('I.423b','Vị trí người đi bộ sang ngang','Chỉ dẫn','draw:i423b'),
 ('I.424d','Hầm chui qua đường cho người đi bộ','Chỉ dẫn','draw:i424d'),
 ('I.428a','Cửa hàng xăng dầu','Chỉ dẫn','draw:i428a'),
 ('I.428b','Cửa hàng xăng dầu','Chỉ dẫn','draw:i428b'),
 ('I.428c','Cửa hàng xăng dầu','Chỉ dẫn','draw:i428c'),
 ('I.433c','Nơi cắm trại, nhà nghỉ lưu động','Chỉ dẫn','draw:i433c'),
 ('I.433d','Nơi cắm trại, nhà nghỉ lưu động','Chỉ dẫn','draw:i433d'),
 ('I.441b','Báo hiệu phía trước có công trường thi công','Chỉ dẫn','draw:i441b'),
 ('I.441c','Báo hiệu phía trước có công trường thi công','Chỉ dẫn','draw:i441c'),
 ('I.444a','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444a'),
 ('I.444b','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444b'),
 ('I.444c','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444c'),
 ('I.444d','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444d'),
 ('I.444e','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444e'),
 ('I.444f','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444f'),
 ('I.444g','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444g'),
 ('I.444h','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444h'),
 ('I.444i','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444i'),
 ('I.444j','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444j'),
 ('I.444k','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444k'),
 ('I.444l','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444l'),
 ('I.444m','Biển báo chỉ dẫn địa điểm','Chỉ dẫn','draw:i444m'),
 ('I.445a','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445a'),
 ('I.445b','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445b'),
 ('I.445c','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445c'),
 ('I.445d','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445d'),
 ('I.445e','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445e'),
 ('I.445f','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445f'),
 ('I.445g','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445g'),
 ('I.445h','Biển báo kiểu mô tả tình trạng đường','Chỉ dẫn','draw:i445h'),
 ('I.447b','Cầu vượt liên thông','Chỉ dẫn','draw:i447b'),
 ('I.447c','Cầu vượt liên thông','Chỉ dẫn','draw:i447c'),
 ('I.447d','Cầu vượt liên thông','Chỉ dẫn','draw:i447d'),
 ('P.103c','Cấm xe ô tô rẽ trái','Biển cấm','draw:p103c'),
 ('P.111b','Cấm xe ba bánh có động cơ','Biển cấm','draw:p111b'),
 ('P.111c','Cấm xe ba bánh có động cơ','Biển cấm','draw:p111c'),
 ('P.111d','Cấm xe ba bánh không có động cơ','Biển cấm','draw:p111d'),
 ('P.124d','Cấm rẽ phải và quay đầu xe','Biển cấm','draw:p124d'),
 ('P.124e','Cấm ô tô rẽ trái và quay đầu xe','Biển cấm','draw:p124e'),
 ('P.124f','Cấm ô tô rẽ phải và quay đầu xe','Biển cấm','draw:p124f'),
 ('P.127c','Tốc độ tối đa theo phương tiện, làn đường','Biển cấm','draw:p127c'),
 ('P.131c','Cấm đỗ xe ngày chẵn','Biển cấm','draw:p131c'),
 ('R.301e','Hướng đi phải theo','Hiệu lệnh','draw:r301e'),
 ('R.310c','Hướng đi phải theo cho xe chở hàng nguy hiểm','Hiệu lệnh','draw:r310c'),
 ('R.403c','Đường dành cho xe buýt','Hiệu lệnh','draw:r403c'),
 ('R.403d','Đường dành cho xe ô tô con','Hiệu lệnh','draw:r403d'),
 ('R.403e','Đường dành cho xe máy','Hiệu lệnh','draw:r403e'),
 ('R.403f','Đường dành cho xe máy và xe đạp','Hiệu lệnh','draw:r403f'),
 ('R.404c','Hết đoạn đường dành cho xe buýt','Hiệu lệnh','draw:r404c'),
 ('R.404d','Hết đoạn đường dành cho xe ô tô con','Hiệu lệnh','draw:r404d'),
 ('R.404e','Hết đoạn đường dành cho xe máy','Hiệu lệnh','draw:r404e'),
 ('R.404f','Hết đoạn đường dành cho xe máy và xe đạp','Hiệu lệnh','draw:r404f'),
 ('R.412e','Làn đường dành cho xe buýt','Hiệu lệnh','draw:r412e'),
 ('R.412f','Làn đường dành cho xe ô tô','Hiệu lệnh','draw:r412f'),
 ('R.412g','Làn đường dành cho xe máy và xe đạp','Hiệu lệnh','draw:r412g'),
 ('R.412h','Làn đường dành cho xe đạp','Hiệu lệnh','draw:r412h'),
 ('R.412i','Kết thúc làn đường dành cho xe ô tô khách','Hiệu lệnh','draw:r412i'),
 ('R.412j','Kết thúc làn đường dành cho xe ô tô con','Hiệu lệnh','draw:r412j'),
 ('R.412k','Kết thúc làn đường dành cho xe ô tô tải','Hiệu lệnh','draw:r412k'),
 ('R.412l','Kết thúc làn đường dành cho xe máy','Hiệu lệnh','draw:r412l'),
 ('R.412m','Kết thúc làn đường dành cho xe buýt','Hiệu lệnh','draw:r412m'),
 ('R.412n','Kết thúc làn đường dành cho xe ô tô','Hiệu lệnh','draw:r412n'),
 ('R.412o','Kết thúc làn đường dành cho xe máy và xe đạp','Hiệu lệnh','draw:r412o'),
 ('R.412p','Kết thúc làn đường dành cho xe đạp','Hiệu lệnh','draw:r412p'),
 ('S.503','Hướng tác dụng của biển','Biển phụ','draw:s503'),
 ('S.505','Thời gian chịu hiệu lực','Biển phụ','draw:s505'),
 ('S.506','Ghi chú bổ sung','Biển phụ','draw:s506'),
 ('W.202b','Nhiều chỗ ngoặt nguy hiểm liên tiếp','Cảnh báo','draw:w202b'),
 ('W.205d','Đường giao nhau','Cảnh báo','draw:w205d'),
 ('W.205e','Đường giao nhau','Cảnh báo','draw:w205e'),
 ('W.207d','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207d'),
 ('W.207e','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207e'),
 ('W.207f','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207f'),
 ('W.207g','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207g'),
 ('W.207h','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207h'),
 ('W.207i','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207i'),
 ('W.207j','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207j'),
 ('W.207k','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207k'),
 ('W.207l','Giao nhau với đường không ưu tiên','Cảnh báo','draw:w207l'),
 ('W.215c','Kè, vực sâu bên trái/bên phải','Cảnh báo','draw:w215c'),
 ('W.216b','Đường ngầm có nguy cơ lũ quét','Cảnh báo','draw:w216b'),
 ('W.223b','Vách núi nguy hiểm','Cảnh báo','draw:w223b'),
 ('W.228b','Đá lở','Cảnh báo','draw:w228b'),
 ('W.243b','Đường sắt giao không vuông góc với đường bộ','Cảnh báo','draw:w243b'),
 ('W.243c','Đường sắt giao không vuông góc với đường bộ','Cảnh báo','draw:w243c'),
 ('W.245b','Đi chậm','Cảnh báo','draw:w245b'),
]

def vn_icon_code(vn_code, icon):
    if icon.startswith('draw:'):
        return 'vn--' + vn_code.lower().replace('.', '').replace(',', '')
    return icon

def write_vn_icons():
    n = 0
    for vn_code, name, group, icon in VN_CATALOG:
        if icon.startswith('draw:'):
            body = VN_DRAW[icon[5:]]()
            fn = vn_icon_code(vn_code, icon) + '--g1.svg'
            with open(os.path.join(SIGN_DIR, fn), 'w', encoding='utf-8') as fh:
                fh.write(svg_wrap(body))
            n += 1
    print(f'wrote {n} VN-only icons, catalog {len(VN_CATALOG)} signs')

# ---------------------------------------------------------------- main
def main():
    files = sorted(f for f in os.listdir(SIGN_DIR) if f.endswith('.svg') and not f.startswith('vn--'))
    cache = {}
    for fn in files:
        code = re.sub(r'--g\d+\.svg$', '', fn)
        if code not in cache:
            cache[code] = svg_wrap(choose(code))
        with open(os.path.join(SIGN_DIR, fn), 'w', encoding='utf-8') as fh:
            fh.write(cache[code])
    print(f'overwritten {len(files)} files, {len(cache)} codes')
    write_vn_icons()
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
