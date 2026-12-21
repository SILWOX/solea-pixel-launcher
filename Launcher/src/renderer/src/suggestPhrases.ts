export type SuggestPhraseKind = 'similar' | 'sequel' | 'because' | 'discover'

const FR: Record<SuggestPhraseKind, string[]> = {
  similar: [
    'Ce modpack pourrait vous plaire.',
    'Proche de {{name}}, même envie d’aventure.',
    'Vous avez joué à {{name}} : vous aimerez sûrement ceci.',
    'Même esprit que {{name}}, nouvelle découverte.',
    'Si {{name}} vous plaît, celui-ci aussi.',
    'Une suite naturelle après {{name}}.',
    'Même famille que {{name}}, autre monde.',
    'Pour prolonger le plaisir de {{name}}.',
    'Idéal si vous aimez déjà {{name}}.',
    'Dans la lignée de {{name}}.',
    'Vous retrouverez l’ambiance de {{name}}.',
    'Une belle suite d’idées après {{name}}.'
  ],
  sequel: [
    'La suite directe de {{name}}.',
    'Après {{name}}, le prochain grand défi.',
    'Vous avez joué à {{name}} : voici la suite.',
    'Le chapitre suivant de {{name}}.',
    'Continuez l’aventure commencée sur {{name}}.',
    'Pensé pour les joueurs de {{name}}.',
    'La suite logique de {{name}}.',
    'Encore plus loin après {{name}}.'
  ],
  because: [
    'Ce modpack pourrait vous plaire.',
    'Vous avez joué à {{name}}, tentez celui-ci.',
    'Une autre expérience après {{name}}.',
    'Pour changer d’air après {{name}}.',
    'Inspiré de vos parties sur {{name}}.',
    'À essayer si {{name}} vous a plu.',
    'Une nouvelle aventure après {{name}}.',
    'Choisi d’après vos heures sur {{name}}.',
    'Vous aimerez sûrement cette expérience.',
    'Un autre univers à côté de {{name}}.',
    'Pour découvrir autre chose que {{name}}.',
    'Suggestion liée à {{name}}.'
  ],
  discover: [
    'Ce modpack pourrait vous plaire.',
    'À découvrir sur Solea Pixel.',
    'Une aventure à lancer dès maintenant.',
    'Un pack à essayer cette semaine.',
    'Nouveau monde, nouvelle envie.',
    'Une expérience à ne pas manquer.',
    'Prêt à être installé et joué.',
    'Un bon point de départ aujourd’hui.'
  ]
}

const EN: Record<SuggestPhraseKind, string[]> = {
  similar: [
    'This modpack might be your next favorite.',
    'Close to {{name}}, same adventure mood.',
    'You played {{name}}: you will likely enjoy this.',
    'Same spirit as {{name}}, new discovery.',
    'If you like {{name}}, this one fits too.',
    'A natural next step after {{name}}.',
    'Same family as {{name}}, another world.',
    'Keep the {{name}} feeling going.',
    'A strong pick if you already like {{name}}.',
    'In the same line as {{name}}.',
    'You will recognize the {{name}} vibe.',
    'More of what you enjoyed in {{name}}.'
  ],
  sequel: [
    'The direct sequel to {{name}}.',
    'After {{name}}, the next big challenge.',
    'You played {{name}}: here is what follows.',
    'The next chapter after {{name}}.',
    'Continue the adventure started in {{name}}.',
    'Made for {{name}} players.',
    'The logical next pack after {{name}}.',
    'Go further after {{name}}.'
  ],
  because: [
    'This modpack might be your next favorite.',
    'You played {{name}}, try this one.',
    'Another experience after {{name}}.',
    'A change of pace after {{name}}.',
    'Picked from your time on {{name}}.',
    'Worth a try if {{name}} clicked for you.',
    'A new adventure after {{name}}.',
    'Suggested from your hours on {{name}}.',
    'You will likely enjoy this experience.',
    'Another world next to {{name}}.',
    'Something different from {{name}}.',
    'A suggestion tied to {{name}}.'
  ],
  discover: [
    'This modpack might be your next favorite.',
    'Discover it on Solea Pixel.',
    'An adventure ready to launch.',
    'A pack worth trying this week.',
    'New world, new mood.',
    'An experience not to miss.',
    'Ready to install and play.',
    'A good place to start today.'
  ]
}

function hashSeed(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

export function suggestPhrase(
  kind: SuggestPhraseKind,
  packId: string,
  sourceName: string,
  locale: string
): string {
  const bank = (locale === 'fr' ? FR : EN)[kind]
  const line = bank[hashSeed(`${kind}:${packId}:${sourceName}`) % bank.length] ?? bank[0]!
  return line.replaceAll('{{name}}', sourceName)
}

export function phraseKindFromReason(
  reasonKey: 'portal.suggestBecause' | 'portal.suggestSequel' | 'portal.suggestSimilar' | 'portal.suggestDiscover'
): SuggestPhraseKind {
  if (reasonKey === 'portal.suggestSequel') return 'sequel'
  if (reasonKey === 'portal.suggestSimilar') return 'similar'
  if (reasonKey === 'portal.suggestDiscover') return 'discover'
  return 'because'
}
