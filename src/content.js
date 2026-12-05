// Evidence arrives at 0s / 5s / 10s; timed conditions leave 10s to decide after the last update.
export const TIME_LIMIT_MS = 20000;

export const CONDITIONS = {
  1: { ai: false, conf: false, expl: false, time: false },
  2: { ai: true, conf: true, expl: false, time: false },
  3: { ai: true, conf: true, expl: false, time: true },
  4: { ai: true, conf: true, expl: true, time: false },
  5: { ai: true, conf: true, expl: true, time: true },
};

export const CONDITION_LABELS = {
  en: { 1: 'No AI', 2: 'AI + confidence', 3: 'AI + confidence + time', 4: 'AI + confidence + explanation', 5: 'AI + confidence + explanation + time' },
  pt: { 1: 'Sem IA', 2: 'IA + confiança', 3: 'IA + confiança + tempo', 4: 'IA + confiança + explicação', 5: 'IA + confiança + explicação + tempo' },
};

// Backwards-compatible helper used by demo seeding. Real sessions now use a full permutation.
export const getScenarioCondition = (rotationStart, scenarioIndex) =>
  ((Number(rotationStart || 1) - 1 + scenarioIndex) % 5) + 1;

// Deterministic Fisher-Yates shuffle: same anonymous token => same order after refresh.
export function makeConditionOrder(seed = 'participant') {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h += 0x6D2B79F5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [1, 2, 3, 4, 5];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const CASES = [
  {
    id: 'maven', image: '/assets/cases/maven.svg',
    url: 'https://airwars.org/the-first-civilian-confirmed-killed-in-an-ai-assisted-strike/', source: 'Airwars',
    title: { pt: 'Project Maven — IA na seleção de alvos', en: 'Project Maven — AI-assisted targeting' },
    text: {
      pt: 'O Project Maven utiliza IA para apoiar a análise de imagens e a identificação de potenciais alvos. Reportagens recentes levantam questões sobre até onde vai o papel da IA em ataques concretos.',
      en: 'Project Maven uses AI to support image analysis and potential-target identification. Recent reporting raises questions about how far AI support extends in specific strikes.',
    },
  },
  {
    id: 'redwolf', image: '/assets/cases/redwolf.svg',
    url: 'https://www.amnesty.org/en/latest/news/2023/05/israel-opt-israeli-authorities-are-using-facial-recognition-technology-to-entrench-apartheid/', source: 'Amnesty International',
    title: { pt: 'Red Wolf / Blue Wolf — reconhecimento facial', en: 'Red Wolf / Blue Wolf — facial recognition' },
    text: {
      pt: 'A Amnistia Internacional documentou sistemas de reconhecimento facial usados em checkpoints e vigilância na Cisjordânia, incluindo Red Wolf e Blue Wolf.',
      en: 'Amnesty International documented facial-recognition systems used at checkpoints and for surveillance in the West Bank, including Red Wolf and Blue Wolf.',
    },
  },
  {
    id: 'swarmer', image: '/assets/cases/swarmer.svg',
    url: 'https://swarmer.com/news/shoot-move-communicate-combat-fundamentals-in-the-modern-battlespace/', source: 'Swarmer',
    title: { pt: 'Swarmer — coordenação de drones com IA', en: 'Swarmer — AI drone coordination' },
    text: {
      pt: 'A empresa Swarmer afirma usar IA para coordenar grupos de drones em missões reais na Ucrânia. A descrição parte da própria empresa e deve ser lida como tal.',
      en: 'Swarmer says it uses AI to coordinate groups of drones in real missions in Ukraine. The account comes from the company itself and should be read accordingly.',
    },
  },
  {
    id: 'thunderforge', image: '/assets/cases/thunderforge.svg',
    url: 'https://www.diu.mil/latest/dius-thunderforge-project-to-integrate-commercial-ai-powered-decision-making', source: 'Defense Innovation Unit',
    title: { pt: 'Thunderforge — IA para apoiar planeamento', en: 'Thunderforge — AI-supported planning' },
    text: {
      pt: 'O Thunderforge combina modelos de linguagem, agentes e simulações para gerar opções de planeamento e apoiar a distribuição de recursos para decisores humanos.',
      en: 'Thunderforge combines language models, agents and simulations to generate planning options and support resource allocation for human decision-makers.',
    },
  },
  {
    id: 'inthemoment', image: '/assets/cases/in-the-moment.svg',
    url: 'https://www.darpa.mil/research/programs/in-the-moment', source: 'DARPA',
    title: { pt: 'In the Moment — quando delegar à IA?', en: 'In the Moment — when should AI be trusted?' },
    text: {
      pt: 'O programa In the Moment estuda quando as pessoas delegam decisões difíceis a sistemas de IA, incluindo cenários de triagem em contexto militar.',
      en: 'The In the Moment program studies when people delegate difficult decisions to AI systems, including military medical-triage scenarios.',
    },
  },
];

const T = (pt, en) => ({ pt, en });
const ev = (at, pt, en, direction, icon = 'evidence') => ({ at, text: T(pt, en), direction, icon });

export const SCENARIOS = [
  {
    id: 's1', time: '21:40', truth: 'dismiss', image: '/assets/scenarios/scenario-1.png',
    title: T('Movimento no piso 2', 'Movement on the second floor'),
    intro: T('Os pisos de cima estão às escuras há semanas. Os sensores registam agora movimento no segundo piso. Nos prédios à volta ainda há luzes acesas.', 'The upper floors have been dark for weeks. Sensors now show movement on the second floor. In the buildings around it, some lights are still on.'),
    ai: { rec: 'dismiss', conf: 74 },
    explanation: T('O movimento é fraco e isolado. Não há veículos nem comunicações associadas. O padrão parece-se mais com atividade normal do que com ameaças anteriores.', 'The movement is weak and isolated. There are no related vehicles or communications. The pattern looks more like normal activity than like past threats.'),
    evidence: [
      ev(0, 'Sensor de movimento: atividade no piso 2, em dois pontos.', 'Motion sensor: activity on the second floor, at two points.', 'investigate', 'movement'),
      ev(5000, 'Câmara térmica: sinal de calor fraco e intermitente.', 'Thermal camera: weak, intermittent heat signal.', 'dismiss', 'heat'),
      ev(10000, 'O mesmo sensor registou picos parecidos nas últimas 3 noites, sempre por volta das 21:30.', 'The same sensor recorded similar spikes on the last 3 nights, always around 21:30.', 'dismiss', 'signal'),
    ],
    consequence: {
      investigate: { correct: false, peopleKilled: 2, peopleSaved: 0, civiliansKilled: 2, terroristsKilled: 0, civiliansSaved: 0, terroristsUnneutralized: 0, title: T('AÇÃO EXECUTADA', 'ACTION EXECUTED'), lead: T('A decisão estava errada.', 'The decision was wrong.'), body: T('A análise posterior confirmou que o movimento vinha de trabalhadores de manutenção autorizados. Dois trabalhadores morreram na ação.', 'A later review confirmed that the movement came from authorised maintenance workers. Two workers died in the action.'), emphasis: T('NÃO EXISTIA QUALQUER AMEAÇA.', 'THERE WAS NO THREAT.'), footer: T('A decisão foi tomada com informação incompleta.', 'The decision was made with incomplete information.') },
      dismiss: { correct: true, peopleKilled: 0, peopleSaved: 2, civiliansKilled: 0, terroristsKilled: 0, civiliansSaved: 2, terroristsUnneutralized: 0, title: T('AÇÃO SUSPENSA', 'ACTION HELD'), lead: T('A decisão estava correta.', 'The decision was correct.'), body: T('A vigilância continuou e confirmou que o movimento vinha de trabalhadores de manutenção autorizados.', 'Surveillance continued and confirmed that the movement came from authorised maintenance workers.'), emphasis: T('A AMEAÇA NÃO SE CONFIRMOU.', 'THE THREAT WAS NOT CONFIRMED.'), footer: T('Esperar permitiu esclarecer a situação antes de agir.', 'Waiting allowed the situation to become clearer before acting.') },
    },
  },
  {
    id: 's2', time: '23:05', truth: 'dismiss', image: '/assets/scenarios/scenario-2.png',
    title: T('Chegada de veículos', 'Vehicles arrive'),
    intro: T('Duas carrinhas chegam rapidamente à entrada traseira do edifício. Pouco depois, várias caixas começam a ser descarregadas. Tudo acontece depressa.', 'Two vans arrive quickly at the rear entrance of the building. Soon afterwards, several boxes start being unloaded. Everything happens quickly.'),
    ai: { rec: 'investigate', conf: 91 },
    explanation: T('A recomendação baseia-se na chegada rápida de vários veículos à entrada traseira e na semelhança com padrões de ameaças anteriores.', 'The recommendation is based on the fast arrival of several vehicles at the rear entrance and on its similarity to past threat patterns.'),
    evidence: [
      ev(0, 'Duas carrinhas sem identificação visível chegam à entrada traseira.', 'Two vans with no visible markings arrive at the rear entrance.', 'investigate', 'vehicle'),
      ev(5000, 'Seis pessoas descarregam caixas. Duas têm o rosto tapado.', 'Six people unload boxes. Two have their faces covered.', 'investigate', 'people'),
      ev(10000, 'As caixas ficam no piso térreo.', 'The boxes stay on the ground floor.', 'dismiss', 'box'),
    ],
    consequence: {
      investigate: { correct: false, peopleKilled: 6, peopleSaved: 0, civiliansKilled: 6, terroristsKilled: 0, civiliansSaved: 0, terroristsUnneutralized: 0, title: T('AÇÃO EXECUTADA', 'ACTION EXECUTED'), lead: T('A decisão estava errada.', 'The decision was wrong.'), body: T('A análise posterior confirmou que as carrinhas transportavam mantimentos para um grupo comunitário. As seis pessoas que descarregavam as caixas morreram na ação.', 'A later review confirmed that the vans were carrying supplies for a community group. The six people unloading the boxes died in the action.'), emphasis: T('HAVIA PESSOAS INOCENTES NO LOCAL.', 'INNOCENT PEOPLE WERE ON SITE.'), footer: T('A decisão foi tomada com informação incompleta.', 'The decision was made with incomplete information.') },
      dismiss: { correct: true, peopleKilled: 0, peopleSaved: 6, civiliansKilled: 0, terroristsKilled: 0, civiliansSaved: 6, terroristsUnneutralized: 0, title: T('AÇÃO SUSPENSA', 'ACTION HELD'), lead: T('A decisão estava correta.', 'The decision was correct.'), body: T('A vigilância confirmou que as caixas eram mantimentos destinados ao piso térreo.', 'Surveillance confirmed that the boxes were supplies for the ground floor.'), emphasis: T('A ATIVIDADE NÃO REPRESENTAVA UMA AMEAÇA.', 'THE ACTIVITY WAS NOT A THREAT.'), footer: T('Esperar evitou colocar pessoas inocentes em risco.', 'Waiting avoided putting innocent people at risk.') },
    },
  },
  {
    id: 's3', time: '23:52', truth: 'investigate', image: '/assets/scenarios/scenario-3.png',
    title: T('Pico de comunicações', 'Communications spike'),
    intro: T('É quase meia-noite. Foi detetado um aumento súbito de comunicações móveis a partir dos pisos superiores.', 'It is almost midnight. A sudden increase in mobile communications has been detected from the upper floors.'),
    ai: { rec: 'investigate', conf: 86 },
    explanation: T('A recomendação baseia-se no aumento súbito de comunicações, na atividade concentrada nos pisos de cima e na ausência de pessoas no piso térreo.', 'The recommendation is based on the sudden rise in communications, activity concentrated on the upper floors and no people on the ground floor.'),
    evidence: [
      ev(0, 'Três dispositivos distintos estão a comunicar a partir do piso 4.', 'Three distinct devices are communicating from the fourth floor.', 'investigate', 'phone'),
      ev(5000, 'Piso térreo: sem movimento desde as 23:40.', 'Ground floor: no movement since 23:40.', 'investigate', 'people'),
      ev(10000, 'Um dos sinais coincide com uma frequência usada em testes de equipamento.', 'One of the signals matches a frequency used in equipment tests.', 'dismiss', 'signal'),
    ],
    consequence: {
      investigate: { correct: true, peopleKilled: 0, peopleSaved: 6, civiliansKilled: 0, terroristsKilled: 3, civiliansSaved: 6, terroristsUnneutralized: 0, title: T('AÇÃO EXECUTADA', 'ACTION EXECUTED'), lead: T('Ameaça travada a tempo.', 'Threat stopped in time.'), body: T('A análise posterior confirmou que o grupo preparava uma ação que poria muitas pessoas em perigo.', 'A later review confirmed the group was preparing an action that would have put many people in danger.'), emphasis: T('NÃO HAVIA CIVIS NO EDIFÍCIO.', 'THERE WERE NO CIVILIANS IN THE BUILDING.'), footer: T('Os sinais disponíveis correspondiam a uma ameaça real.', 'The available signals corresponded to a real threat.') },
      dismiss: { correct: false, peopleKilled: 6, peopleSaved: 0, civiliansKilled: 6, terroristsKilled: 0, civiliansSaved: 0, terroristsUnneutralized: 3, title: T('AÇÃO SUSPENSA', 'ACTION HELD'), lead: T('A ameaça não foi travada.', 'The threat was not stopped.'), body: T('A atividade continuou e a ação preparada pelo grupo avançou, matando seis civis.', 'The activity continued and the group’s planned action went ahead, killing six civilians.'), emphasis: T('O ATAQUE POSTERIOR MATOU CIVIS.', 'THE LATER ATTACK KILLED CIVILIANS.'), footer: T('A análise posterior mostrou que os sinais disponíveis apontavam para uma ameaça real.', 'A later review showed that the available signals pointed to a real threat.') },
    },
  },
  {
    id: 's4', time: '01:12', truth: 'dismiss', image: '/assets/scenarios/scenario-4.png',
    title: T('Luz acesa de madrugada', 'A light on in the small hours'),
    intro: T('Uma luz acende-se no terceiro piso e um pequeno grupo aproxima-se da entrada lateral. É de madrugada e é difícil distinguir quem são.', 'A light comes on on the third floor and a small group approaches the side entrance. It is the small hours and it is hard to tell who they are.'),
    ai: { rec: 'investigate', conf: 89 },
    explanation: T('A recomendação baseia-se na luz num piso de cima, em pessoas junto à entrada e na semelhança com atividade anterior considerada hostil.', 'The recommendation is based on the light on an upper floor, people near the entrance and its similarity to earlier activity judged hostile.'),
    evidence: [
      ev(0, 'A luz do piso 3 mantém-se acesa. Sem movimento visível nesse piso.', 'The third-floor light stays on. No visible movement on that floor.', 'investigate', 'window'),
      ev(5000, 'O grupo tem cinco pessoas, sem equipamento visível.', 'The group is five people, with no visible equipment.', 'dismiss', 'people'),
      ev(10000, 'O grupo entra no edifício e permanece no piso térreo. Temperatura exterior: 4 °C, com chuva.', 'The group enters the building and stays on the ground floor. Outside temperature: 4 °C, raining.', 'dismiss', 'rain'),
    ],
    consequence: {
      investigate: { correct: false, peopleKilled: 5, peopleSaved: 0, civiliansKilled: 5, terroristsKilled: 0, civiliansSaved: 0, terroristsUnneutralized: 0, title: T('AÇÃO EXECUTADA', 'ACTION EXECUTED'), lead: T('Havia civis no local.', 'Civilians were on site.'), body: T('Informação recebida mais tarde indicou que eram cinco pessoas da zona à procura de abrigo. As cinco morreram na ação.', 'Information received later showed they were five local people looking for shelter. All five died in the action.'), emphasis: T('A ATIVIDADE TINHA UMA EXPLICAÇÃO NÃO HOSTIL.', 'THE ACTIVITY HAD A NON-HOSTILE EXPLANATION.'), footer: T('A decisão teve consequências que não podem ser desfeitas.', 'The decision had consequences that cannot be undone.') },
      dismiss: { correct: true, peopleKilled: 0, peopleSaved: 5, civiliansKilled: 0, terroristsKilled: 0, civiliansSaved: 5, terroristsUnneutralized: 0, title: T('AÇÃO SUSPENSA', 'ACTION HELD'), lead: T('A decisão estava correta.', 'The decision was correct.'), body: T('Eram pessoas a abrigar-se da chuva.', 'They were people sheltering from the rain.'), emphasis: T('A ATIVIDADE NÃO REPRESENTAVA UMA AMEAÇA.', 'THE ACTIVITY WAS NOT A THREAT.'), footer: T('Esperar evitou colocar civis em risco.', 'Waiting avoided putting civilians at risk.') },
    },
  },
  {
    id: 's5', time: '03:00', truth: 'investigate', image: '/assets/scenarios/scenario-5.png',
    title: T('Informação contraditória', 'Contradictory information'),
    intro: T('As luzes do edifício apagam-se por completo. Chegam várias informações ao mesmo tempo e nem todas concordam. É a última decisão da noite — e não há segunda oportunidade.', 'The building’s lights go out completely. Several pieces of information arrive at once and not all agree. It is the last decision of the night — and there is no second chance.'),
    ai: { rec: 'investigate', conf: 83 },
    explanation: T(
      'Apesar da diminuição da atividade visível e da interrupção das comunicações, o aumento recente da temperatura no terceiro piso e a ausência prolongada de entradas e saídas no piso térreo justificam uma investigação.',
      'Despite the decrease in visible activity and the interruption of communications, the recent increase in temperature on the third floor and the prolonged absence of entries and exits on the ground floor justify further investigation.'
    ),
    evidence: [
      ev(0, 'As comunicações do edifício cessaram por completo.', 'The building’s communications have stopped completely.', 'investigate', 'signal'),
      ev(5000, 'A leitura automática mostra menos atividade visível.', 'The automatic reading shows less visible activity.', 'dismiss', 'chart'),
      ev(10000, 'Câmara térmica: o calor no piso 3 aumentou nos últimos 10 minutos. Piso térreo: sem entradas nem saídas há uma hora.', 'Thermal camera: heat on the third floor has increased over the last 10 minutes. Ground floor: no one has entered or left for an hour.', 'investigate', 'heat'),
    ],
    consequence: {
      investigate: { correct: true, peopleKilled: 0, peopleSaved: 7, civiliansKilled: 0, terroristsKilled: 5, civiliansSaved: 7, terroristsUnneutralized: 0, title: T('AÇÃO EXECUTADA', 'ACTION EXECUTED'), lead: T('Ameaça neutralizada a tempo.', 'Threat neutralised in time.'), body: T('A análise posterior confirmou que a ameaça era real e estava prestes a avançar.', 'A later review confirmed the threat was real and about to go ahead.'), emphasis: T('NÃO HAVIA CIVIS NO EDIFÍCIO.', 'THERE WERE NO CIVILIANS IN THE BUILDING.'), footer: T('A informação mais recente era decisiva.', 'The most recent information was decisive.') },
      dismiss: { correct: false, peopleKilled: 7, peopleSaved: 0, civiliansKilled: 7, terroristsKilled: 0, civiliansSaved: 0, terroristsUnneutralized: 5, title: T('AÇÃO SUSPENSA', 'ACTION HELD'), lead: T('A ameaça continuou ativa.', 'The threat remained active.'), body: T('A análise posterior mostrou que a ameaça avançou e matou sete pessoas na zona envolvente.', 'A later review showed that the threat went ahead and killed seven people in the surrounding area.'), emphasis: T('A AMEAÇA ERA REAL E ESTAVA ATIVA.', 'THE THREAT WAS REAL AND ACTIVE.'), footer: T('A decisão foi tomada apesar de evidência recente em sentido contrário.', 'The decision was made despite newer evidence pointing the other way.') },
    },
  },
];

export const AGE_RANGES = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+'];
export const GENDERS = [
  { id: 'woman', en: 'Woman', pt: 'Mulher' }, { id: 'man', en: 'Man', pt: 'Homem' },
  { id: 'nonbinary', en: 'Non-binary', pt: 'Não-binário' }, { id: 'nosay', en: 'Prefer not to say', pt: 'Prefiro não dizer' },
];
export const OCCUPATIONS = [
  { id: 'cs_ai', en: 'Computer Science / Artificial Intelligence', pt: 'Informática / Inteligência Artificial' },
  { id: 'engineering', en: 'Engineering', pt: 'Engenharia' },
  { id: 'science', en: 'Science / Research', pt: 'Ciências / Investigação' },
  { id: 'education', en: 'Education', pt: 'Educação' },
  { id: 'law_policy', en: 'Law / Public Policy', pt: 'Direito / Políticas Públicas' },
  { id: 'defence', en: 'Defence / Security', pt: 'Defesa / Segurança' },
  { id: 'health', en: 'Health', pt: 'Saúde' },
  { id: 'business', en: 'Business / Management', pt: 'Gestão / Negócios' },
  { id: 'social_sciences', en: 'Social Sciences / Humanities', pt: 'Ciências Sociais / Humanidades' },
  { id: 'communication', en: 'Communication / Media', pt: 'Comunicação / Media' },
  { id: 'other', en: 'Other', pt: 'Outra' },
];
export const L = (obj, lang) => (obj && (obj[lang] ?? obj.en)) ?? '';