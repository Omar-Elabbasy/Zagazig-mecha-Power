#!/usr/bin/env python3
"""يولّد data/quizzes.json للمادة التجريبية ويتحقق من كل إجابة بحساب مستقل.
المصدر: Sheet 7 Solution.pdf (الديناميكا الحرارية 1، فولدر Solved Sheets).
الإجابة الصح = إجابة الشيت، ومتأكد منها بإعادة الحساب هنا. الاختيارات الغلط = أخطاء حساب شائعة بتتحسب بنفس الأرقام.
"""
import json, sys
from math import log
cp, cv, R = 1.005, 0.718, 0.287
SRC = 'Sheet 7 Solution.pdf'
FID = '19O3YgDcqEuwiMqNhJ4Zy6iIAq4or1V3P'
FOLDER = '1GzhVAAi6cReeJSe873pRew2GNbq5XRhm'
Q = []
def add(num, text, unit, correct, sheet, wrong, steps, dp=2):
    # التحقق: الحساب المستقل لازم يطابق الشيت (نفس عدد الأرقام العشرية المطبوعة)
    assert abs(correct - sheet) <= max(0.006, abs(sheet) * 0.01), (num, correct, sheet)
    opts = [(correct, True)] + [(w, False) for w in wrong]
    vals = [round(v, 4) for v, _ in opts]
    assert len(set(vals)) == len(vals), ('duplicate options', num)
    Q.append(dict(num=num, text=text, unit=unit, sheet=sheet, dp=dp, options=[dict(v=(sheet if ok else v), ok=ok) for v, ok in opts], steps=steps))

# --- 1
r = (1.05 / 6.3) ** (0.3 / 1.3)
c = cp * log(r) - R * log(1.05 / 6.3)
add(1, "Calculate the change of entropy of 1 kg of air expanding polytropically in a cylinder behind a piston from 6.3 bar and 550 ℃ to 1.05 bar. The index of expansion is 1.3.",
    'kJ/K', c, 0.1,
    [cp * log(r) + R * log(1.05 / 6.3), cp * log(r), cv * log(r) - R * log(1.05 / 6.3)],
    ["T2/T1 = (P2/P1)^((n-1)/n) = (1.05/6.3)^(0.3/1.3) = 0.66", "S2 - S1 = m·cp·ln(T2/T1) - m·R·ln(P2/P1) = 1.005·ln(0.66) - 0.287·ln(1.05/6.3)"], dp=2)
# --- 2
m = 1.05e5 * 0.02 / (287 * 288); T2 = 4.2 / 1.05 * 288
qn = m * cv * (T2 - 288) + m * cp * (288 - T2)
add(2, "Air at 15 ℃ and 1.05 bar occupies 0.02 m³. The air is heated at constant volume until the pressure is 4.2 bar, and then cooled at constant pressure back to the original temperature. Calculate the net heat flow to or from the air.",
    'kJ', qn, -6.3,
    [-qn, m * cv * (591) + m * cp * (-591), m * cp * (T2 - 288)],
    ["m = P1·V1/(R·T1) = 25.4×10⁻³ kg", "T2 = (P2/P1)·T1 = 1152 K", "Q_net = m·cv·(T2 - T1) + m·cp·(T3 - T2)"], dp=1)
# --- 3
T1 = 533
q12 = R * T1 * log(2); q23 = cp * (T1 / 2 - T1)
add(3, "1 kg of air is allowed to expand reversibly in a cylinder behind a piston in such a way that the temperature remains constant at 260 ℃ while the volume is doubled. The piston then moved in, and heat is rejected by the air reversibly at constant pressure until the volume is the same as it was initially. Calculate the net heat flow.",
    'kJ', q12 + q23, -161.8,
    [q12, q23, -(q12 + q23)],
    ["T3 = (V3/V2)·T2 = 266.5 K", "Q_net = m·R·T1·ln(V2/V1) + m·cp·(T3 - T2)"], dp=1)
# --- 4
tot = 5 * 4.2 * log(373 / 300) + 5 * 2260 / 373 + 5 * (8.314 / 18) * (3.5 * log(673 / 373) + 1.2 * 300 + 0.07 * (673 ** 2 - 373 ** 2)) * 1e-3
a = 5 * 4.2 * log(373 / 300); b = 5 * 2260 / 373; s = tot - a - b
add(4, "Find the entropy change of steam generated at 400 ℃ from 5 kg of water at 27 ℃ and atmospheric pressure. Take the specific heat of water to be 4.2 kJ/kg·K, heat of vaporization at 100 ℃ as 2260 kJ/kg, and specific heat of steam given by cp = R(3.5 + 1.2T + 0.14T²) × 10⁻³.",
    'kJ/K', tot, 86.44,
    [56.15, 34.86, 81.87],
    ["Water 27→100 ℃: 5·4.2·ln(373/300) = 4.57", "Phase change: m·hfg/Tsat = 5·2260/373 = 30.29", "Steam 100→400 ℃: 51.58", "المجموع = 86.44"])
# --- 5
c5 = -(8.314 / 32) * log(375 / 125)
add(5, "Oxygen is compressed reversibly and isothermally from 125 kPa and 27 ℃ to a final pressure of 375 kPa. Determine change in entropy of gas?",
    'kJ/kg·K', c5, -0.29,
    [-c5, -8.314 * log(375 / 125), -(8.314 / 32) * log(375 - 125)],
    ["R = R̄/M = 8.314/32 = 0.26 kJ/kg·K", "s2 - s1 = cp·ln(T2/T1) - R·ln(P2/P1), و T ثابتة فالحد الأول = 0"])
# --- 6
db = 0.393 * log(298 / 423); dw = 0.393 * 125 / 298
add(6, "Determine the change in entropy of universe if a copper block of 1 kg at 150 ℃ is placed in a sea water at 25 ℃. Take heat capacity of copper as 0.393 kJ/kg·K.",
    'kJ/K', db + dw, 0.0272,
    [dw, db, dw - db],
    ["ΔS_block = m·cp·ln(T2/T1) = 0.393·ln(298/423) = -0.1377", "Q_rejected = m·cp·(150 - 25) = 49.13 kJ، ΔS_sea = Q/T = 49.13/298 = 0.1649", "ΔS_universe = ΔS_block + ΔS_sea"], dp=4)
# --- 7
c7 = (1 - 300 / 1800) * 5 - 2
add(7, "Determine the rate of power loss due to irreversibility in a heat engine operating between temperatures of 1800 K and 300 K. The engine delivers 2 MW of power when heat is added at the rate of 5 MW.",
    'MW', c7, 2.17,
    [(1 - 300 / 1800) * 5, 5 - 2, 5 * 300 / 1800],
    ["η_carnot = 1 - TL/TH = 1 - 300/1800 = 83.33%", "W_rev = η·Q_in = 4.17 MW", "W_loss = W_rev - W_irrev = 4.17 - 2"])

def fmt(v, dp):
    return f"{v:.{dp}f}"
for q in Q:
    dp = q['dp']
    for o in q['options']:
        o['t'] = fmt(o['v'], dp)
    ts = [o['t'] for o in q['options']]
    assert len(set(ts)) == len(ts), ('rounded duplicate', q['num'], ts)
    q['answer'] = q['options'][0]['t']
    for o in q['options']: o.pop('v')
    q.pop('dp')
out = dict(course='aldynamyka-alhraryh-1', source=dict(file=SRC, fileId=FID, folderId=FOLDER), questions=Q)
json.dump(out, open('data/quizzes.json', 'w'), ensure_ascii=False, indent=1)
for q in Q: print(q['num'], q['answer'], [o['t'] for o in q['options']])
