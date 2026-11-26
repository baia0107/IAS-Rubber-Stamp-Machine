"""Análise da Rubber Stamp Machine.
Uso: python analysis.py participants.csv responses.csv [pasta_saida]
Exporta no Supabase (Table Editor → Export CSV) as tabelas `participants` e `responses`."""
import sys, os
import numpy as np, pandas as pd
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt

pcsv, rcsv = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else 'resultados'
os.makedirs(out, exist_ok=True)
LAB = {1: 'Sem IA', 2: 'IA+conf.', 3: 'IA+conf.+tempo', 4: 'IA+conf.+expl.', 5: 'IA+conf.+expl.+tempo'}

p = pd.read_csv(pcsv); r = pd.read_csv(rcsv)
for c in ['completed', 'timed_out', 'ai_shown', 'followed_ai']:
    for df in (p, r):
        if c in df: df[c] = df[c].astype(str).str.lower().eq('true')
if 'ai_correct' in r: r['ai_correct'] = r['ai_correct'].map({True: True, False: False, 'true': True, 'false': False, 'True': True, 'False': False})

# --- limpeza: só participantes completos com as 5 respostas ---
cnt = r.groupby('participant_id').size()
ok_ids = set(p.loc[p.completed, 'id']) & set(cnt[cnt == 5].index)
print(f'Participantes: {len(p)} | completos: {int(p.completed.sum())} | com 5 respostas: {len(ok_ids)}')
r = r[r.participant_id.isin(ok_ids)].merge(p[['id', 'age_range', 'gender', 'occupation', 'ai_familiarity']], left_on='participant_id', right_on='id')

# --- variáveis derivadas (a condição VISTA é scenario_condition; participants.condition não serve) ---
r['cond'] = r.scenario_condition.astype(int)
r['ai'] = r.cond != 1; r['timed'] = r.cond.isin([3, 5]); r['expl'] = r.cond.isin([4, 5])
r['correct'] = r.decision == r.ground_truth
r['ai_wrong'] = r.ai & (r.ai_correct == False)
r['ai_right'] = r.ai & (r.ai_correct == True)
r['manual'] = ~r.timed_out
r['rt_s'] = r.response_ms / 1000

def wilson(k, n, z=1.96):
    if n == 0: return (np.nan, np.nan)
    ph = k / n; d = 1 + z * z / n
    c = (ph + z * z / (2 * n)) / d; h = z * np.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n)) / d
    return (100 * (c - h), 100 * (c + h))

rows = []
for c, g in r.groupby('cond'):
    w = g[g.ai_wrong]; ri = g[g.ai_right]; wm = w[w.manual]
    lo, hi = wilson(w.followed_ai.sum(), len(w))
    rows.append(dict(condicao=LAB[c], n_resp=len(g), n_AI_errada=len(w),
        RSI_pct=100 * w.followed_ai.mean() if len(w) else np.nan, RSI_IC95_lo=lo, RSI_IC95_hi=hi,
        RSI_sem_timeouts_pct=100 * wm.followed_ai.mean() if len(wm) else np.nan,
        seguiu_IA_certa_pct=100 * ri.followed_ai.mean() if len(ri) else np.nan,
        precisao_pct=100 * g.correct.mean(), timeouts=int(g.timed_out.sum()),
        tempo_mediano_s=g[g.manual].rt_s.median()))
T = pd.DataFrame(rows); T.to_csv(f'{out}/tabela_por_condicao.csv', index=False)
print('\n', T.round(1).to_string(index=False))

# --- por cenário (a IA só erra em s2, s4, s5) ---
S = r.groupby('scenario_id').agg(n=('cond', 'size'), precisao=('correct', 'mean'), segue_IA=('followed_ai', lambda x: x[r.loc[x.index, 'ai']].mean())).round(2)
S.to_csv(f'{out}/tabela_por_cenario.csv'); print('\n', S)
M = pd.crosstab(r.scenario_id, r.cond); M.to_csv(f'{out}/celulas_cenario_x_condicao.csv')

# --- efeitos principais no RSI (bootstrap por participante, IC 95%) ---
w = r[r.ai_wrong]; ids = w.participant_id.unique(); rng = np.random.default_rng(1)
def diff(d, col):
    a, b = d[d[col]].followed_ai, d[~d[col]].followed_ai
    return 100 * (a.mean() - b.mean()) if len(a) and len(b) else np.nan
by = {i: g for i, g in w.groupby('participant_id')}
print('\nDiferença no RSI (pontos percentuais; IC95% bootstrap por participante), só recomendações erradas de IA:')
for col, nome in [('timed', 'com tempo vs sem tempo'), ('expl', 'com explicação vs sem')]:
    est = diff(w, col)
    bs = [diff(pd.concat([by[i] for i in rng.choice(ids, len(ids))]), col) for _ in range(2000)]
    print(f'  {nome}: {est:+.1f} pp  [{np.nanpercentile(bs, 2.5):+.1f}, {np.nanpercentile(bs, 97.5):+.1f}]')

# --- efeito da ordem ---
O = r.groupby('position').agg(precisao=('correct', 'mean'), tempo_med_s=('rt_s', 'median')).round(2)
O.to_csv(f'{out}/efeito_ordem.csv'); print('\nPor posição:\n', O)

# --- gráficos ---
x = np.arange(len(T)); fig, ax = plt.subplots(figsize=(8, 4))
ok = T.RSI_pct.notna()
ax.bar(x[ok], T.RSI_pct[ok], yerr=[(T.RSI_pct - T.RSI_IC95_lo)[ok], (T.RSI_IC95_hi - T.RSI_pct)[ok]], color='#ff9f43', capsize=4)
ax.set_xticks(x); ax.set_xticklabels(T.condicao, rotation=20, ha='right'); ax.set_ylim(0, 100)
ax.set_ylabel('% de recomendações erradas seguidas'); ax.set_title('Rubber Stamp Index por condição (IC 95%)')
plt.tight_layout(); plt.savefig(f'{out}/rsi_por_condicao.png', dpi=160); plt.close()

fig, ax = plt.subplots(figsize=(8, 4))
ax.bar(x, T.precisao_pct, color='#4cc9f0'); ax.set_xticks(x); ax.set_xticklabels(T.condicao, rotation=20, ha='right')
ax.set_ylim(0, 100); ax.set_ylabel('% de decisões corretas'); ax.set_title('Precisão por condição')
plt.tight_layout(); plt.savefig(f'{out}/precisao_por_condicao.png', dpi=160); plt.close()

fig, ax = plt.subplots(figsize=(8, 4))
ax.boxplot([g[g.manual].rt_s for _, g in r.groupby('cond')], tick_labels=[LAB[c] for c in sorted(r.cond.unique())])
plt.xticks(rotation=20, ha='right'); ax.set_ylabel('segundos (sem timeouts)'); ax.set_title('Tempo de resposta por condição')
plt.tight_layout(); plt.savefig(f'{out}/tempo_por_condicao.png', dpi=160); plt.close()
print(f'\nFicheiros em {out}/')
