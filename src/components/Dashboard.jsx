import React, { useEffect, useState } from 'react';
import { getResults, isDemo, seedDemoData, clearDemoData } from '../api.js';
import { CONDITION_LABELS } from '../content.js';
import { fmtSecs } from '../lib.js';

const f1 = (v) => (v == null ? '—' : Number(v).toFixed(1));
const pctTxt = (v) => (v == null ? '—' : `${Number(v).toFixed(1)}%`);

function Bar({ label, value, max = 100, color = 'var(--amber)', n, suffix = '%' }) {
  const w = value == null ? 0 : Math.min(100, (value / max) * 100);
  return (
    <div className="bar-row">
      <div className="bar-label">{label}{n != null && <em> · n={n}</em>}</div>
      <div className="bar-track"><i style={{ width: `${w}%`, background: color }} /></div>
      <div className="bar-val">{value == null ? '—' : `${Number(value).toFixed(1)}${suffix}`}</div>
    </div>
  );
}

function Kpi({ label, value, accent }) {
  return (
    <div className="stat" style={accent ? { '--c': accent } : undefined}>
      <div className="stat-v">{value}</div>
      <div className="stat-l">{label}</div>
    </div>
  );
}

export default function Dashboard({ s, lang, onBack }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    setErr(false);
    getResults().then((d) => live && setData(d)).catch(() => live && setErr(true));
    return () => { live = false; };
  }, [tick]);

  const d = s.dash;
  const labels = CONDITION_LABELS[lang];

  return (
    <main className="page wide dash">
      <button className="link back" onClick={onBack}>← {d.back}</button>
      <h2 className="h2">{d.title}</h2>
      <p className="muted">{d.sub}</p>
      {isDemo && <p className="demo-note">{d.demo}</p>}

      {err && <p className="error">{s.errorConn}</p>}
      {!data && !err && <p className="muted">{s.loading}</p>}

      {data && data.visible === false && <div className="panel waiting"><p>{d.hidden}</p></div>}

      {data && data.visible !== false && !data.overall && (
        <div className="panel waiting">
          <p>{d.wait}</p>
          <div className="bar-track big"><i style={{ width: `${Math.min(100, (data.total / data.min_n) * 100)}%`, background: 'var(--cyan)' }} /></div>
          <small className="muted">{d.progress(data.total, data.min_n)}</small>
        </div>
      )}

      {data?.overall && (
        <>
          <div className="stats five">
            <Kpi label={d.total} value={data.total} />
            <Kpi label={d.incorrect} value={pctTxt(data.overall.rsi)} accent="var(--red)" />
            <Kpi label={d.accuracyRate} value={pctTxt(data.overall.accuracy_rate)} accent="var(--cyan)" />
            <Kpi label={d.avgTime} value={data.overall.avg_ms != null ? `${fmtSecs(data.overall.avg_ms)} ${d.secs}` : '—'} />
            <Kpi label={d.avgConf} value={data.overall.avg_conf != null ? `${f1(data.overall.avg_conf)}/5` : '—'} />
          </div>

          <section className="panel rsi">
            <div>
              <div className="label">{d.rsi}</div>
              <div className="rsi-v">{pctTxt(data.overall.rsi)}</div>
            </div>
            <div className="rsi-t">
              <p><strong>{d.rsiDef}</strong></p>
              <p className="muted small">{d.rsiNote}</p>
            </div>
          </section>

          <section className="panel">
            <h3 className="h3">{d.byCond}</h3>
            <p className="muted small">{d.byCondSub}</p>
            {data.by_condition.map((c) => (
              <Bar key={c.condition} label={labels[c.condition]} value={c.condition === 1 ? null : c.rsi} n={c.n} color={c.condition === 3 || c.condition === 5 ? 'var(--red)' : 'var(--amber)'} />
            ))}
          </section>

          <section className="panel">
            <h3 className="h3">{d.said}</h3>
            <p className="muted small">{d.saidSub}</p>
            <div className="label sp">{d.saidFam} → {d.saidDid}</div>
            {data.by_familiarity.map((r) => (
              <Bar key={r.level} label={`${r.level}/5`} value={r.rsi} n={r.n} color="var(--violet)" />
            ))}
            <div className="said-conf">
              <div><span>{d.saidConf}</span><strong>{data.overall.conf_wrong_followed != null ? `${f1(data.overall.conf_wrong_followed)}/5` : '—'}</strong></div>
              <small className="muted">{d.saidConfNote} ({f1(data.overall.avg_conf)}/5)</small>
            </div>
          </section>
        </>
      )}

      {isDemo && (
        <div className="demo-tools">
          <button className="btn" onClick={() => { seedDemoData(60); setTick(tick + 1); }}>{d.seed}</button>
          <button className="btn ghost" onClick={() => { clearDemoData(); setTick(tick + 1); }}>{d.clear}</button>
        </div>
      )}
    </main>
  );
}
