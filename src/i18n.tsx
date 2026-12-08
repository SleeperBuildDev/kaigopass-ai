import React, { createContext, useContext, useEffect, useState } from 'react'

export type Lang = 'my' | 'en'

export type BiText = {
  my: string
  en: string
}

interface LangContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  toggleLang: () => void
  t: (text: BiText) => string
}

const LangContext = createContext<LangContextValue | null>(null)

export function LangProvider({
  children,
  storageKey = 'site-lang',
}: {
  children: React.ReactNode
  storageKey?: string
}) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (saved === 'en' || saved === 'my') return saved
    } catch {
      // ignore storage errors
    }
    return 'my'
  })

  useEffect(() => {
    document.documentElement.lang = lang === 'my' ? 'my' : 'en'
    try {
      localStorage.setItem(storageKey, lang)
    } catch {
      // ignore storage errors
    }
  }, [lang, storageKey])

  const setLang = (next: Lang) => setLangState(next)
  const toggleLang = () => setLangState((prev) => (prev === 'my' ? 'en' : 'my'))
  const t = (text: BiText) => (lang === 'my' ? text.my : text.en)

  return (
    <LangContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLang() {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useLang must be used inside LangProvider')
  return ctx
}
