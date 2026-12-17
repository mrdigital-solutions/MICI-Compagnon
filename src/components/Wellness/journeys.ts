export function journeys(en: boolean) {
  const rows = en
    ? [
        'Breathing|3|Breathe gently. Follow the circle only if comfortable.',
        'Grounding|2|Look for five things around you.|Notice four textures or points of contact.|Listen for three sounds, near or far.|Notice two scents or imagine familiar ones.|Notice one taste. Take your time.',
        'Release tension|5|Sit comfortably with support. Skip any uncomfortable step.|Let your jaw soften and your tongue rest.|Let your shoulders settle, without pushing.|Uncurl your fingers. Rest your hands.|Feel the support under your feet. Return at your pace.',
        'Going out|3|What worries you most? Toilets, pain, an accident, judgement or fatigue?|Choose what you need for this trip.|Feel your feet on the floor. Notice three colours around you.|I can change my plans, take a break or ask for help.',
        'Before my injection|2|Settle into a comfortable position. Let your shoulders drop.|Breathe naturally. Notice the chair supporting you.|It is okay to feel nervous. Take your time and follow your care team’s instructions.',
        'My energy|2|How much energy do you feel you have today?|Choose one essential task. What can wait?|Plan a break. Who could help you today?',
        'Worry break|3|What thought keeps coming back?|What is certain? What is still unknown?|What would you say to a friend in this situation?|Try a kinder version of that thought. What small step feels possible?',
        'Wind down|5|Dim the light if you like. Get comfortable.|Notice where your body meets the bed.|Let the sounds around you come and go.|If a thought returns, gently shift attention to the pillow.|Rest is enough. There is no need to force sleep.',
        'A hard day|3|Name how you feel, without judging it.|You can cancel or adjust a plan. What can wait?|Choose one small comfort or someone to talk to.',
        'Sound break|5|Choose a sound below. Let your attention drift back to it whenever you like.',
        'Gratitude journal|1|If it feels right, write down one small thing you appreciated today.',
        'My next appointment|3|What has changed since your last visit?|What matters most to you right now?|Write one question to take to your appointment.',
      ]
    : [
        'Respiration apaisante|3|Respirez sans forcer. Suivez le cercle si le rythme vous convient.',
        'Ancrage sensoriel|2|Repérez cinq choses autour de vous.|Remarquez quatre textures ou points de contact.|Écoutez trois sons, proches ou lointains.|Cherchez deux odeurs ou imaginez deux parfums familiers.|Remarquez une saveur. Prenez votre temps.',
        'Relâcher les tensions|5|Installez-vous avec un bon appui. Passez tout geste inconfortable.|Desserrez la mâchoire et laissez reposer la langue.|Laissez vos épaules redescendre, sans forcer.|Dépliez doucement les doigts. Posez les mains.|Sentez vos pieds au sol. Revenez à votre rythme.',
        'Sortir sereinement|3|Qu’est-ce qui vous inquiète le plus ? Les toilettes, une douleur, un accident, le regard des autres ou la fatigue ?|Cochez ce qui vous sera utile pour cette sortie.|Sentez vos pieds au sol. Repérez trois couleurs autour de vous.|Je peux changer mes plans, faire une pause ou demander de l’aide.',
        'Avant mon injection|2|Installez-vous confortablement. Relâchez vos épaules.|Respirez naturellement. Sentez le soutien du siège.|Vous avez le droit d’appréhender ce moment. Prenez votre temps et suivez les consignes de votre équipe soignante.',
        'Ma batterie d’énergie|2|Quelle énergie pensez-vous avoir aujourd’hui ?|Choisissez une priorité. Que pouvez-vous reporter ?|Prévoyez une pause. Qui pourrait vous aider aujourd’hui ?',
        'Apaiser mes pensées|3|Quelle pensée revient en boucle ?|Qu’est-ce qui est certain ? Qu’est-ce qui reste incertain ?|Que diriez-vous à un proche dans cette situation ?|Reformulez cette pensée avec bienveillance. Quel petit pas est possible ?',
        'Préparer mon sommeil|5|Tamisez la lumière si vous le souhaitez. Installez-vous confortablement.|Sentez les points de contact avec le lit.|Laissez les sons autour de vous aller et venir.|Si une pensée revient, ramenez doucement votre attention vers l’oreiller.|Se reposer suffit. Pas besoin de forcer le sommeil.',
        'Une journée difficile|3|Nommez ce que vous ressentez, sans vous juger.|Vous pouvez annuler ou adapter un projet. Que pouvez-vous reporter ?|Choisissez un petit réconfort ou une personne à qui parler.',
        'Évasion sonore|5|Choisissez un son ci-dessous. Revenez tranquillement à ce son quand vous le souhaitez.',
        'Journal de gratitude|1|Si le cœur vous en dit, notez un petit moment que vous avez apprécié aujourd’hui.',
        'Préparer ma consultation|3|Qu’est-ce qui a changé depuis votre dernière visite ?|Qu’est-ce qui compte le plus pour vous maintenant ?|Notez une question à poser lors de votre consultation.',
      ]
  return rows.map((row) => {
    const [title, min, ...steps] = row.split('|')
    return { title, min: Number(min), steps }
  })
}
