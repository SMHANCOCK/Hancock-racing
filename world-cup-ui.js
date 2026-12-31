import {WORLD_CUP_NATIONS,WORLD_CUP_COLOURS,WORLD_CUP_ROUNDS,nationName} from './online-relay/world-cup.js';
export const WORLD_CUP_BADGE='menu-assets/world-cup-logo.webp?v=1';
export const WORLD_CUP_FLAGS=Object.freeze({england:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',argentina:'🇦🇷',brazil:'🇧🇷',spain:'🇪🇸',italy:'🇮🇹',france:'🇫🇷',japan:'🇯🇵',germany:'🇩🇪',portugal:'🇵🇹'});
export const nationLabel=n=>WORLD_CUP_FLAGS[n]?WORLD_CUP_FLAGS[n]+' '+nationName(n):nationName(n)||'TBD';
export function fillWorldCupNations(select){if(!select||select.options.length)return;for(const nation of WORLD_CUP_NATIONS){const o=document.createElement('option');o.value=nation;o.textContent=nationLabel(nation);select.append(o)}}
export function worldCupLabel(s){return s?.complete?s.phase==='champion'?'WORLD CHAMPIONS':s.phase==='abandoned'?'TOURNAMENT ENDED':'WORLD CUP COMPLETE':s?.round?'WORLD CUP · '+s.round.toUpperCase():''}
export function renderWorldCupBracket(root,s){
 if(!root)return;root.replaceChildren();
 if(!s?.rounds)return;
 const heading=document.createElement('h3');heading.textContent=s.complete&&s.champion?nationLabel(s.champion)+' · CHAMPION':'WORLD CUP KNOCKOUT';root.append(heading);
 const grid=document.createElement('div');grid.className='worldCupBracketGrid';
 for(let r=0;r<3;r++){
  const col=document.createElement('section');col.className='worldCupBracketRound';const title=document.createElement('h4');title.textContent=WORLD_CUP_ROUNDS[r];col.append(title);
  const matches=s.rounds[r]||[];for(let i=0;i<4/(2**r);i++){
   const f=matches[i],card=document.createElement('div');card.className='worldCupFixture';
   if(f?.home===s.nation||f?.away===s.nation)card.classList.add('yourNation');
   if(r===s.index&&!s.complete&&f?.home===s.nation&&!f.winner)card.classList.add('currentWorldCupFixture');
   for(const [j,side] of ['home','away'].entries()){
    const n=f?.[side],row=document.createElement('div'),swatch=document.createElement('i'),name=document.createElement('span'),score=document.createElement('strong');
    row.className='worldCupFixtureRow';if(n&&f.winner===n)row.classList.add('fixtureWinner');
    swatch.style.background=WORLD_CUP_COLOURS[n]||'#a9a294';name.textContent=n?nationLabel(n):'TO BE DECIDED';score.textContent=f?.score?.[j]??'—';row.append(swatch,name,score);card.append(row)
   }col.append(card)
  }grid.append(col)
 }root.append(grid);
}
