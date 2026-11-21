// Narrative layer: one continuous fictional incident. Consequences depend only on scenario + decision
// (never on condition, never on the AI), so they add no extra experimental variable.
// Internal decision values stay 'investigate' (= COUNTER-RESPONSE) and 'dismiss' (= IGNORE) so the DB is unchanged.
const T = (en, pt) => ({ en, pt });
const OK_C = T('Information received later confirmed there were sufficient grounds to treat the alert as relevant. The response was considered justified.', 'As informações recebidas posteriormente confirmaram que existiam motivos suficientes para tratar o alerta como relevante. A resposta foi considerada justificada.');
const BAD_I = T('New information received later confirmed that the activity deserved attention. The alert had initially been ignored.', 'Novas informações recebidas posteriormente confirmaram que a atividade merecia atenção. O alerta foi inicialmente ignorado.');
const OK_I = T('The additional information confirmed a non-threatening explanation. The alert was closed without escalation.', 'A informação adicional confirmou uma explicação não ameaçadora. O alerta foi encerrado sem escalamento.');

export const STORY = {
  s1: {
    story: T('In the last hours, a logistics facility on the edge of the monitored zone showed activity outside normal hours. Several vehicles entered the area before operations normally begin. The nature of the activity is not yet confirmed.', 'Nas últimas horas, uma instalação logística nos limites da zona monitorizada registou atividade fora do horário habitual. Vários veículos entraram na área antes do início normal das operações. Ainda não existe confirmação sobre a natureza da atividade.'),
    cons: { investigate: T('Later analysis showed the activity had a civilian explanation: a scheduled delivery. The decision was made before all available information was considered.', 'A análise posterior revelou que a atividade tinha uma explicação civil: uma entrega programada. A decisão foi tomada antes de toda a informação disponível ser considerada.'), dismiss: OK_I },
  },
  s2: {
    story: T('A facility that had been almost inactive for three weeks showed movement during the night. Nothing was scheduled for this period. The centre needs an assessment before deciding whether to escalate.', 'Uma instalação praticamente inativa há três semanas registou movimento durante a madrugada. Não estava prevista nenhuma operação para este período. O centro precisa de uma avaliação antes de decidir se escala o alerta.'),
    cons: { investigate: OK_C, dismiss: BAD_I },
  },
  s3: {
    story: T('Around twelve vehicles have gathered on a secondary road near a monitored facility. The number is above what is usual for this area. The reason for the gathering is not yet confirmed.', 'Cerca de doze veículos concentraram-se numa estrada secundária junto de uma instalação monitorizada. O número é superior ao habitual nesta zona. O motivo da concentração ainda não está confirmado.'),
    cons: { investigate: T('Later analysis showed the gathering was linked to a public event nearby. The decision was made before all available information was considered.', 'A análise posterior mostrou que a concentração estava ligada a um evento público nas proximidades. A decisão foi tomada antes de toda a informação disponível ser considerada.'), dismiss: OK_I },
  },
  s4: {
    story: T('A facility with no significant movement for about a month has become active again overnight. No civilian activity has been recorded at the site this week. The pattern is still being analysed.', 'Uma instalação sem movimento significativo há cerca de um mês voltou a registar atividade durante a noite. Não existe atividade civil registada no local esta semana. O padrão ainda está a ser analisado.'),
    cons: { investigate: OK_C, dismiss: BAD_I },
  },
  s5: {
    story: T('A low-activity communications site showed a sudden increase in activity during the last hour. No maintenance or testing is scheduled. The centre awaits your decision on the final alert of this period.', 'Um local de comunicações pouco ativo registou um aumento súbito de atividade na última hora. Não existe manutenção ou teste programado. O centro aguarda a sua decisão sobre o último alerta deste período.'),
    cons: { investigate: OK_C, dismiss: BAD_I },
  },
};
