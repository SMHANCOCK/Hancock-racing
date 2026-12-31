// World Cup personal cosmetics and their server-owned achievement IDs.
// Team-kit identities also remain stable across offline and online modes.
export const WORLD_CUP_FINISH_UNLOCK='world-cup-finish';
export const WORLD_CUP_GOLD_UNLOCK='world-cup-gold';
// Server-only: deliberately excluded from WORLD_CUP_UNLOCKS, which is the
// device-local solo reward allowlist. Skin and achievement share this ID.
export const WORLD_CUP_ONLINE_CHAMPION='world-cup-online-champion';
export const GOLD_PAINT_FINISH='gold';
export const GOLD_PAINT_COLOUR='#d6a72e';
export const WORLD_CUP_NATION_PAINTS=Object.freeze({
 england:'#ffffff',argentina:'#69b9e9',brazil:'#f8d117',spain:'#c60b1e',italy:'#0066ad',
 france:'#123d80',japan:'#f8f8f4',germany:'#f4f1e8',portugal:'#a81925'
});
export const WORLD_CUP_NATIONAL_SKINS=Object.freeze(Object.keys(WORLD_CUP_NATION_PAINTS).map(nation=>'football-'+nation+'-kit'));
export const isWorldCupNationalSkin=value=>WORLD_CUP_NATIONAL_SKINS.includes(value);
export const worldCupNationUnlock=nation=>Object.hasOwn(WORLD_CUP_NATION_PAINTS,nation)?'world-cup-nation-'+nation:'';
export const nationForWorldCupSkin=skin=>isWorldCupNationalSkin(skin)?skin.slice('football-'.length,-'-kit'.length):'';
export const worldCupSkinUnlock=skin=>worldCupNationUnlock(nationForWorldCupSkin(skin));
export const WORLD_CUP_NATION_UNLOCKS=Object.freeze(Object.keys(WORLD_CUP_NATION_PAINTS).map(worldCupNationUnlock));
export const WORLD_CUP_UNLOCKS=Object.freeze([WORLD_CUP_FINISH_UNLOCK,WORLD_CUP_GOLD_UNLOCK,...WORLD_CUP_NATION_UNLOCKS]);
export const worldCupNationName=nation=>Object.hasOwn(WORLD_CUP_NATION_PAINTS,nation)?nation[0].toUpperCase()+nation.slice(1):'';
