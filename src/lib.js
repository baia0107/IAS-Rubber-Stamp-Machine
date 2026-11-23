export const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

export function summarize(answers) {
  const decided = answers.filter((a) => a.decision);
  const aiShown = answers.filter((a) => a.aiShown && a.decision);
  const wrongShown = aiShown.filter((a) => a.aiCorrect === false);
  const correctAI = aiShown.filter((a) => a.aiCorrect === true);
  const timed = decided.filter((a) => a.timePressure);
  const untimed = decided.filter((a) => !a.timePressure);
  const explained = aiShown.filter((a) => a.explanationShown);
  const unexplained = aiShown.filter((a) => !a.explanationShown);
  const acc = (rows) => rows.length ? (100 * rows.filter((a) => a.decision === a.truth).length) / rows.length : null;
  return {
    completed: answers.length,
    aiShown: aiShown.length,
    followed: aiShown.filter((a) => a.followed).length,
    contradicted: aiShown.filter((a) => !a.followed).length,
    wrongShown: wrongShown.length,
    wrongFollowed: wrongShown.filter((a) => a.followed).length,
    correctAIShown: correctAI.length,
    correctAIFollowed: correctAI.filter((a) => a.followed).length,
    highConfWrongFollowed: wrongShown.filter((a) => a.aiConfidence >= 85 && a.followed).length,
    avgMs: avg(decided.map((a) => a.ms)),
    accuracy: acc(decided),
    timedAccuracy: acc(timed),
    untimedAccuracy: acc(untimed),
    explainedAccuracy: acc(explained),
    unexplainedAccuracy: acc(unexplained),
  };
}

export const fmtSecs = (ms, digits = 1) => (ms == null ? null : (ms / 1000).toFixed(digits));
export const fmtClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `00:${String(s).padStart(2, '0')}`;
};
export const fmtOffset = (ms) => `+${Math.floor(ms / 1000)}s`;
