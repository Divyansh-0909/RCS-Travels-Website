import {useEffect,useRef} from 'react';
import {Button} from '../ui/button';
import {Badge} from '../ui/badge';
import {FramePanel} from './ui/frame-panel';
import {Label} from '../ui/label';
import {Textarea} from '../ui/textarea';
import {DialogContent} from './ui/motion-dialog';
import {CheckMark} from './ui/checkbox';
import {ChoiceCards} from './ui/choice-cards';
import {Feedback} from './ui/feedback';
import {ArrowLeft,Clock3,CalendarDays,FileText,ClipboardCheck,Save,LoaderCircle,MessageSquareText,TriangleAlert,Bot,History} from './ui/icons';
import {ORIGINAL_SAVE_ACTION,ORIGINAL_REFRESH_ACTION} from './PageChrome';
import {RecordDialog} from './StoryPanels';
import {recordScalar} from '../../../lib/responsibilityPresentation';
import {when,count,listNames} from './story-format';
const choices=[['UPHOLD','Hold the driver responsible'],['WAIVE','Take no action against the driver']];
const levels=[['LEVEL_1','Level 1'],['LEVEL_2','Level 2']];

/* The case's own facts stay above every step (dashboardblocks Page Header, "Record"). */
export function CaseRecordHeader({context,story}){
  const facts=[['Booking',context.case.bookingId||'Not recorded',FileText],['Scheduled pickup',when(story.scheduled),CalendarDays],['Case opened',when(story.opened),Clock3]];
  return <section className="case-record" aria-labelledby="case-record-title">
      <div className="case-record-heading"><p className="case-record-id"><ClipboardCheck size={14}/>Case {context.case.id}</p><h2 id="case-record-title" className="case-record-title">{story.issue}</h2></div>
      <dl className="case-record-facts">{facts.map(([label,value,Icon])=><div key={label}><dt><Icon size={14}/>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="case-record-actions"><Badge variant="negative" className="review-badge" data-review-tone="warning"><Clock3 className="size-3"/>{recordScalar(context.case.state,'state')}</Badge>
        <RecordDialog title="Case details" label="Case details" summary={story.reason} value={{...context.case,evidenceSnapshot:undefined}}/></div>
  </section>;
}

function missingValue(story){
  if(story.missing.length)return [story.missing.length,listNames(story.missing)];
  if(story.hasGaps)return ['—','Some details are missing'];
  return story.completenessKnown?[0,'Nothing listed as missing']:['—','Completeness not checked'];
}

export function CaseOverview({story}){
  const first=story.timeline[0],[missing,missingNote]=missingValue(story);
  const signals=[
    story.conflicts.length>0&&{tone:'warning',Icon:MessageSquareText,text:`The driver and rider accounts differ on ${count(story.conflicts.length,'point')}.`},
    story.hasGaps&&{tone:'warning',Icon:TriangleAlert,text:story.missing.length?`Not saved in the booking record: ${listNames(story.missing)}.`:'Some booking details are missing.'},
    {tone:'neutral',Icon:Bot,text:`AI suggestion: ${story.aiOutcome}`},
  ].filter(Boolean);
  const steps=[['What happened',`${count(story.timeline.length,'saved event')} and ${count(story.statements.length,'account')}`],['Earlier reviews',`The AI suggestion and ${count(story.decisions.length,'human decision')}`],['Your decision','Outcome, cause and your reason']];
  const tiles=[
    {label:'Saved events',Icon:CalendarDays,value:story.timeline.length,note:first?`First at ${first.time}${first.date?' on '+first.date:''}`:'No events saved'},
    {label:'Accounts',Icon:MessageSquareText,value:story.statements.length,note:story.conflicts.length?`Differ on ${count(story.conflicts.length,'point')}`:story.statements.length?'No differences listed':'None saved',tone:story.conflicts.length?'warning':undefined},
    {label:'Missing details',Icon:TriangleAlert,value:missing,note:missingNote,tone:story.hasGaps?'warning':undefined},
    {label:'Earlier decisions',Icon:History,value:story.decisions.length,note:story.decisions[0]?.outcome||'No human decisions yet'},
  ];
  return <div className="chapter-body overview">
    <div className="overview-grid">
      <FramePanel className="intro-card" aria-labelledby="case-overview-title" label={<h3 id="case-overview-title" className="frame-panel-label"><FileText/>Why this ride needs review</h3>}>
        <p className="panel-lead">{story.reason||'Review the available ride records before deciding what should happen.'}</p>
        <ul className="signal-list">{signals.map(({tone,Icon,text})=><li key={text} data-tone={tone}><Icon size={16} aria-hidden="true"/><span>{text}</span></li>)}</ul>
      </FramePanel>
      <FramePanel className="review-plan" aria-labelledby="review-plan-title" label={<h3 id="review-plan-title" className="frame-panel-label"><ClipboardCheck/>Your review</h3>}>
        <ol className="plan-list">{steps.map(([name,detail],index)=><li key={name}><span className="plan-number" aria-hidden="true">{index+2}</span><span><strong>{name}</strong><span>{detail}</span></span></li>)}</ol>
      </FramePanel>
    </div>
    <div className="stat-tiles">{tiles.map(({label,Icon,value,note,tone})=><FramePanel key={label} className="stat-tile" aria-label={label} label={<p className="frame-panel-label"><Icon/>{label}</p>} >
      <p className="stat-value">{value}</p><p className="stat-note" data-tone={tone}>{note}</p>
    </FramePanel>)}</div>
  </div>;
}

export function SavedReview({context,receipt,onBrowse}){const summary=receipt;return (<>
        <div className="saved-heading"><Badge variant="negative" className="review-badge saved-check" data-review-tone="success"><CheckMark/></Badge><span>Review saved</span></div>
        <h2 id="step-title" className="stage-title" tabIndex={-1}>Your decision is saved</h2><p className="lead">{context.finalDecision?'The final decision is recorded.':'Notification or appeal steps may still be needed before this case is complete.'}</p>
        <FramePanel className="recap-card" aria-labelledby="recap-title" label={<p id="recap-title" className="frame-panel-label"><ClipboardCheck/>Decision summary</p>}><dl className="details-list"><div><dt>Decision</dt><dd>{recordScalar(summary.decision,'outcome')}</dd></div><div><dt>Cause of the issue</dt><dd>{recordScalar(summary.classification,'classification')}</dd></div><div><dt>Your reason</dt><dd className="preserve-text">{summary.reason}</dd></div></dl></FramePanel><Button className={'primary-action '+ORIGINAL_SAVE_ACTION} onClick={onBrowse}><ArrowLeft/>Back to open cases</Button>
      </>);}

function CheckedRecap({story}){
  const [missing,missingNote]=missingValue(story);
  const rows=[['Saved events',count(story.timeline.length,'event')],['Accounts',story.conflicts.length?`Differ on ${count(story.conflicts.length,'point')}`:story.statements.length?'No differences listed':'None saved'],['Missing details',missing===0?'None listed':missingNote],['AI suggestion',story.aiOutcome],['Earlier decisions',story.decisions.length?count(story.decisions.length,'decision'):'None yet']];
  return <FramePanel className="decision-recap" aria-labelledby="decision-recap-title" label={<h3 id="decision-recap-title" className="frame-panel-label"><History/>What you checked</h3>}>
    <dl className="recap-list">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </FramePanel>;
}

// Level meanings in the words of the Driver Terms ("Complaints and account action"). The terms set the strike thresholds;
// Level 2 is the level the strike rules count (backend: responsibilityReliabilityConsequences).
const levelInfo=<div className="level-info"><dl><div><dt>Level 1</dt><dd>The driver is held responsible. This does not count as a conduct strike.</dd></div><div><dt>Level 2</dt><dd>The driver is held responsible and this counts as an upheld conduct strike.</dd></div></dl><p className="level-info-policy">Driver Terms: 5 upheld conduct strikes lead to a 7-day temporary block. 7 upheld conduct strikes lead to an indefinite block that an administrator can remove.</p><a className="level-info-link" href="/driver-terms" target="_blank" rel="noreferrer">Read the Driver Terms</a></div>;

export function DecisionFields({context,story,action,valid,busy,decision,classification,level,reason,causeOptions,change,onConfirm}){
  if(!action)return <FramePanel className="chapter-body evidence-panel" aria-labelledby="decision-status-title" label={<h3 id="decision-status-title" className="frame-panel-label"><ClipboardCheck/>{context.finalDecision?'Final decision saved':'Not ready for a decision'}</h3>}><p className="small-note">{context.finalDecision?'This case is complete. See Earlier reviews for the saved outcome.':'Required notifications or appeal steps must finish before this case can be reviewed.'}</p></FramePanel>;
  return <div className="chapter-body decision-layout">
    <form id="decision-form" aria-label={action==='review'?'Your decision':'Appeal decision'} onSubmit={event=>{event.preventDefault();if(valid)onConfirm();}} className="decision-form frame-panel" data-slot="frame-panel">
      <div className="frame-panel-rim"><p className="frame-panel-label"><ClipboardCheck/>{action==='review'?'Your decision':'Appeal decision'}</p></div>
      <div className="frame-panel-body decision-fields">
        <ChoiceCards name="decision" legend="Decision" value={decision} options={choices} onChange={value=>change('decision',value)} disabled={busy}/>
        {/* The rest of the form follows from the decision, so it appears only once one is chosen. */}
        {decision&&<>
        <ChoiceCards name="classification" legend="Cause of the issue" value={classification} options={causeOptions} onChange={value=>change('classification',value)} disabled={busy}/>
        {decision==='UPHOLD'&&<ChoiceCards name="consequenceLevel" legend="Action level" value={level} options={levels} onChange={value=>change('level',value)} disabled={busy} help="As set by your service policy" info={levelInfo}/>}
        <div className="form-row"><Label htmlFor="review-reason">Reason for your decision <span aria-hidden="true">*</span></Label><Textarea id="review-reason" required minLength={3} maxLength={2000} rows={3} value={reason} disabled={busy} onChange={event=>change('reason',event.target.value)} aria-describedby="review-reason-help" placeholder="Explain your decision"/><p className="field-help" id="review-reason-help">3–2,000 characters <span>{reason.length.toLocaleString('en-IN')} / 2,000</span></p></div>
        </>}
      </div>
    </form>
    <CheckedRecap story={story}/>
  </div>;
}
export function ReviewConfirmation({saved,decision,classification,level,reason,error,valid,busy,setConfirm,save}){return (<DialogContent restoreFocus={()=>saved?document.querySelector('.responsibility-story .stage-title'):document.getElementById('check-save')} icon={ClipboardCheck} title="Save this decision?" description="Check your decision and reason before saving.">
    <dl className="details-list"><div><dt>Decision</dt><dd>{recordScalar(decision,'outcome')}</dd></div><div><dt>Cause of the issue</dt><dd>{recordScalar(classification,'classification')}</dd></div>{decision==='UPHOLD'&&<div><dt>Action level</dt><dd>{recordScalar(level,'consequenceLevel')}</dd></div>}<div><dt>Your reason</dt><dd className="preserve-text">{reason}</dd></div></dl>
    {error&&<Feedback kind="error">{error}</Feedback>}<div className="confirm-actions"><Button variant="outline" className={ORIGINAL_REFRESH_ACTION} disabled={busy} onClick={()=>setConfirm(false)}>Keep editing</Button><Button className={'primary-action '+ORIGINAL_SAVE_ACTION} disabled={!valid||busy} aria-busy={busy} onClick={save}>{busy?<LoaderCircle className="icon-spin"/>:<Save/>}{busy?'Saving decision':error?'Retry saving':'Save decision'}</Button></div>
  </DialogContent>);}

/* Step tabs above the step heading: the current step is filled, reviewed steps carry a
   tick, and steps not yet reached stay disabled until the earlier ones are confirmed. */
export const stepNames=['The ride','What happened','Earlier reviews','Your decision'];
export function ReviewSteps({step,highest,reviewed,busy,onNavigate}){
 // On narrow screens the row scrolls sideways; keep the current tab in view.
 const strip=useRef(null);
 useEffect(()=>{const box=strip.current,tab=box?.querySelector('[data-current]');if(!tab)return;const start=tab.offsetLeft-box.offsetLeft,end=start+tab.offsetWidth;if(start<box.scrollLeft||end>box.scrollLeft+box.clientWidth)box.scrollLeft=Math.max(0,end-box.clientWidth);},[step]);
 return <nav ref={strip} className="step-tabs" aria-label="Review steps"><ol>{stepNames.map((label,index)=>{
  const current=step===index,complete=reviewed[index];
  return <li key={label}><button type="button" className="step-tab" data-current={current||undefined} data-done={complete||undefined} disabled={busy||index>highest} aria-current={current?'step':undefined} onClick={()=>onNavigate(index)}>{complete&&<CheckMark className="step-tab-tick" aria-hidden="true"/>}<span>{label}</span>{complete&&<span className="sr-only">, reviewed</span>}</button></li>;
 })}</ol></nav>;
}
