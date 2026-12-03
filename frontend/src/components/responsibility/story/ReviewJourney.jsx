import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Field} from '@base-ui/react/field';
import {Button} from '../ui/button';
import {Dialog} from './ui/motion-dialog';
import {Checkbox} from './ui/checkbox';
import {ArrowLeft,ArrowRight,Save,CarFront,Globe,CircleHelp} from './ui/icons';
import {ORIGINAL_REFRESH_ACTION,ORIGINAL_SAVE_ACTION} from './PageChrome';
import {EvidenceStep,EarlierReviewsStep} from './StoryPanels';
import {responsibilityStory} from '../../../lib/responsibilityStory';
import {CaseOverview,CaseRecordHeader,DecisionFields,ReviewSteps,SavedReview,ReviewConfirmation} from './JourneyContent';
import {reviewAction,reviewPayload,reviewClassificationLabels} from '../../../lib/responsibilityReviewAction';
import {animateStageElement} from '../../../lib/motion';
import {useStageHeight} from './stage-height';

const titles=['Review this ride','Follow what happened','Check the earlier reviews','Record your decision'];
const descriptions = [
  'Understand why this ride needs your attention.',
  'Read the saved events and compare the two accounts.',
  'Consider earlier decisions and the AI suggestion.',
  'Choose an outcome and explain your reason.',
];
const nextLabels=['View timeline','Earlier reviews','Your decision'];
const initialDraft={step:0,reviewed:[false,false,false,false],evidenceRead:false,assessmentRead:false,decision:'',classification:'',level:'',reason:''};

// Short card wording for each cause; the saved value and the full label elsewhere are unchanged.
const causeCardLabels={DRIVER_CAUSED:'Driver caused it',PLATFORM_CAUSED:'App or service fault',VALID_WAIVED:'Valid excuse',EXTERNAL_OR_UNCERTAIN:'Outside or unclear',NEEDS_REVIEW:'Needs more review'};
const causeIcons={DRIVER_CAUSED:CarFront,EXTERNAL_OR_UNCERTAIN:Globe};
function causeChoices(decision){
  return Object.entries(reviewClassificationLabels).filter(([value])=>(value==='DRIVER_CAUSED')===(decision==='UPHOLD'))
    .map(([value,label])=>[value,causeCardLabels[value]||label,causeIcons[value]||CircleHelp]);
}
// Which step each confirmation belongs to. Unticking one withdraws that step's approval and
// every approval after it, including the later confirmation, so the reviewer goes through them again.
const confirmSteps={evidenceRead:1,assessmentRead:2};
function revoke(previous,from){
  if(from===undefined)return {};
  return {reviewed:previous.reviewed.map((value,index)=>index>=from?false:value),...(from<=1?{assessmentRead:false}:{})};
}
function Acknowledge({checked,onChange,children}) {
  return <Field.Root className="acknowledge"><Checkbox checked={checked} onCheckedChange={onChange}/><Field.Label className="acknowledge-label">{children}</Field.Label></Field.Root>;
}
// The confirmation sits beside the button it unlocks, so it is always in view.
function StepConfirm({step,evidenceRead,assessmentRead,change}) {
  if(step!==1&&step!==2)return null;
  const key=step===1?'evidenceRead':'assessmentRead';
  const checked=step===1?evidenceRead:assessmentRead;
  return <Acknowledge checked={checked} onChange={value=>change(key,value)}>I’ve checked this.</Acknowledge>;
}

export default function ReviewJourney({context,api,footerRef,inputMode,draft,onDraftChange,onReviewed,onBrowse,receipt,onBusyChange,onResume}) {
  const [state,setState]=useState(()=>({...initialDraft,...draft}));
  const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const section=useRef(null),animation=useRef(null),headerAnimation=useRef(null),prevStage=useRef({step:initialDraft.step,...draft,saved:!!receipt}),inFlight=useRef(false),active=useRef(true);
  const story=useMemo(()=>responsibilityStory(context),[context]);
  const action=reviewAction(context),saved=!!receipt;
  const {step,reviewed,evidenceRead,assessmentRead,decision,classification,level,reason}=state;
  const highest=saved||reviewed[2]?3:reviewed[1]?2:reviewed[0]?1:0;
  const causeOptions=causeChoices(decision);
  let payload=null;
  try {payload=reviewPayload(context,{decision,classification,consequenceLevel:level,reason});} catch { /* Incomplete fields stay disabled. */ }
  const valid=!!payload && reviewed.slice(0,3).every(Boolean);
  function change(key,value){setState(previous=>({...previous,[key]:value,...(key==='decision'?{classification:'',level:''}:{}),...(value===false?revoke(previous,confirmSteps[key]):{})}));setError('');}
  function navigate(index){
    setState(previous=>({...previous,step:index,...(saved?{reviewed:[true,true,true,true],evidenceRead:true,assessmentRead:true}:{})}));
    if(saved)onResume();
  }
  useStageHeight(section,`${step}-${saved}`);
  useEffect(()=>{onDraftChange(state);},[state,onDraftChange]);
  useEffect(()=>{active.current=true;return ()=>{active.current=false;animation.current?.cancel();headerAnimation.current?.cancel();};},[]);
  useLayoutEffect(()=>{
    const prev=prevStage.current;
    prevStage.current={step,saved};
    if(prev.step===step&&prev.saved===saved)return;

    animation.current?.cancel();
    headerAnimation.current?.cancel();
    const element=section.current;
    if(!element)return;

    const style=getComputedStyle(element);
    const enterDuration=parseFloat(style.getPropertyValue('--motion-enter-duration'))||220;
    const easing=style.getPropertyValue('--motion-easing').trim()||undefined;
    const effectiveInputMode=document.documentElement.dataset.inputMode||inputMode;

    if(saved!==prev.saved){
      animation.current=animateStageElement(element,{y:saved?10:-8,duration:enterDuration,easing,inputMode:effectiveInputMode});
      if(!saved){
        const recordHeader=element.closest('.review-shell')?.previousElementSibling;
        if(recordHeader?.classList.contains('case-record')){
          headerAnimation.current=animateStageElement(recordHeader,{y:-6,duration:180,easing,inputMode:effectiveInputMode});
        }
      }
    }else{
      const direction=step>prev.step?1:-1;
      animation.current=animateStageElement(element,{x:direction*14,y:0,duration:enterDuration,easing,inputMode:effectiveInputMode});
    }

    element.querySelector('.stage-title')?.focus({preventScroll:true});
    if(window.scrollY>120)window.scrollTo({top:Math.max(0,element.getBoundingClientRect().top+window.scrollY-24),behavior:'instant'});
  },[step,saved,inputMode]);
  useEffect(()=>{if(inputMode==='keyboard'){animation.current?.cancel();headerAnimation.current?.cancel();}},[inputMode]);
  function next(){setState(previous=>({...previous,reviewed:previous.reviewed.map((value,index)=>index===step?true:value),step:Math.min(step+1,3)}));}
  async function save(){
    if(!valid || inFlight.current)return;
    inFlight.current=true;setBusy(true);setError('');onBusyChange(true);
    try {
      const body=reviewPayload(context,{decision,classification,consequenceLevel:level,reason});
      const result=await api.reviewResponsibility(context.case.id,action,body);
      if(result?.error)throw new Error(result.error);
      if(active.current){setConfirm(false);onReviewed({decision,classification,level,reason:body.reason,result});}
    }catch(failure){if(active.current)setError(failure.message||'The decision could not be saved. Your entries are unchanged.');}
    finally {inFlight.current=false;if(active.current)setBusy(false);onBusyChange(false);}
  }
  return <>{!saved&&<CaseRecordHeader context={context} story={story}/>}<div className="review-shell" data-layout="tabs">
    <div className="review-main" id="review-main"><section ref={section} className="step-content" aria-labelledby="step-title" data-step={step+1} data-stage={String(!saved)}>
      {saved?<SavedReview context={context} receipt={receipt} onBrowse={onBrowse}/>:<>
        <div className="step-heading-row">
          <ReviewSteps step={step} highest={highest} reviewed={reviewed} busy={busy} onNavigate={navigate}/>
          <div className="step-heading">
            <h2 id="step-title" className="stage-title" tabIndex={-1}>{titles[step]}</h2>
            <p className="lead">{descriptions[step]}</p>
          </div>
        </div>
        {step===0&&<CaseOverview story={story}/>}
        {step===1&&<EvidenceStep story={story} context={context}/>}
        {step===2&&<EarlierReviewsStep story={story} context={context}/>}
        {step===3&&<DecisionFields context={context} story={story} action={action} valid={valid} busy={busy} decision={decision} classification={classification} level={level} reason={reason} causeOptions={causeOptions} change={change} onConfirm={()=>setConfirm(true)} reviewed={reviewed} onNavigate={navigate}/>}
      </>}
    </section>
    {!saved&&<div ref={footerRef} className="chapter-actions" role="group" aria-label="Review navigation"><div className="chapter-actions-frame"><div className="chapter-actions-inner"><Button variant="outline" disabled={step===0||busy} className={'back-action '+ORIGINAL_REFRESH_ACTION} onClick={()=>change('step',Math.max(0,step-1))}><ArrowLeft/>Back</Button>
      <StepConfirm step={step} evidenceRead={evidenceRead} assessmentRead={assessmentRead} change={change}/>
      {step<3?<Button className={'primary-action review-accent-action '+ORIGINAL_SAVE_ACTION} disabled={step===1&&!evidenceRead||step===2&&!assessmentRead} onClick={next}>{nextLabels[step]}<ArrowRight/></Button>:<Button id="check-save" className={'primary-action review-accent-action '+ORIGINAL_SAVE_ACTION} disabled={!valid||busy} onClick={()=>setConfirm(true)}><Save/>{action==='appeal-review'?'Save appeal decision':'Save decision'}</Button>}
    </div></div></div>}
    </div>
  </div><Dialog open={confirm} onOpenChange={value=>{if(!busy)setConfirm(value);}}><ReviewConfirmation saved={saved} decision={decision} classification={classification} level={level} reason={reason} error={error} valid={valid} busy={busy} setConfirm={setConfirm} save={save}/></Dialog></>;
}
