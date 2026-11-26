"""Converte os dados do modo demo (localStorage 'rsm_demo_db') em participants.csv e responses.csv,
no mesmo formato do export do Supabase, para usar com analysis.py.
Uso: python demo_to_csv.py demo_db.json"""
import sys, json
import pandas as pd

d = json.load(open(sys.argv[1], encoding='utf-8'))
P = [dict(id=i, **p) for i, p in d['participants'].items() if not i.startswith('demo-')]  # ignora dados do botão "Generate sample data"
real = {p['id'] for p in P}
R = [dict(r) for r in d['responses'] if r['participant_id'] in real]
for r in R:
    r['evidence_seen'] = json.dumps(r.get('evidence_seen', []))
pd.DataFrame(P).to_csv('participants.csv', index=False)
pd.DataFrame(R).to_csv('responses.csv', index=False)
print(f'{len(P)} participantes, {len(R)} respostas -> participants.csv, responses.csv')
