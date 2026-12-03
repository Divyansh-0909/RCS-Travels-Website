import {useLayoutEffect} from 'react';

// Every step gets the same height: what is left of the window below the step's top,
// above the action bar and the page's bottom padding that reserves room for it, so the
// page itself never scrolls. Panels scroll inside it; a very short window keeps a floor.
export function useStageHeight(section,key) {
  useLayoutEffect(()=>{
    const element=section.current;if(!element)return;
    function measure(){
      const top=element.getBoundingClientRect().top+window.scrollY;
      const bar=document.querySelector('.responsibility-story .chapter-actions')?.getBoundingClientRect().height||0;
      const page=element.closest('.template-page'),reserved=page?parseFloat(getComputedStyle(page).paddingBottom)||0:0;
      element.style.setProperty('--review-stage-height',Math.max(360,Math.floor(window.innerHeight-top-Math.max(bar+16,reserved)))+'px');
    }
    measure();window.addEventListener('resize',measure);
    return ()=>window.removeEventListener('resize',measure);
  },[section,key]);
}
