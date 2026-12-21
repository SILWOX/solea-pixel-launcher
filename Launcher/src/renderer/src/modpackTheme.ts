/** PORTAL UI | Solea Pixel Launcher. */
import palWall from './assets/modpacks/palamod/wallpaper.png?url'
import palIcon from './assets/modpacks/palamod/icon.png?url'
import palBanner from './assets/modpacks/palamod/banner.png?url'
import wsWall from './assets/modpacks/wither-storm/wallpaper.png?url'
import wsIcon from './assets/modpacks/wither-storm/icon.png?url'
import wsBanner from './assets/modpacks/wither-storm/banner.png?url'
import mtWall from './assets/modpacks/mythic-trials-1/wallpaper.png?url'
import mtIcon from './assets/modpacks/mythic-trials-1/icon.png?url'
import mtBanner from './assets/modpacks/mythic-trials-1/banner.png?url'
import mt2Wall from './assets/modpacks/mythic-trials-2/wallpaper.png?url'
import mt2Icon from './assets/modpacks/mythic-trials-2/icon.png?url'
import mt2Banner from './assets/modpacks/mythic-trials-2/banner.png?url'
import aeWall from './assets/modpacks/aeloria/wallpaper.png?url'
import aeIcon from './assets/modpacks/aeloria/icon.png?url'
import aeBanner from './assets/modpacks/aeloria/banner.png?url'
import soWall from './assets/modpacks/solea-optimised/wallpaper.png?url'
import soIcon from './assets/modpacks/solea-optimised/icon.png?url'
import soBanner from './assets/modpacks/solea-optimised/banner.png?url'
import baWall from './assets/modpacks/bloodalypse/wallpaper.jpg?url'
import baIcon from './assets/modpacks/bloodalypse/icon.png?url'
import baBanner from './assets/modpacks/bloodalypse/banner.png?url'
import emWall from './assets/modpacks/earthmc/wallpaper.png?url'
import emIcon from './assets/modpacks/earthmc/icon.jpg?url'
import emBanner from './assets/modpacks/earthmc/banner.png?url'

export type ModpackIdUi =
  | 'palamod-recreated'
  | 'wither-storm'
  | 'mythic-trials-1'
  | 'mythic-trials-2'
  | 'aeloria'
  | 'solea-optimised'
  | 'bloodalypse'
  | 'earthmc'

/** Par pack : wallpaper (fond) · sidebarIcon/logo (icône portail) · banner (page pack). */
export const MODPACK_THEME: Record<
  ModpackIdUi,
  {
    wallpaper: string
    /** Logo carré du pack (carrousel portail, sidebar, etc.). */
    sidebarIcon: string
    /** Bannière texte affichée sur la page pack. */
    banner: string
    themeClass: string
  }
> = {
  'palamod-recreated': {
    wallpaper: palWall,
    sidebarIcon: palIcon,
    banner: palBanner,
    themeClass: 'theme-palamod'
  },
  'wither-storm': {
    wallpaper: wsWall,
    sidebarIcon: wsIcon,
    banner: wsBanner,
    themeClass: 'theme-wither-storm'
  },
  'mythic-trials-1': {
    wallpaper: mtWall,
    sidebarIcon: mtIcon,
    banner: mtBanner,
    themeClass: 'theme-mythic-trials-1'
  },
  'mythic-trials-2': {
    wallpaper: mt2Wall,
    sidebarIcon: mt2Icon,
    banner: mt2Banner,
    themeClass: 'theme-mythic-trials-2'
  },
  aeloria: {
    wallpaper: aeWall,
    sidebarIcon: aeIcon,
    banner: aeBanner,
    themeClass: 'theme-aeloria'
  },
  'solea-optimised': {
    wallpaper: soWall,
    sidebarIcon: soIcon,
    banner: soBanner,
    themeClass: 'theme-solea-optimised'
  },
  bloodalypse: {
    wallpaper: baWall,
    sidebarIcon: baIcon,
    banner: baBanner,
    themeClass: 'theme-bloodalypse'
  },
  earthmc: {
    wallpaper: emWall,
    sidebarIcon: emIcon,
    banner: emBanner,
    themeClass: 'theme-earthmc'
  }
}

export function isModpackId(s: string): s is ModpackIdUi {
  return (
    s === 'palamod-recreated' ||
    s === 'wither-storm' ||
    s === 'mythic-trials-1' ||
    s === 'mythic-trials-2' ||
    s === 'aeloria' ||
    s === 'solea-optimised' ||
    s === 'bloodalypse' ||
    s === 'earthmc'
  )
}

/** Clé i18n `home.lead.<id>` — description d’accueil propre à chaque modpack. */
export const MODPACK_HOME_LEAD_KEY: Record<ModpackIdUi, string> = {
  'palamod-recreated': 'home.lead.palamod-recreated',
  'wither-storm': 'home.lead.wither-storm',
  'mythic-trials-1': 'home.lead.mythic-trials-1',
  'mythic-trials-2': 'home.lead.mythic-trials-2',
  aeloria: 'home.lead.aeloria',
  'solea-optimised': 'home.lead.solea-optimised',
  bloodalypse: 'home.lead.bloodalypse',
  earthmc: 'home.lead.earthmc'
}
