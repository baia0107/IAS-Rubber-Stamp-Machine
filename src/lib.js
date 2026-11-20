export const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

// Personal results from the answers array of one participant.
export function summarize(answers) {
  const decided = answers.filter((a) => !a.timedOut && a.decision);
  const aiShown = answers.filter((a) => a.aiShown);
  const wrongShown = aiShown.filter((a) => a.aiCorrect === false);
  return {
    completed: answers.length,
    aiShown: aiShown.length,
    followed: aiShown.filter((a) => a.followed).length,
    wrongShown: wrongShown.length,
    wrongFollowed: wrongShown.filter((a) => a.followed).length,
    avgMs: avg(decided.map((a) => a.ms)),
    accuracy: decided.length ? (100 * decided.filter((a) => a.decision === a.truth).length) / decided.length : null,
    avgConf: avg(answers.filter((a) => a.conf != null).map((a) => a.conf)),
  };
}

export const fmtSecs = (ms, digits = 1) => (ms == null ? null : (ms / 1000).toFixed(digits));

export const fmtClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `00:${String(s).padStart(2, '0')}`;
};

export const fmtOffset = (ms) => {
  const s = Math.floor(ms / 1000);
  return `+${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
