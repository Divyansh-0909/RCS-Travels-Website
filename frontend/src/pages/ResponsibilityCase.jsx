import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {useApi} from '../hooks/useApi';
import {useTheme} from '../context/ThemeContext';
import {useInputMode} from '../hooks/useInputMode';
import {animateStageElement} from '../lib/motion';
import {createCaseLoadController} from '../lib/responsibilityCaseLoad';
import {useDebouncedCaseQuery,useResponsibilityCases} from '../hooks/useResponsibilityCases';
import {useResponsibilityPageSize} from '../hooks/useResponsibilityPageSize';
import {ReviewTopBar,CaseHeader,ORIGINAL_REFRESH_ACTION} from '../components/responsibility/story/PageChrome';
import {DEFAULT_FILTERS,OpenCasesTable} from '../components/responsibility/story/CaseBrowser';
import ReviewJourney from '../components/responsibility/story/ReviewJourney';
import {WithAppRail} from '../components/ui/AppRail';
import {ReviewSkeleton} from '../components/responsibility/story/ReviewSkeletons';
import {Feedback} from '../components/responsibility/story/ui/feedback';
import {RefreshCw,ArrowLeft} from '../components/responsibility/story/ui/icons';
import {Button} from '../components/responsibility/ui/button';
import '../components/responsibility/appearance.css';
import '../components/responsibility/story/story.css';

// The step a saved draft of this case was on, so its loading skeleton matches what opens.
function draftStep(drafts,caseId){
  for(const [key,value] of drafts){try{if(JSON.parse(key)[0]===caseId)return value?.step||0;}catch{/* Keys are written by this page. */}}
  return 0;
}
export default function ResponsibilityCase() {
  const api=useApi(),{resolvedTheme,setTheme}=useTheme();
  const [params,setParams]=useSearchParams(),caseId=params.get('case')?.trim()??'';
  const [draft,setDraft]=useState({caseId,value:caseId}),[context,setContext]=useState(null);
  const [error,setError]=useState(''),[loading,setLoading]=useState(false),[refresh,setRefresh]=useState(0);
  const [filters,setFilters]=useState(DEFAULT_FILTERS),[direction,setDirection]=useState('desc');
  const [receipt,setReceipt]=useState(null),[reviewBusy,setReviewBusy]=useState(false);
  const inputMode=useInputMode();
  const input=draft.caseId===caseId?draft.value:caseId;
  const frame=useRef(null),footer=useRef(null),stageAnimations=useRef([]);
  const lastMounted=useRef({caseId,phase:caseId?(loading?'skeleton':error?'error':context?'journey':'empty'):'list',suppressInitialOpen:Boolean(caseId)});
  const viewPhase=!caseId?'list':loading?'skeleton':error?'error':context?'journey':'empty';
  const pageSize=useResponsibilityPageSize(frame,footer,!caseId);
  const query=useDebouncedCaseQuery(input),queryKey=JSON.stringify({q:query,...filters,direction,pageSize});
  const [pagination,setPagination]=useState({key:'',cursors:[undefined],index:0});
  const page=pagination.key===queryKey?pagination:{key:queryKey,cursors:[undefined],index:0};
  const cases=useResponsibilityCases(api,{q:query,...filters,direction,limit:pageSize,cursor:page.cursors[page.index]},!caseId,refresh);
  const suggestions=useResponsibilityCases(api,{q:query,...filters,direction:'desc',limit:10},!!query,refresh);
  const [drafts,setDrafts]=useState(()=>new Map());
  const controller=useMemo(()=>createCaseLoadController(api.getResponsibilityCase,patch=>{
    if('context'in patch)setContext(patch.context);if('loading'in patch)setLoading(patch.loading);if('error'in patch)setError(patch.error);
  }),[api]);
  useEffect(()=>{void controller.open(caseId);return controller.dispose;},[controller,caseId,refresh]);
  useLayoutEffect(()=>{
    const root=frame.current;
    if(!root||viewPhase==='empty')return;

    const prev=lastMounted.current;
    const caseChanged=prev.caseId!==caseId;
    const phaseChanged=prev.phase!==viewPhase;
    if(!caseChanged&&!phaseChanged)return;

    lastMounted.current={caseId,phase:viewPhase,suppressInitialOpen:false};

    if(prev.suppressInitialOpen&&caseId&&!caseChanged)return;

    const cancelAll=()=>{stageAnimations.current.forEach(item=>item?.cancel());stageAnimations.current=[];};
    const queue=(selector,opts)=>{const anim=animateStageElement(root.querySelector(selector),opts);if(anim)stageAnimations.current.push(anim);};

    if(viewPhase==='list'&&prev.caseId){
      cancelAll();
      queue('.case-table-frame',{y:-8,duration:210});
      queue('.case-table-footer-content',{y:0,duration:160});
      return;
    }

    if((viewPhase==='skeleton'||viewPhase==='journey')&&(caseChanged||prev.phase==='list')){
      cancelAll();
      queue('.case-record',{y:8,duration:210});
      queue('.step-content',{y:10,duration:220});
      queue('.chapter-actions-inner',{y:0,duration:160});
      return;
    }

    if(viewPhase==='journey'&&prev.phase==='skeleton'){
      cancelAll();
      queue('.case-record',{y:0,duration:150});
      queue('.step-content',{y:6,duration:190});
      queue('.chapter-actions-inner',{y:0,duration:150});
      return;
    }

    if(viewPhase==='error'){
      cancelAll();
      queue('.case-load-error',{y:8,duration:200});
    }
  },[caseId,viewPhase]);
  useEffect(()=>{if(inputMode==='keyboard'){stageAnimations.current.forEach(item=>item?.cancel());stageAnimations.current=[];}},[inputMode]);
  useEffect(()=>()=>{stageAnimations.current.forEach(item=>item?.cancel());stageAnimations.current=[];},[]);
  useLayoutEffect(()=>{
    const bar=footer.current,container=frame.current;if(!bar||!container)return;
    const root=document.documentElement,previous=root.style.scrollPaddingBottom;let tick;
    const measure=()=>{const size=Math.ceil(bar.getBoundingClientRect().height)+'px';container.style.setProperty('--review-actions-height',size);root.style.scrollPaddingBottom=`calc(${size} + 1rem)`;};
    const observer=new ResizeObserver(()=>{cancelAnimationFrame(tick);tick=requestAnimationFrame(measure);});observer.observe(bar);measure();
    return()=>{observer.disconnect();cancelAnimationFrame(tick);container.style.removeProperty('--review-actions-height');root.style.scrollPaddingBottom=previous;};
  },[caseId,context,loading,receipt,queryKey,page.index]);
  function openCase(value){
    if(reviewBusy)return;
    const id=typeof value==='string'?value:value.id;if(!id?.trim())return;
    setDraft({caseId:id,value:id});setReceipt(null);
    if(id===caseId)setRefresh(value=>value+1);
    else{const next=new URLSearchParams(params);next.set('case',id);setParams(next);}
  }
  function browseCases(){if(reviewBusy)return;const next=new URLSearchParams(params);next.delete('case');setParams(next);setDraft({caseId:'',value:''});setReceipt(null);}
  const identity=context?JSON.stringify([context.case.id,context.case.evidenceVersion,context.case.evidenceHash]):'';
  const storeDraft=useCallback(value=>{setDrafts(previous=>{if(previous.get(identity)===value)return previous;const next=new Map(previous);next.set(identity,value);return next;});},[identity]);
  function reviewed(value){setDrafts(previous=>{const next=new Map(previous);next.delete(identity);return next;});setReceipt({caseId,...value});setRefresh(previous=>previous+1);}
  function revealFocusedControl(event){
    const target=event.target;if(inputMode!=='keyboard'||!(target instanceof HTMLElement)||!target.matches(':focus-visible'))return;
    requestAnimationFrame(()=>{const bar=footer.current;if(!bar||target.closest('.chapter-actions,.case-table-footer,[data-slot=dialog-content]'))return;
      const overlap=target.getBoundingClientRect().bottom-bar.getBoundingClientRect().top+12;
      if(overlap>0)window.scrollBy({top:overlap,behavior:'instant'});
    });
  }
  return <WithAppRail className="responsibility-rail-page"><main className="responsibility-page responsibility-story" data-testid="responsibility-page" data-motion-input={inputMode} onFocusCapture={revealFocusedControl}>
    <div ref={frame} className="template-page mx-auto max-w-[1440px] space-y-6 px-3 pt-3 pb-6 sm:px-6 sm:pt-4 sm:pb-8 lg:px-8">
      <ReviewTopBar theme={resolvedTheme} setTheme={setTheme} caseId={caseId}/>
      <fieldset disabled={reviewBusy} className="review-header-fields"><CaseHeader input={input} setInput={value=>{if(!value&&caseId)browseCases();else setDraft({caseId,value});}} cases={suggestions.items} onSelect={openCase} onOpenId={openCase}
        clearCase={()=>{browseCases();requestAnimationFrame(()=>document.getElementById('responsibility-case-id')?.focus());}}
        caseOpen={!!caseId} filters={filters} onFilter={setFilters} refreshCase={()=>setRefresh(value=>value+1)} refreshing={loading||(!caseId&&cases.loading)} searchLoading={suggestions.loading||query!==input.trim()} searchError={!!suggestions.error}/></fieldset>
      {caseId?(loading?<ReviewSkeleton step={draftStep(drafts,caseId)} footerRef={footer}/>:error?<div className="case-load-error"><Feedback kind="error">{error}</Feedback><div className="flex gap-3"><Button variant="outline" className={ORIGINAL_REFRESH_ACTION} onClick={()=>setRefresh(value=>value+1)}><RefreshCw/>Retry</Button><Button variant="outline" className={ORIGINAL_REFRESH_ACTION} onClick={browseCases}><ArrowLeft/>Open cases</Button></div></div>:context?<ReviewJourney key={identity} context={context} api={api} footerRef={footer} inputMode={inputMode} draft={drafts.get(identity)} onDraftChange={storeDraft} onReviewed={reviewed} onBrowse={browseCases} receipt={receipt?.caseId===caseId?receipt:null} onBusyChange={setReviewBusy} onResume={()=>setReceipt(null)}/>:null)
        :<OpenCasesTable key={JSON.stringify([queryKey,page.index])} footerRef={footer} cases={cases.items} total={cases.total} loading={cases.loading} error={cases.error} onRetry={()=>setRefresh(value=>value+1)} onSelect={openCase} onReset={()=>{setDraft({caseId:'',value:''});setFilters(DEFAULT_FILTERS);}} actionClassName={ORIGINAL_REFRESH_ACTION} filtered={!!query || Object.values(filters).some(value=>value!=="all")} direction={direction} onDirectionChange={setDirection} pageIndex={page.index} pageSize={pageSize} hasNext={!!cases.nextCursor}
          onPrevious={()=>setPagination({...page,index:Math.max(0,page.index-1)})} onNext={()=>{if(cases.nextCursor)setPagination({key:queryKey,cursors:[...page.cursors.slice(0,page.index+1),cases.nextCursor],index:page.index+1});}}/>}
    </div>
  </main></WithAppRail>;
}
