import { facilities, starterFacilities } from './facilities';
import { coaches } from './coaches';
import { statKeys } from './players';
import { sponsors } from './sponsors';
import { backgrounds, heroineIds, type Expression, type HeroineId } from './heroines';

type Character = HeroineId | 'protagonist' | 'awakened';
const expressions = ['normal', 'happy', 'shy', 'serious'] as const;
const root = './assets';
const portraitIds = Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, '0'));

function paths(ids: readonly string[], folder: string, extension: string): Record<string, string> {
  return Object.fromEntries(ids.map(id => [id, `${root}/${folder}/${id}.${extension}`]));
}

const characters: Character[] = [...heroineIds, 'protagonist', 'awakened'];
export const assetManifest = {
  characters: Object.fromEntries(characters.map(id => [
    id, paths(id === 'protagonist' || id === 'awakened' ? ['normal'] : expressions, `characters/${id}`, 'png'),
  ])),
  backgrounds: paths(backgrounds, 'backgrounds', 'webp'),
  cg: paths([...heroineIds, 'champion', 'graduation'], 'cg', 'webp'),
  portraits: paths(portraitIds, 'portraits/players', 'png'),
  facilities: paths(facilities.map(f => f.id), 'facilities', 'png'),
  campusGroundTall: './assets/backgrounds/campus_build_tall.webp',
  campusGround: './assets/backgrounds/campus_build.webp',
  anchors: `${root}/facilities/facilityAnchors.json`,
  ui: paths(['logo', 'trophy', 'R', 'SR', 'SSR'], 'ui', 'svg'),
};

/** Optional artwork. Pass each path to assetSources with a V1 alternate when available. */
export const v2Assets = {
  starterFacilities: paths(starterFacilities.map(f => f.id), 'facilities', 'png'),
  trainingIcons: paths(statKeys, 'training', 'png'),
  backgrounds: paths(['locker_room', 'stadium_match', 'training_ground'], 'backgrounds', 'webp'),
  matchCutin: `${root}/match/cutin_finisher_bg.webp`,
  tournamentBadges: paths(['school_league', 'city_cup', 'national_cup', 'world_cup'], 'ui/tiers', 'png'),
  sponsors: paths(sponsors.map(s => s.id), 'sponsors', 'png'),
  coaches: paths(coaches.filter(c => c.tier > 0).map(c => c.id), 'portraits/coaches', 'png'),
};

const silhouette = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
  + '<rect width="100" height="100" fill="#e7f6f5"/>'
  + '<path d="M10 100a40 36 0 0 1 80 0" fill="#619f99"/>'
  + '<circle cx="50" cy="39" r="20" fill="#619f99"/></svg>';
const fallback = 'data:image/svg+xml,' + encodeURIComponent(silhouette);

/** The renderer can preload in order and display the first resolved source. */
export function assetSources(path?: string, alternate?: string): string[] {
  return [...new Set([path, alternate, fallback].filter((s): s is string => !!s))];
}

// A same-version art update must bypass the launcher's one-hour image cache.
// Keep the physical paths and the IDs stored in existing saves unchanged.
export function cgSources(id: string, alternate?: string) {
  const path = assetManifest.cg[id];
  return assetSources(path && path + '?art=academy-2', alternate);
}

export function characterSources(id: Character, expression: Expression = 'normal') {
  const art = assetManifest.characters[id];
  return assetSources(art[expression], art.normal);
}
