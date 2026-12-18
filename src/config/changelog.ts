import type { Language } from '../i18n'

export interface Release {
  version: string
  /** `playOnly` / `webOnly` : phrase propre à l'appli Google Play, ou à l'application web */
  items: (string | { playOnly: string } | { webOnly: string })[]
}

/** Nouveautés, de la plus récente à la plus ancienne. Toute version existe dans les deux langues. */
export const CHANGELOG: Record<Language, Release[]> = {
  fr: [
    {
      version: '1.2.0 — déc. 2026',
      items: [
        'Nouveau : perfusion IV (Remicade, Entyvio…). Dans Paramètres → Mes traitements, choisissez « Perfusion IV » : intervalle en semaines, heure, hôpital, service et rappel 7 jours avant.',
        'Nouveau : suivi d’un proche ou d’un enfant. Dans « Mon profil santé », indiquez pour qui est le suivi ; le journal et le calendrier s’adaptent.',
        'Analyses : courbes plus lisibles, et nouvelle vue « Tous les marqueurs » pour voir toutes vos analyses sur un même graphique, chacune de sa couleur.',
        'Analyses : glycémie et HbA1c reconnues.',
        'Rapport PDF : pour chaque analyse, l’historique de vos derniers résultats et une petite courbe.',
      ],
    },
    {
      version: '1.1.0 — déc. 2026',
      items: [
        'Nouveau : « Mon profil santé ». Choisissez une ou plusieurs maladies (Crohn, RCH, spondyloarthrite, psoriasis…) et le journal s’adapte.',
        'Nouveau : carte des douleurs dans le journal. Touchez une zone du corps et notez la douleur.',
        'Nouveau : « Ma bulle » remplace « Calme », avec 12 exercices, des sons de nature et une voix guidée au choix.',
        'Rapport : comparaison entre deux prises, et signes à présenter en premier selon le spécialiste.',
        'Score de Harvey-Bradshaw : choisissez « Maladie de Crohn » dans « Mon profil santé » pour l’afficher, vos anciennes journées sont reprises.',
        'Paramètres et première ouverture plus simples.',
      ],
    },
    {
      version: '1.0.1 — déc. 2026',
      items: [
        { playOnly: 'Essai gratuit de 10 jours : à la première ouverture, tout est accessible sans rien payer. Ensuite, seules les fonctions Premium sont floutées ; vos données restent visibles.' },
        { webOnly: 'Nouveau sur iPhone, iPad et ordinateur : MICI Premium (facultatif), avec 10 jours pour tout essayer sans rien payer. Ensuite, seules les fonctions Premium sont floutées ; vos données sont conservées.' },
        'Nouveau : mode « 2 stylos par prise » (Paramètres), pour injecter dans les deux cuisses (ou des deux côtés du ventre). Le stock baisse de 2 à chaque prise.',
        'Nouveau : les examens et rendez-vous sont aussi sur le Calendrier, avec un repère sur le mois.',
        'Nouveau : plus de spécialistes (rhumatologue, dermatologue, ophtalmologue, proctologue, nutritionniste, psychologue).',
        'Nouveau : à la première ouverture, vous pouvez importer votre sauvegarde pour retrouver vos données.',
        { playOnly: 'Nouveau : quand une mise à jour sort sur Google Play, l’application vous la propose.' },
      ],
    },
    {
      version: '1.0.0 — déc. 2026',
      items: [
        'Première version sur Google Play, merci à toutes les personnes qui ont testé l’application sur le site.',
        { playOnly: 'Vous utilisiez la version du site ? Faites une sauvegarde depuis le site (Paramètres → Sauvegarde), puis restaurez le fichier ici : tout est repris.' },
        'Nouveau : aliments déclencheurs (onglet Journal → Aliments), les aliments souvent suivis de journées difficiles.',
        'Nouveau : examens et rendez-vous (onglet Bilans) avec rappels la veille et le jour même.',
        'MICI Premium (facultatif) : import des bilans PDF, courbes, rapport PDF, historique complet, aliments déclencheurs, examens et rendez-vous. Vos données ne sont jamais bloquées.',
      ],
    },
  ],
  en: [
    {
      version: '1.2.0 — Dec 2026',
      items: [
        'New: IV infusions (Remicade, Entyvio…). In Settings → Treatments, choose "IV infusion": interval in weeks, time, hospital, unit and a reminder 7 days before.',
        'New: caring for a loved one or a child. In "Health profile", say who the tracking is for; the journal and calendar adapt.',
        'Labs: clearer charts, and a new "All markers" view to see all your tests on one chart, each in its own colour.',
        'Labs: blood sugar (glucose) and HbA1c are recognised.',
        'PDF report: for each test, the history of your latest results and a small chart.',
      ],
    },
    {
      version: '1.1.0 — Dec 2026',
      items: [
        'New: "Health profile". Choose one or more conditions (Crohn’s, UC, spondyloarthritis, psoriasis…) and your journal adapts.',
        'New: pain map in the journal. Tap a body area and rate your pain.',
        'New: "My space" replaces "Calm", with 12 exercises, nature sounds and an optional voice guide.',
        'Report: comparison between doses, and the signs to show first depending on the specialist.',
        'Harvey-Bradshaw score: choose "Crohn’s disease" in "Health profile" to show it, your earlier days are included.',
        'Simpler settings and first launch.',
      ],
    },
    {
      version: '1.0.1 — Dec 2026',
      items: [
        { playOnly: 'Free 10-day trial: on first launch, everything is unlocked and there is nothing to pay. After that, only Premium features are blurred; your data stays visible.' },
        { webOnly: 'New on iPhone, iPad and computer: Premium (optional), with 10 days to try everything with nothing to pay. After that, only Premium features are blurred; your data is kept.' },
        'New: "2 pens per dose" mode (Settings), to inject in both thighs (or both sides of the abdomen). Your stock goes down by 2 each dose.',
        'New: tests and appointments are also on the Calendar, with a marker on the month.',
        'New: more specialists (rheumatologist, dermatologist, ophthalmologist, proctologist, nutritionist, psychologist).',
        'New: on first launch, you can import your backup to get your data back.',
        { playOnly: 'New: when an update is released on Google Play, the app offers it to you.' },
      ],
    },
    {
      version: '1.0.0 — Dec 2026',
      items: [
        'First version on Google Play, thank you to everyone who tested the app on the website.',
        { playOnly: 'Were you using the website version? Make a backup on the website (Settings → Backup), then restore the file here: everything is carried over.' },
        'New: trigger foods (Journal tab → Foods), the foods often followed by difficult days.',
        'New: tests and appointments (Labs tab) with reminders the day before and on the day.',
        'IBD Companion Premium (optional): lab PDF import, charts, PDF report, full history, trigger foods, tests and appointments. Your data is never locked.',
      ],
    },
  ],
}
