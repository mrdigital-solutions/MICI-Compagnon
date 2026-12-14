import type { Language } from '../i18n'

export interface Release {
  version: string
  items: string[]
}

/** Nouveautés, de la plus récente à la plus ancienne. Toute version existe dans les deux langues. */
export const CHANGELOG: Record<Language, Release[]> = {
  fr: [
    {
      version: '1.0.0 — déc. 2026',
      items: [
        'Première version sur Google Play, merci à toutes les personnes qui ont testé l’application sur le site.',
        'Vous utilisiez la version du site ? Faites une sauvegarde depuis le site (Paramètres → Sauvegarde), puis restaurez le fichier ici : tout est repris.',
        'Nouveau : aliments déclencheurs (onglet Journal → Aliments), les aliments souvent suivis de journées difficiles.',
        'Nouveau : examens et rendez-vous (onglet Bilans) avec rappels la veille et le jour même.',
        'MICI Premium (facultatif) : import des bilans PDF, courbes, rapport PDF, historique complet, aliments déclencheurs, examens et rendez-vous. Vos données ne sont jamais bloquées.',
      ],
    },
  ],
  en: [
    {
      version: '1.0.0 — Dec 2026',
      items: [
        'First version on Google Play, thank you to everyone who tested the app on the website.',
        'Were you using the website version? Make a backup on the website (Settings → Backup), then restore the file here: everything is carried over.',
        'New: trigger foods (Journal tab → Foods), the foods often followed by difficult days.',
        'New: tests and appointments (Labs tab) with reminders the day before and on the day.',
        'IBD Companion Premium (optional): lab PDF import, charts, PDF report, full history, trigger foods, tests and appointments. Your data is never locked.',
      ],
    },
  ],
}
