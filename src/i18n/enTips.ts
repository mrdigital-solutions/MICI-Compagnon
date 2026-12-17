import type { frTips } from './frTips'

/**
 * Conseils bien-être en anglais. Les conseils propres à la France (ALD, RQTH, Tabac Info
 * Service, afa) sont adaptés à un public international.
 */
export const enTips: Record<keyof typeof frTips, string> = {
  // Conseils généraux
  'tip.stylo-frigo.category': 'Biologics',
  'tip.stylo-frigo.text':
    'Take your pen out of the fridge 15 to 30 minutes before injecting: medication at room temperature stings less.',
  'tip.rotation-sites.category': 'Injection',
  'tip.rotation-sites.text':
    'Change site with every injection and stay at least 3 cm (about 1 in) from the previous spot. Avoid skin that is red, hard or damaged, and keep 5 cm (2 in) away from the navel.',
  'tip.stylo-hors-frigo.category': 'Biologics',
  'tip.stylo-hors-frigo.text':
    'Depending on the treatment, a pen can stay out of the fridge for a certain time (never above 25 °C / 77 °F). The exact duration is in the package leaflet: check it before you travel.',
  'tip.hydratation-gorgees.category': 'Hydration',
  'tip.hydratation-gorgees.text':
    'Drink in small sips throughout the day. If your stools are liquid, salty broth or chamomile tea can help.',
  'tip.boissons-ballonnements.category': 'Hydration',
  'tip.boissons-ballonnements.text':
    'If you feel bloated, cut down on fizzy, very cold or very sugary drinks: choose room-temperature water or herbal tea instead.',
  'tip.repas-fractionnes.category': 'Diet',
  'tip.repas-fractionnes.text':
    'When your gut is sensitive, split your food into 4 or 5 small meals, chew slowly and choose well-cooked vegetables.',
  'tip.alimentation-douce.category': 'Gentle diet',
  'tip.alimentation-douce.text':
    'When your gut is uncomfortable, white rice, ripe bananas, cooked carrots and unsweetened stewed fruit are often well tolerated.',
  'tip.remission-reintroduire.category': 'Remission',
  'tip.remission-reintroduire.text':
    'Outside of flares, avoid staying on an overly strict diet: reintroduce foods one at a time and track how you tolerate them in the Journal.',
  'tip.respiration.category': 'Stress & gut',
  'tip.respiration.text':
    'Stress can make pain worse. 3 minutes of slow breathing (My space button at the top) helps release tension.',
  'tip.sommeil-regulier.category': 'Sleep',
  'tip.sommeil-regulier.text':
    'Going to bed and getting up at regular times helps you recover and limits fatigue, which is common with IBD.',
  'tip.fievre-injection.category': 'Prevention',
  'tip.fievre-injection.text':
    'If you have a fever or an infection, ask your doctor before injecting: the dose may need to be postponed.',
  'tip.signes-poussee.category': 'Flare',
  'tip.signes-poussee.text':
    'Blood in your stools, fever, unusual pain or bowel movements at night: contact your care team without waiting for your next appointment.',
  'tip.anti-inflammatoires.category': 'Medication',
  'tip.anti-inflammatoires.text':
    'Anti-inflammatory painkillers (NSAIDs such as ibuprofen or ketoprofen) can trigger a flare. For pain or fever, ask your doctor or pharmacist first.',
  'tip.corticoides.category': 'Medication',
  'tip.corticoides.text':
    'Never stop corticosteroids suddenly: the dose must be reduced gradually, following the plan given by your doctor.',
  'tip.voyage-isotherme.category': 'Travel',
  'tip.voyage-isotherme.text':
    'When travelling, carry your pens in an insulated pouch (not in direct contact with the ice pack) and keep your prescription with you.',
  'tip.voyage-vaccins.category': 'Travel',
  'tip.voyage-vaccins.text':
    'Before a long-distance trip, see your doctor early: some travel vaccines (yellow fever in particular) must not be given while on immunosuppressants.',
  'tip.soleil-peau.category': 'Sun & skin',
  'tip.soleil-peau.text':
    'Azathioprine (Imuran) and, to a lesser extent, anti-TNF drugs increase the risk of skin cancer: use SPF 50 sunscreen, avoid the midday sun, and see a dermatologist every year.',
  'tip.mouvement-doux.category': 'Gentle exercise',
  'tip.mouvement-doux.text':
    'A 15 to 20-minute walk each day or some gentle stretching eases joint stiffness and lifts your mood.',
  'tip.vaccins-vivants.category': 'Vaccines',
  'tip.vaccins-vivants.text':
    'Live vaccines must not be given while you are on a biologic or an immunosuppressant. Keep your vaccination record up to date in the Labs tab.',
  'tip.fer-b12.category': 'Fatigue',
  'tip.fer-b12.text':
    'Ongoing fatigue can come from a lack of iron, vitamin B12 or vitamin D. Ask whether these should be checked at your next blood test.',
  'tip.os-calcium.category': 'Bones',
  'tip.os-calcium.text':
    'Repeated corticosteroids and a low-calcium diet weaken bones. If you have often taken steroids, talk to your doctor about calcium and vitamin D.',
  'tip.tabac.category': "Smoking & Crohn's",
  'tip.tabac.text':
    "In Crohn's disease, quitting smoking clearly reduces flares and helps treatment work better. Your doctor or a stop-smoking helpline in your country can support you.",
  'tip.ald.category': 'Your rights',
  'tip.ald.text':
    "In many countries, Crohn's disease and UC (ulcerative colitis) are recognised as long-term conditions, which can give access to better coverage or benefits. Ask your doctor or a patient association.",
  'tip.travail.category': 'Work',
  'tip.travail.text':
    'You may be entitled to adjustments at work (toilet access, flexible hours, remote work). Ask your employer, occupational health service or a patient association.',
  'tip.association.category': 'Support',
  'tip.association.text':
    "You are not alone: Crohn's and colitis associations exist in many countries (such as Crohn's & Colitis UK or the Crohn's & Colitis Foundation in the US) and offer support, information and patient groups.",
  'tip.grossesse.category': 'Planning a pregnancy',
  'tip.grossesse.text':
    'Plan a pregnancy with your gastroenterologist: most treatments can be continued, but some (methotrexate) must be stopped well in advance.',
  'tip.journal-declencheurs.category': 'Know yourself',
  'tip.journal-declencheurs.text':
    'Write down your meals and emotions in the Journal: over the weeks, it helps you spot your own triggers.',
  'tip.moral.category': 'Mood',
  'tip.moral.text':
    'Hard days do not last forever: take it one day at a time, and use the Report to talk about it with your doctor.',

  // Conseils personnels (« Pour vous »)
  'tip.p-fievre.category': 'Before your injection',
  'tip.p-fievre.text':
    'You logged a fever or an infection and your injection is coming up: ask your doctor before doing it. You can reschedule it from the calendar.',
  'tip.p-poussee.category': 'Keep an eye on this',
  'tip.p-poussee.text':
    'You logged blood in your stools or bowel movements at night. If this continues or comes with fever or pain, contact your care team.',
  'tip.p-stylo.category.today': 'Injection today',
  'tip.p-stylo.category.tomorrow': 'Injection tomorrow',
  'tip.p-stylo.text':
    'Remember to take the pen out of the fridge 15 to 30 minutes beforehand, and to use a different site from last time.',
  'tip.p-hydratation.category': 'Hydration',
  'tip.p-hydratation.text':
    'Liquid stools make you lose water and salt: drink regularly, including salty broth. If you feel very weak or dizzy, seek medical advice.',
  'tip.p-alimentation.category': 'Sensitive gut',
  'tip.p-alimentation.text':
    'Your gut has been painful lately: have small meals with well-cooked foods (rice, carrots, stewed fruit) and log what you eat in the Journal.',
  'tip.p-moral.category': 'Self-care',
  'tip.p-moral.text':
    'Having a hard day? Try 3 minutes of breathing with the My space button. If it lasts, talking to your doctor can really help.',
  'tip.p-fatigue.category': 'Fatigue',
  'tip.p-fatigue.text':
    'Feeling exhausted? Allow yourself breaks, and if it lasts, ask for iron and vitamin B12 levels at your next blood test.',
  'tip.p-poids.category': 'Weight',
  'tip.p-poids.text':
    'You have lost {kg} kg in a month. A loss of 5% or more should be reported to your gastroenterologist.',
  'tip.p-stock.category': 'Stock',
  'tip.p-stock.text.empty':
    'You have no pens left: remember to go to the pharmacy with your prescription.',
  'tip.p-stock.text.last': 'You have only one pen left: remember to order the next ones.',
  'tip.p-rdv.category': 'GI appointment',
  'tip.p-rdv.text.today':
    'Appointment today: prepare your Report (Report tab) to show how your symptoms have changed.',
  'tip.p-rdv.text.tomorrow':
    'Appointment tomorrow: prepare your Report (Report tab) to show how your symptoms have changed.',
  'tip.p-rdv.text.days':
    'Appointment in {days} days: prepare your Report (Report tab) to show how your symptoms have changed.',
  'tip.p-prise-sang.category': 'Blood test',
  'tip.p-prise-sang.text':
    'Blood test coming up: drink water beforehand, and fast only if you were told to. Then add your results in the Labs tab.',
  'tip.p-grippe.category': 'Flu vaccine',
  'tip.p-grippe.text':
    'It is flu vaccine season, and the vaccine is recommended while on treatment. Once done, add it to your vaccination record (Labs tab).',

  // Carrousel
  'tips.label': 'Wellbeing tips',
  'tips.carousel': 'carousel',
  'tips.forYou': 'For you',
  'tips.forYouCount': 'For you {n} / {total}',
  'tips.count': 'Tip {n} / {total}',
  'tips.disclaimer': 'Wellbeing tip, not medical advice',
  'tips.disclaimerSwipe': 'Wellbeing tip, not medical advice · swipe for more',
  'tips.previous': 'Previous tip',
  'tips.next': 'Next tip',
}
