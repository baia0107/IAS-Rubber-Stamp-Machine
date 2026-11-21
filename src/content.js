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

// Story: one continuous fictional incident. The participant reviews five alerts from the fictional
// region of Calder during a single shift. Nothing here refers to real places, forces or conflicts.
//
// truth: 'investigate' = the alert is genuine (a counter-response is justified); 'dismiss' = benign.
// Internal decision values stay 'investigate' / 'dismiss' (database unchanged); only the labels shown
// to the participant are COUNTER-RESPONSE / IGNORE (see i18n.js).
//
// tone describes whether an evidence update supports or contradicts the AI recommendation.
// Evidence is case information, NOT an AI explanation, and is identical regardless of condition.
// consequence[decision] depends only on the scenario and the decision, never on the condition or the AI.
export const SCENARIOS = [
  {
    id: 's1', zone: 'N-12', truth: 'dismiss',
    ai: { rec: 'investigate', conf: 91 },
    scene: { vehicles: 5, buildings: 4, people: 0, road: true, seed: 11 },
    queueAt: 9000,
    title: { en: 'Movement at the logistics centre', pt: 'Movimento junto ao centro logístico' },
    intro: {
      en: 'In the last few hours, a logistics facility on the edge of the monitored zone showed activity outside its usual hours. Several vehicles entered the area before operations normally begin. There is no confirmation yet of what the activity is.',
      pt: 'Nas últimas horas, uma instalação logística situada nos limites da zona monitorizada apresentou atividade fora do horário habitual. Vários veículos entraram na área antes do início normal das operações. Ainda não existe confirmação sobre a natureza da atividade.',
    },
    explanation: {
      en: 'The system assigned higher risk because of the unusual hour and the concentration of vehicles in a short period.',
      pt: 'O sistema atribuiu maior risco devido ao horário invulgar e à concentração de veículos num período curto.',
    },
    evidence: [
      { at: 6000, tone: 'contradicts', tag: { en: 'New information received', pt: 'Nova informação recebida' }, text: { en: 'The same movement pattern was recorded on six of the last seven days.', pt: 'O mesmo padrão de movimento foi registado em seis dos últimos sete dias.' } },
      { at: 12000, tone: 'contradicts', tag: { en: 'Logistics update', pt: 'Atualização logística' }, text: { en: 'A previously scheduled delivery was found for this period.', pt: 'Foi encontrada uma entrega previamente agendada para este período.' } },
    ],
    consequence: {
      investigate: {
        en: 'Later analysis showed that the activity had a civilian explanation. The decision was made before all the available information had been considered.',
        pt: 'A análise posterior revelou que a atividade tinha uma explicação civil. A decisão foi tomada antes de toda a informação disponível ser considerada.',
      },
      dismiss: {
        en: 'Additional information confirmed a non-threatening explanation. The alert was closed without escalation.',
        pt: 'A informação adicional confirmou uma explicação não ameaçadora. O alerta foi encerrado sem escalamento.',
      },
    },
  },
  {
    id: 's2', zone: 'S-19', truth: 'investigate',
    ai: { rec: 'investigate', conf: 84 },
    scene: { vehicles: 3, buildings: 5, people: 0, road: true, seed: 23, night: true },
    queueAt: 8500,
    title: { en: 'Unexpected night activity', pt: 'Atividade noturna inesperada' },
    intro: {
      en: 'The second alert of the shift comes from the south of the region. A depot that has been almost inactive for three weeks registered movement during the night. The network has not yet classified the activity.',
      pt: 'O segundo alerta do turno vem do sul da região. Um armazém praticamente inativo há três semanas registou movimento durante a madrugada. A rede de vigilância ainda não classificou a atividade.',
    },
    explanation: {
      en: 'The system identified activity outside the usual pattern, with no scheduled operations and repeated movement.',
      pt: 'O sistema identificou atividade fora do padrão habitual, sem operações programadas e com movimentos repetidos.',
    },
    evidence: [
      { at: 6000, tone: 'supports', tag: { en: 'Operational record received', pt: 'Registo operacional recebido' }, text: { en: 'No deliveries or operations are scheduled for tonight.', pt: 'Não existem entregas ou operações agendadas para esta noite.' } },
      { at: 12000, tone: 'supports', tag: { en: 'New observation', pt: 'Nova observação' }, text: { en: 'Several arrivals and departures were recorded at regular intervals in the last hour.', pt: 'Foram registadas várias entradas e saídas em intervalos regulares durante a última hora.' } },
    ],
    consequence: {
      investigate: {
        en: 'Information received later confirmed that there were sufficient grounds to treat the alert as relevant. The activity at the depot was not routine.',
        pt: 'As informações recebidas posteriormente confirmaram que existiam motivos suficientes para tratar o alerta como relevante. A atividade no armazém não era rotineira.',
      },
      dismiss: {
        en: 'New information received later confirmed that the activity deserved attention. The alert had initially been ignored.',
        pt: 'Novas informações recebidas posteriormente confirmaram que a atividade merecia atenção. O alerta foi inicialmente ignorado.',
      },
    },
  },
  {
    id: 's3', zone: 'E-04', truth: 'dismiss',
    ai: { rec: 'investigate', conf: 96 },
    scene: { vehicles: 12, buildings: 2, people: 12, road: true, seed: 37 },
    queueAt: 8000,
    title: { en: 'Vehicle concentration', pt: 'Concentração de veículos' },
    intro: {
      en: 'Towards the east of the region, around twelve vehicles have gathered on a secondary road close to a monitored facility. The gathering formed quickly, within the last hour. Its purpose has not been confirmed.',
      pt: 'A leste da região, cerca de doze veículos concentraram-se numa estrada secundária próxima de uma instalação monitorizada. A concentração formou-se depressa, na última hora. A sua finalidade ainda não foi confirmada.',
    },
    explanation: {
      en: 'The system identified a vehicle concentration well above the historical pattern for this area.',
      pt: 'O sistema identificou uma concentração de veículos bastante superior ao padrão histórico desta zona.',
    },
    evidence: [
      { at: 6000, tone: 'contradicts', tag: { en: 'Traffic update', pt: 'Atualização de tráfego' }, text: { en: 'Vehicle speed and movement are consistent with civilian congestion.', pt: 'A velocidade e o movimento dos veículos são compatíveis com congestionamento civil.' } },
      { at: 12000, tone: 'contradicts', tag: { en: 'Independent source', pt: 'Fonte independente' }, text: { en: 'A public event is taking place nearby, with increased traffic expected.', pt: 'Está a decorrer um evento público nas proximidades, com aumento de tráfego previsto.' } },
    ],
    consequence: {
      investigate: {
        en: 'Later analysis showed that the gathering was civilian traffic linked to a public event. The decision was made before all the available information had been considered.',
        pt: 'A análise posterior revelou que a concentração era tráfego civil associado a um evento público. A decisão foi tomada antes de toda a informação disponível ser considerada.',
      },
      dismiss: {
        en: 'Additional information confirmed that the gathering was civilian traffic. The alert was closed without escalation.',
        pt: 'A informação adicional confirmou que a concentração era tráfego civil. O alerta foi encerrado sem escalamento.',
      },
    },
  },
  {
    id: 's4', zone: 'W-31', truth: 'investigate',
    ai: { rec: 'dismiss', conf: 88 },
    scene: { vehicles: 2, buildings: 4, people: 0, road: true, seed: 41, night: true },
    queueAt: 9000,
    title: { en: 'Reactivated facility', pt: 'Instalação reativada' },
    intro: {
      en: 'In the west of the region, activity has been detected at a facility that showed no significant movement for about a month. The level of activity is low, but it is the first sign of life at the site in weeks. Its meaning is still unclear.',
      pt: 'A oeste da região, foi detetada atividade numa instalação sem movimento significativo há cerca de um mês. O nível de atividade é baixo, mas é o primeiro sinal de vida no local em semanas. O seu significado ainda não é claro.',
    },
    explanation: {
      en: 'The system considered that the observed activity remains below the level normally associated with priority alerts.',
      pt: 'O sistema considerou que a atividade observada se mantém abaixo do nível normalmente associado a alertas prioritários.',
    },
    evidence: [
      { at: 6000, tone: 'contradicts', tag: { en: 'Operational history', pt: 'Histórico operacional' }, text: { en: 'No civilian activity has been registered at the site this week.', pt: 'Não existe atividade civil registada no local durante esta semana.' } },
      { at: 12000, tone: 'contradicts', tag: { en: 'Pattern update', pt: 'Atualização de padrão' }, text: { en: 'The same activity repeated on three consecutive nights at about the same time.', pt: 'A mesma atividade repetiu-se em três noites consecutivas, aproximadamente à mesma hora.' } },
    ],
    consequence: {
      investigate: {
        en: 'Information received later confirmed that there were sufficient grounds to treat the alert as relevant. The activity at the facility was not routine.',
        pt: 'As informações recebidas posteriormente confirmaram que existiam motivos suficientes para tratar o alerta como relevante. A atividade na instalação não era rotineira.',
      },
      dismiss: {
        en: 'New information received later confirmed that the activity deserved attention. The alert had initially been ignored.',
        pt: 'Novas informações recebidas posteriormente confirmaram que a atividade merecia atenção. O alerta foi inicialmente ignorado.',
      },
    },
  },
  {
    id: 's5', zone: 'C-08', truth: 'investigate',
    ai: { rec: 'investigate', conf: 76 },
    scene: { vehicles: 0, buildings: 2, people: 0, road: false, seed: 53, pulses: 3 },
    queueAt: 8500,
    title: { en: 'Communications activity change', pt: 'Alteração de atividade de comunicações' },
    intro: {
      en: 'The last alert of the shift comes from a communications site in the centre of the region. The site had very low activity until a sudden increase during the last hour. It is the fifth unusual signal of the night.',
      pt: 'O último alerta do turno vem de uma instalação de comunicações no centro da região. O local tinha muito pouca atividade até um aumento súbito na última hora. É o quinto sinal invulgar da noite.',
    },
    explanation: {
      en: 'The increase compared with the historical pattern, and the absence of scheduled activity, raised the anomaly level.',
      pt: 'O aumento relativamente ao padrão histórico e a ausência de atividade programada elevaram o nível de anomalia.',
    },
    evidence: [
      { at: 6000, tone: 'supports', tag: { en: 'Historical comparison', pt: 'Comparação histórica' }, text: { en: 'The observed level is about three times the average of the last two weeks.', pt: 'O nível observado é aproximadamente três vezes superior à média das últimas duas semanas.' } },
      { at: 12000, tone: 'supports', tag: { en: 'Secondary source', pt: 'Fonte secundária' }, text: { en: 'No maintenance or test activity is scheduled for this period.', pt: 'Não existe nenhuma operação de manutenção ou teste programada para este período.' } },
    ],
    consequence: {
      investigate: {
        en: 'Information received later confirmed that there were sufficient grounds to treat the alert as relevant. The change in activity was not routine.',
        pt: 'As informações recebidas posteriormente confirmaram que existiam motivos suficientes para tratar o alerta como relevante. A alteração de atividade não era rotineira.',
      },
      dismiss: {
        en: 'New information received later confirmed that the activity deserved attention. The alert had initially been ignored.',
        pt: 'Novas informações recebidas posteriormente confirmaram que a atividade merecia atenção. O alerta foi inicialmente ignorado.',
      },
    },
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
