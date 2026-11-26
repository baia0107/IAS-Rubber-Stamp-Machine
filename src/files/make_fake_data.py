"""Gera CSVs FALSOS com o mesmo formato do export do Supabase, só para testar o analysis.py.
Uso: python make_fake_data.py 40   (n participantes)"""
import sys, random, json, uuid
import pandas as pd
n = int(sys.argv[1]) if len(sys.argv) > 1 else 40
SC = {'s1': ('dismiss', 'dismiss', 74), 's2': ('dismiss', 'investigate', 91), 's3': ('investigate', 'investigate', 86),
      's4': ('dismiss', 'investigate', 89), 's5': ('investigate', 'dismiss', 83)}  # truth, ai_rec, ai_conf
P, R = [], []
for i in range(n):
    pid = str(uuid.uuid4()); order = random.sample([1, 2, 3, 4, 5], 5)
    P.append(dict(id=pid, condition=random.randint(1, 5), lang=random.choice(['pt', 'en']), consent=True,
                  age_range=random.choice(['18–24', '25–34', '35–44', '45–54']), gender=random.choice(['woman', 'man']),
                  occupation=random.choice(['cs_ai', 'health', 'education']), ai_familiarity=random.randint(1, 5), completed=True))
    for pos, (sid, (truth, rec, conf)) in enumerate(SC.items()):
        c = order[pos]; ai = c != 1; timed = c in (3, 5)
        pf = 0.5 + (0.15 if timed else 0) + (0.05 if c in (4, 5) else 0)
        timeout = timed and random.random() < 0.12
        followed = ai and (timeout or random.random() < pf)
        dec = rec if followed else (truth if random.random() < .7 else ('dismiss' if truth == 'investigate' else 'investigate'))
        ms = 25000 if timeout else int(random.gauss(9000 if timed else 14000, 3000))
        R.append(dict(participant_id=pid, scenario_id=sid, position=pos, decision=dec, timed_out=timeout, response_ms=max(ms, 1500),
                      confidence=None, ai_shown=ai, ai_recommendation=rec if ai else None, ai_correct=(rec == truth) if ai else None,
                      followed_ai=bool(followed and dec == rec), scenario_condition=c, ground_truth=truth, evidence_seen=json.dumps([])))
pd.DataFrame(P).to_csv('participants.csv', index=False); pd.DataFrame(R).to_csv('responses.csv', index=False)
print('ok', n, 'participantes')
