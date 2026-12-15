import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Environnement « node » : stockage local et fenêtre minimaux
class MemStorage {
  private m = new Map<string, string>()
  get length() { return this.m.size }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null }
  setItem(k: string, v: string) { this.m.set(k, String(v)) }
  removeItem(k: string) { this.m.delete(k) }
  clear() { this.m.clear() }
  key(i: number) { return [...this.m.keys()][i] ?? null }
}
const localStorage = new MemStorage()
const win = { localStorage, matchMedia: undefined as unknown } as unknown as Window & typeof globalThis
;(globalThis as unknown as { window: Window }).window = win

const sent = () =>
  (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map(
    (c) => JSON.parse((c[1] as RequestInit).body as string).k as string[],
  )

async function run(standalone = false) {
  vi.resetModules()
  win.matchMedia = vi.fn().mockReturnValue({ matches: standalone }) as unknown as typeof window.matchMedia
  const { countOpening } = await import('./usageCount')
  countOpening()
  await new Promise((r) => setTimeout(r, 0))
}

describe('countOpening (compteur sans identifiant)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubEnv('DEV', false)
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 })) as unknown as typeof fetch
  })
  afterEach(() => vi.unstubAllEnvs())

  it('première visite dans le navigateur : ouverture + nouveau, une seule fois par jour', async () => {
    await run()
    await run()
    expect(sent()).toEqual([['open_web', 'new_web']])
  })

  it("installation de l'appli web après une visite : compte l'installation, pas un nouveau visiteur", async () => {
    await run()
    localStorage.removeItem('mici-count-day') // un autre jour
    await run(true)
    expect(sent()[1]).toEqual(['open_pwa', 'install_pwa'])
  })

  it("utilisateur d'avant le compteur : seulement l'ouverture, jamais compté comme nouveau", async () => {
    localStorage.setItem('mici-lang', 'fr')
    await run(true)
    expect(sent()).toEqual([['open_pwa']])
  })

  it("essai gratuit démarré au chargement : la personne est bien comptée comme nouvelle", async () => {
    localStorage.setItem('mici_trial_start', '1')
    await run()
    expect(sent()).toEqual([['open_web', 'new_web']])
  })

  it("n'envoie aucun identifiant", async () => {
    await run()
    const body = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body as string
    expect(Object.keys(JSON.parse(body))).toEqual(['k'])
  })

  it('hors connexion : rien n\'est marqué, on réessaie à la prochaine ouverture', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('offline')) as unknown as typeof fetch
    await run()
    expect(localStorage.getItem('mici-count-day')).toBeNull()
  })
})
