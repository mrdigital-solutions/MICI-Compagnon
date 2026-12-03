import type { Language } from '../i18n'

export interface Release {
  version: string
  items: string[]
}

/** Nouveautés, de la plus récente à la plus ancienne. Toute version existe dans les deux langues. */
export const CHANGELOG: Record<Language, Release[]> = {
  fr: [
    {
      version: '1.6.1 — 3 déc.',
      items: [
        'Une petite bulle vous demande votre avis sur l’application, une seule fois, avec au plus une relance deux semaines plus tard. Un mot, même court, m’aide à l’améliorer.',
        'La bulle de soutien est plus discrète : elle n’apparaît plus à chaque ouverture, seulement après quelques semaines d’usage ou après un moment utile (rapport exporté, injection notée), et jamais le même jour que la bulle d’avis.',
        'Compteurs anonymes sur les boutons d’avis et de soutien, sans aucune donnée personnelle, pour savoir si ces messages servent.',
      ],
    },
    {
      version: '1.6 — 23 nov.',
      items: [
        'L’application existe maintenant en anglais (« IBD Companion »). Choisissez Français ou English avec les drapeaux, à la première ouverture ou tout en haut des Paramètres. Le rapport PDF, les notifications et le rappel d’agenda suivent la langue choisie.',
        'Carte Urgence : le message d’accès aux toilettes peut être montré en français ou en anglais, pratique en voyage, sans changer la langue de l’application.',
        'Paramètres : nouveau bouton « Donner mon avis ou une idée » qui ouvre une conversation Messenger avec la page MICI Compagnon, pour nous écrire une suggestion, un souci ou une question.',
      ],
    },
    {
      version: '1.5 — 20 nov.',
      items: [
        'Notes & questions (onglet Journal) : une liste « Questions pour mon médecin » à cocher une fois posées, un bloc-notes libre, et toutes les notes du journal retrouvables avec une recherche.',
        'Rapport Médecin : vos questions à poser apparaissent en tête du rapport. Les notes du journal peuvent y être ajoutées si vous le souhaitez.',
        'Conseils « Pour vous » : selon votre situation (injection demain, fièvre, selles liquides, stock bas, RDV proche, vaccin grippe…).',
        'Conseils enrichis (28 au lieu de 16), un conseil du jour différent chaque jour, défilement plus lent qui s’arrête quand on touche, et on peut glisser du doigt.',
        'Suivi du poids : notez votre poids dans le journal, le Rapport Médecin affiche son évolution et signale une perte de 5 % ou plus.',
        'Score de Harvey-Bradshaw : calculé automatiquement à partir du journal (avec les nouveaux « Autres signes » : aphtes, fissure, fistule…), avec sa courbe dans le Rapport.',
        'Carnet de vaccination (onglet Bilans) : grippe, Covid, pneumocoque, zona, DTP, hépatite B, avec les rappels à faire et la liste des vaccins vivants interdits sous traitement.',
        'Décaler une injection : on peut maintenant l’avancer, pas seulement la reporter. Une injection en retard ne peut plus être reportée à une date déjà passée.',
        'Paramètres : stock de stylos et prochains rendez-vous mieux présentés.',
      ],
    },
    {
      version: '1.4.2 — 19 nov.',
      items: [
        'Installation plus simple : le bandeau « Installer » s’affiche maintenant sur tous les téléphones, avec la marche à suivre adaptée (iPhone, Android, ou lien ouvert depuis Facebook / Instagram).',
        'Paramètres : nouveau bouton « Comment installer l’application ? » qui explique pas à pas l’installation sur Android, sur iPhone et depuis Facebook / Instagram.',
        'Notifications : si elles sont bloquées, les Paramètres expliquent maintenant comment les réactiver (navigateur, Android, iPhone), et l’état se met à jour tout seul au retour dans l’application.',
      ],
    },
    {
      version: '1.4 — 18 nov.',
      items: [
        'Zones d’injection préférées (Paramètres) : toutes les zones, cuisses uniquement ou ventre uniquement. La rotation suggérée respecte votre choix.',
        'Carte Urgence : l’onglet s’appelle désormais « Toilettes & Priorité » : il contient le message d’accès aux toilettes et la photo de votre carte de priorité (CMI ou carte AFA).',
        'Enregistrement plus fiable : plus de bouton bloqué sur « Enregistrement… ». Un message clair s’affiche si l’app doit être fermée puis rouverte.',
        'Au programme aujourd’hui : à l’ouverture, un rappel de ce qui est prévu dans la journée (injection, prise, rendez-vous).',
        'Nouvelle icône et nouveau logo, plus lisibles sur l’écran d’accueil.',
      ],
    },
    {
      version: '1.3 — 18 nov.',
      items: [
        'Sauvegarde complète : les PDF des bilans et la photo de la carte de priorité sont désormais inclus, avec confirmation avant toute restauration.',
        'Traitements oraux (Imurel, Rinvoq…) : plus de zone d’injection ni de stock de stylos.',
        'Dose correcte pour chaque traitement et courbe « fin de dose » adaptée à la durée de votre cycle.',
        'Bilans : normes selon le sexe, lecture des PDF plus fiable (date de naissance ignorée, unités converties).',
        'Rappels à l’heure de votre choix, zoom autorisé, application plus légère et plus rapide à ouvrir.',
        'Première ouverture : même choix du traitement que dans les Paramètres, avec un 2e traitement optionnel (combothérapie) juste en dessous.',
        'Au premier bilan, choix Femme / Homme (facultatif) pour comparer vos résultats aux bonnes normes.',
      ],
    },
    {
      version: '1.2 — 17 nov.',
      items: [
        'Combothérapie : possibilité d’ajouter un 2e traitement (ex : Humira + Méthotrexate, Infliximab + Imurel) dans Paramètres et sur le Calendrier.',
        'Carte Urgence améliorée : onglets séparés Carte Toilettes & Fiche Secours (groupe sanguin, allergies, proche à prévenir).',
        'Ajout de votre carte de priorité (AFA / CMI) en photo avec affichage plein écran.',
        'Journal : suivi des migraines (0 à 5), aliments suspectés et tags Virus / Antibiotiques comptés dans le Rapport Médecin.',
        'Textes et compteurs agrandis sur mobile + installation en 1 clic.',
      ],
    },
    {
      version: '1.1 — 16 nov.',
      items: [
        'Import PDF automatique amélioré (conservation du PDF original hors-ligne + détection Calprotectine).',
        'Conseils bien-être illustrés et pause respiration calme.',
      ],
    },
  ],
  en: [
    {
      version: '1.6.1 — Dec 3',
      items: [
        'A small bubble asks for your feedback on the app, once, with at most one reminder two weeks later. A short note, even a few words, helps me improve it.',
        'The support bubble is more discreet: it no longer shows on every launch, only after a few weeks of use or after a useful moment (report exported, injection logged), and never on the same day as the feedback bubble.',
        'Anonymous counters on the feedback and support buttons, with no personal data at all, to know whether these messages are useful.',
      ],
    },
    {
      version: '1.6 — Nov 23',
      items: [
        'The app is now available in English (“IBD Companion”). Choose Français or English with the flags, on first launch or at the very top of Settings. The PDF report, notifications and calendar reminder follow the chosen language.',
        'Emergency card: the toilet access message can be shown in French or English, handy when travelling, without changing the app language.',
        'Settings: new “Share feedback or an idea” button that opens a Messenger conversation with our page, to send us a suggestion, a problem or a question.',
      ],
    },
    {
      version: '1.5 — Nov 20',
      items: [
        'Notes & questions (Journal tab): a “Questions for my doctor” list to check off once asked, a free notepad, and all your journal notes, easy to find with a search.',
        'Doctor’s report: your open questions appear at the top of the report. Journal notes can be added if you wish.',
        '“For you” tips based on your situation (injection tomorrow, fever, liquid stools, low stock, upcoming appointment, flu vaccine…).',
        'More tips (28 instead of 16), a different tip of the day every day, slower scrolling that stops when you touch it, and you can swipe.',
        'Weight tracking: log your weight in the journal; the Doctor’s report shows how it changes and flags a loss of 5% or more.',
        'Harvey-Bradshaw Index: calculated automatically from the journal (with the new “Other signs”: mouth ulcers, fissure, fistula…), with its chart in the Report.',
        'Vaccination record (Labs tab): flu, Covid, pneumococcal, shingles, DTP, hepatitis B, with boosters due and the list of live vaccines to avoid while on treatment.',
        'Reschedule an injection: you can now bring it forward, not only postpone it. An overdue injection can no longer be moved to a past date.',
        'Settings: clearer layout for pen stock and upcoming appointments.',
      ],
    },
    {
      version: '1.4.2 — Nov 19',
      items: [
        'Easier installation: the “Install” banner now appears on all phones, with steps adapted to yours (iPhone, Android, or a link opened from Facebook / Instagram).',
        'Settings: new “How do I install the app?” button with step-by-step instructions for Android, iPhone, and Facebook / Instagram.',
        'Notifications: if they are blocked, Settings now explain how to turn them back on (browser, Android, iPhone), and the status updates by itself when you return to the app.',
      ],
    },
    {
      version: '1.4 — Nov 18',
      items: [
        'Preferred injection sites (Settings): all sites, thighs only or abdomen only. The suggested rotation follows your choice.',
        'Emergency card: the tab is now called “Toilet & priority”: it contains the toilet access message and the photo of your priority card.',
        'More reliable saving: no more button stuck on “Saving…”. A clear message appears if the app needs to be closed and reopened.',
        'Today’s schedule: when you open the app, a reminder of what is planned for the day (injection, dose, appointment).',
        'New icon and new logo, easier to read on the home screen.',
      ],
    },
    {
      version: '1.3 — Nov 18',
      items: [
        'Full backup: lab PDFs and the photo of your priority card are now included, with a confirmation before any restore.',
        'Oral treatments (azathioprine, Rinvoq…): no more injection site or pen stock.',
        'Correct dose for each treatment, and an “end of dose” chart adapted to the length of your cycle.',
        'Lab results: reference ranges by sex, more reliable PDF reading (date of birth ignored, units converted).',
        'Reminders at the time you choose, zoom allowed, a lighter app that opens faster.',
        'First launch: same treatment choice as in Settings, with an optional 2nd treatment (combination therapy) just below.',
        'On your first lab results, choose Female / Male (optional) to compare your results with the right ranges.',
      ],
    },
    {
      version: '1.2 — Nov 17',
      items: [
        'Combination therapy: you can add a 2nd treatment (e.g. Humira + methotrexate, infliximab + azathioprine) in Settings and on the Calendar.',
        'Improved Emergency card: separate tabs for the toilet card & medical ID (blood type, allergies, emergency contact).',
        'Add a photo of your priority card, with full-screen display.',
        'Journal: migraine tracking (0 to 5), suspected foods, and Virus / Antibiotics tags counted in the Doctor’s report.',
        'Larger text and counters on mobile + 1-click install.',
      ],
    },
    {
      version: '1.1 — Nov 16',
      items: [
        'Improved automatic PDF import (original PDF kept offline + calprotectin detection).',
        'Illustrated wellbeing tips and a calm breathing break.',
      ],
    },
  ],
}
