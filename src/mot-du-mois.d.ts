// Le dernier mot du mois accepté, rendu au build par `build/mot-du-mois.ts`
// (S381). Seuls le mois, la date de rédaction et le texte y sont : la forme
// de `MotDuMoisPublie` (`src/core/mot-du-mois.ts`), que `tsc` confronte au
// composant `MotDuMois` qui la reçoit. Une déclaration de module ne peut pas
// importer un chemin relatif, d'où la forme écrite ici.
declare module 'virtual:mot-du-mois' {
  const mot: { mois: string; redigeLe: string; texte: string } | null
  export default mot
}
