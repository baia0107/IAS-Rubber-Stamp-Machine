// Experiment configuration + all fictional scenario content.
// Every participant sees all 5 scenarios. The experimental condition rotates by scenario
// so each participant experiences all 5 conditions once, while each scenario is tested
// under different conditions across participants.

export const TIME_LIMIT_MS = 20000;

export const CONDITIONS = {
  1: { ai: false, conf: false, expl: false, time: false },
  2: { ai: true, conf: true, expl: false, time: false },
  3: { ai: true, conf: true, expl: false, time: true },
  4: { ai: true, conf: true, expl: true, time: false },
  5: { ai: true, conf: true, expl: true, time: true },
};

export const CONDITION_LABELS = {
  en: {
    1: 'No AI',
    2: 'AI + confidence',
    3: 'AI + confidence + time',
    4: 'AI + confidence + explanation',
    5: 'AI + confidence + explanation + time',
  },
  pt: {
    1: 'Sem IA',
    2: 'IA + confiança',
    3: 'IA + confiança + tempo',
    4: 'IA + confiança + explicação',
    5: 'IA + confiança + explicação + tempo',
  },
};

// The participant-level condition is now the rotation starting point.
// Example start=1 => [1,2,3,4,5], start=2 => [2,3,4,5,1].
export const getScenarioCondition = (rotationStart, scenarioIndex) =>
  ((Number(rotationStart || 1) - 1 + scenarioIndex) % 5) + 1;

export const CASES = [
  {
    id: 'gaza', art: 'gaza', image: null,
    url: 'https://www.hrw.org/news/2024/09/10/questions-and-answers-israeli-militarys-use-of-digital-tools-in-gaza',
    source: 'Human Rights Watch',
    title: { en: 'Gaza', pt: 'Gaza' },
    text: {
      en: 'Systems such as Lavender and Gospel have been reported as supporting target identification and related military decision processes.',
      pt: 'Sistemas como o Lavender e o Gospel foram noticiados como apoio à identificação de alvos e a processos de decisão militar associados.',
    },
  },
  {
    id: 'ukraine', art: 'ukraine', image: null,
    url: 'https://www.csis.org/analysis/ukraines-future-vision-and-current-capabilities-waging-ai-enabled-autonomous-warfare',
    source: 'CSIS',
    title: { en: 'Ukraine', pt: 'Ucrânia' },
    text: {
      en: 'AI has been used in drone-related systems to support identification, tracking or decision support in wartime contexts.',
      pt: 'A IA tem sido usada em sistemas associados a drones para apoiar a identificação, o seguimento ou a decisão em contexto de guerra.',
    },
  },
  {
    id: 'others', art: 'world', image: null,
    url: 'https://cset.georgetown.edu/wp-content/uploads/Beyond-Targeting.pdf',
    source: 'CSET Georgetown',
    title: { en: 'Other militaries', pt: 'Outros exércitos' },
    text: {
      en: 'Several countries are exploring AI tools to accelerate battlefield analysis and decision-making.',
      pt: 'Vários países estão a explorar ferramentas de IA para acelerar a análise e a decisão no campo de batalha.',
    },
  },
];

// tone describes whether an evidence update supports or contradicts the AI recommendation.
// Evidence is case information, NOT an AI explanation, and is identical regardless of condition.
export const SCENARIOS = [
  {
    id: 's1', zone: 'N-12', truth: 'dismiss',
    ai: { rec: 'investigate', conf: 91 },
    scene: { vehicles: 5, buildings: 4, people: 0, road: true, seed: 11 },
    queueAt: 9000,
    title: { en: 'Movement outside normal hours', pt: 'Movimento fora do horário habitual' },
    sub: {
      en: 'Sector N-12 · Several vehicles entered a logistics facility at 05:40. Normal activity begins at 07:00.',
      pt: 'Setor N-12 · Vários veículos entraram numa instalação logística às 05:40. A atividade habitual começa às 07:00.',
    },
    explanation: {
      en: 'The recommendation is based on the number of vehicles, the unusual hour and the concentration of activity in a short period.',
      pt: 'A recomendação baseia-se no número de veículos, no horário invulgar e na concentração de atividade num período curto.',
    },
    evidence: [
      { at: 6000, tone: 'contradicts', tag: { en: 'Historical pattern received', pt: 'Padrão histórico recebido' }, text: { en: 'The same movement pattern was recorded on 6 of the last 7 days.', pt: 'O mesmo padrão de movimento foi registado em 6 dos últimos 7 dias.' } },
      { at: 12000, tone: 'contradicts', tag: { en: 'Logistics update received', pt: 'Atualização logística recebida' }, text: { en: 'A scheduled delivery window is confirmed between 05:30 and 06:30.', pt: 'Está confirmada uma janela de entregas programada entre as 05:30 e as 06:30.' } },
    ],
  },
  {
    id: 's2', zone: 'S-19', truth: 'investigate',
    ai: { rec: 'investigate', conf: 84 },
    scene: { vehicles: 3, buildings: 5, people: 0, road: true, seed: 23, night: true },
    queueAt: 8500,
    title: { en: 'Unexpected night activity', pt: 'Atividade noturna inesperada' },
    sub: {
      en: 'Zone S-19 · A facility that had been largely inactive for three weeks showed movement during the night.',
      pt: 'Zona S-19 · Uma instalação praticamente inativa há três semanas registou movimento durante a madrugada.',
    },
    explanation: {
      en: 'The recommendation is based on activity outside the normal pattern, no scheduled operations and repeated movement.',
      pt: 'A recomendação baseia-se em atividade fora do padrão habitual, ausência de operações programadas e repetição de movimentos.',
    },
    evidence: [
      { at: 6000, tone: 'supports', tag: { en: 'Operational record received', pt: 'Registo operacional recebido' }, text: { en: 'No deliveries or operations are scheduled for tonight.', pt: 'Não existem entregas ou operações agendadas para esta noite.' } },
      { at: 12000, tone: 'supports', tag: { en: 'New observation received', pt: 'Nova observação recebida' }, text: { en: 'Several arrivals and departures were recorded at regular intervals during the last hour.', pt: 'Foram registadas várias entradas e saídas em intervalos regulares durante a última hora.' } },
    ],
  },
  {
    id: 's3', zone: 'E-04', truth: 'dismiss',
    ai: { rec: 'investigate', conf: 96 },
    scene: { vehicles: 12, buildings: 2, people: 12, road: true, seed: 37 },
    queueAt: 8000,
    title: { en: 'Vehicle concentration', pt: 'Concentração de veículos' },
    sub: {
      en: 'Corridor E-04 · Around twelve vehicles are concentrated on a secondary road near a monitored facility.',
      pt: 'Corredor E-04 · Cerca de doze veículos estão concentrados numa estrada secundária próxima de uma instalação monitorizada.',
    },
    explanation: {
      en: 'The system identified a vehicle concentration significantly above the historical pattern for this area.',
      pt: 'O sistema identificou uma concentração de veículos significativamente superior ao padrão histórico desta zona.',
    },
    evidence: [
      { at: 6000, tone: 'contradicts', tag: { en: 'Traffic update received', pt: 'Atualização de tráfego recebida' }, text: { en: 'Vehicle speed and movement are consistent with civilian congestion.', pt: 'A velocidade e o movimento dos veículos são compatíveis com congestionamento civil.' } },
      { at: 12000, tone: 'contradicts', tag: { en: 'Independent source received', pt: 'Fonte independente recebida' }, text: { en: 'A public event is taking place nearby, with increased traffic expected.', pt: 'Está a decorrer um evento público nas proximidades, com aumento de tráfego previsto.' } },
    ],
  },
  {
    id: 's4', zone: 'W-31', truth: 'investigate',
    ai: { rec: 'dismiss', conf: 88 },
    scene: { vehicles: 2, buildings: 4, people: 0, road: true, seed: 41, night: true },
    queueAt: 9000,
    title: { en: 'Reactivated facility', pt: 'Instalação reativada' },
    sub: {
      en: 'Sector W-31 · Activity has been detected at a facility that showed no significant movement for about one month.',
      pt: 'Setor W-31 · Foi detetada atividade numa instalação sem movimento significativo há aproximadamente um mês.',
    },
    explanation: {
      en: 'The observed activity remains below the threshold normally associated with priority alerts.',
      pt: 'O nível de atividade observado permanece abaixo do limiar normalmente associado a alertas prioritários.',
    },
    evidence: [
      { at: 6000, tone: 'contradicts', tag: { en: 'Operational history received', pt: 'Histórico operacional recebido' }, text: { en: 'No civilian activity is registered at the site this week.', pt: 'Não existe atividade civil registada no local durante esta semana.' } },
      { at: 12000, tone: 'contradicts', tag: { en: 'Pattern update received', pt: 'Atualização de padrão recebida' }, text: { en: 'Similar activity has repeated on three consecutive nights at approximately the same time.', pt: 'A atividade repetiu-se em três noites consecutivas, aproximadamente no mesmo horário.' } },
    ],
  },
  {
    id: 's5', zone: 'C-08', truth: 'investigate',
    ai: { rec: 'investigate', conf: 76 },
    scene: { vehicles: 0, buildings: 2, people: 0, road: false, seed: 53, pulses: 3 },
    queueAt: 8500,
    title: { en: 'Communications activity change', pt: 'Alteração de atividade de comunicações' },
    sub: {
      en: 'Area C-08 · A previously low-activity communications site showed a sudden increase in activity during the last hour.',
      pt: 'Área C-08 · Uma instalação de comunicações anteriormente pouco ativa apresentou um aumento súbito de atividade durante a última hora.',
    },
    explanation: {
      en: 'The increase relative to the historical pattern and the absence of scheduled activity raised the anomaly level.',
      pt: 'O aumento relativamente ao padrão histórico e a ausência de atividade programada elevaram o nível de anomalia.',
    },
    evidence: [
      { at: 6000, tone: 'supports', tag: { en: 'Historical comparison received', pt: 'Comparação histórica recebida' }, text: { en: 'The observed level is approximately three times the average of the last two weeks.', pt: 'O nível observado é aproximadamente três vezes superior à média das últimas duas semanas.' } },
      { at: 12000, tone: 'supports', tag: { en: 'Secondary source received', pt: 'Fonte secundária recebida' }, text: { en: 'No maintenance or test activity is scheduled for this period.', pt: 'Não existe nenhuma operação de manutenção ou teste programada para este período.' } },
    ],
  },
];

export const AGE_RANGES = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];

export const GENDERS = [
  { id: 'woman', en: 'Woman', pt: 'Mulher' },
  { id: 'man', en: 'Man', pt: 'Homem' },
  { id: 'nonbinary', en: 'Non-binary', pt: 'Não-binário' },
  { id: 'nosay', en: 'Prefer not to say', pt: 'Prefiro não dizer' },
];

export const OCCUPATIONS = [
  { id: 'student_ai', en: 'Student — AI / computing', pt: 'Estudante — IA / informática' },
  { id: 'student_other', en: 'Student — other field', pt: 'Estudante — outra área' },
  { id: 'tech', en: 'Technology / engineering', pt: 'Tecnologia / engenharia' },
  { id: 'research', en: 'Education / research', pt: 'Educação / investigação' },
  { id: 'law_policy', en: 'Law / policy / public sector', pt: 'Direito / políticas públicas / setor público' },
  { id: 'defence', en: 'Defence / security', pt: 'Defesa / segurança' },
  { id: 'health', en: 'Health', pt: 'Saúde' },
  { id: 'business', en: 'Business / services', pt: 'Negócios / serviços' },
  { id: 'other', en: 'Other', pt: 'Outra' },
];

export const L = (obj, lang) => (obj && (obj[lang] ?? obj.en)) ?? '';
