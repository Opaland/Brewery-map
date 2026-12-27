/** Ce que `outils/verification-age.ts` prend de `jsdom`, qui n'apporte pas ses types (S620). */
declare module 'jsdom' {
  export class VirtualConsole {
    on(evenement: string, suite: (erreur: unknown) => void): this
  }
  export class JSDOM {
    constructor(html: string, options?: { virtualConsole?: VirtualConsole })
    readonly window: Window & { readonly FormData: typeof FormData }
  }
}
