import { describe, expect, it } from 'vitest'
import {
  detectWebDevice,
  isWebEnded,
  markPlayMigrationAnswer,
  markPlayMigrationShown,
  shouldShowPlayMigration,
} from './playMigration'

const at = (day: number, hour = 9, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36'

describe('appareil', () => {
  it('distingue Android, iPhone / iPad et ordinateur', () => {
    expect(detectWebDevice(ANDROID, 5)).toBe('android')
    expect(detectWebDevice(IPHONE, 5)).toBe('apple')
    expect(detectWebDevice(MAC, 5)).toBe('apple') // iPad
    expect(detectWebDevice(MAC, 0)).toBe('computer')
    expect(detectWebDevice(WINDOWS, 10)).toBe('computer') // PC à écran tactile
  })
})

describe('fin de la version web', () => {
  it("reste utilisable tout le 22 décembre, puis s'arrête sur Android", () => {
    expect(isWebEnded('android', at(22, 23, 59))).toBe(false)
    expect(isWebEnded('android', at(23, 0))).toBe(true)
  })

  it("ne s'arrête jamais ailleurs, ni dans l'appli Google Play", () => {
    const later = new Date(2028, 0, 1).getTime()
    expect(isWebEnded('apple', later)).toBe(false)
    expect(isWebEnded('computer', later)).toBe(false)
    expect(isWebEnded(null, later)).toBe(false)
  })
})

describe('bulle Google Play', () => {
  it("s'affiche une fois par jour", () => {
    expect(shouldShowPlayMigration(undefined, at(16))).toBe(true)
    const shown = markPlayMigrationShown(undefined, at(16, 22))
    expect(shouldShowPlayMigration(shown, at(16, 23))).toBe(false)
    expect(shouldShowPlayMigration(shown, at(17, 7))).toBe(true)
  })

  it('« Plus tard » la ramène le lendemain', () => {
    const later = markPlayMigrationAnswer(undefined, 'later', at(16))
    expect(later.done).toBe(false)
    expect(shouldShowPlayMigration(later, at(17))).toBe(true)
  })

  it("« C'est fait » arrête les rappels jusqu'à la fin", () => {
    const done = markPlayMigrationAnswer(undefined, 'done', at(16))
    expect(done.done).toBe(true)
    expect(shouldShowPlayMigration(done, at(22, 23))).toBe(false)
  })
})
