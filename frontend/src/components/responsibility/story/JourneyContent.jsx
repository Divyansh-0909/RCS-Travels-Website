import {useIsMobile} from '@/hooks/useIsMobile';
import {Button} from '../ui/button';
import {Badge} from '../ui/badge';
import {FramePanel} from './ui/frame-panel';
import {Label} from '../ui/label';
import {Textarea} from '../ui/textarea';
import {DialogContent} from './ui/motion-dialog';
import {CheckMark} from './ui/checkbox';
import {ChoiceCards} from './ui/choice-cards';
import {Feedback} from './ui/feedback';
import {ArrowLeft,Bot,CarFront,Check,ChevronRight,Clock3,CalendarDays,FileText,ClipboardCheck,Save,LoaderCircle,MessageSquareText,SourceIcon,TriangleAlert,History} from './ui/icons';
import {ORIGINAL_SAVE_ACTION,ORIGINAL_REFRESH_ACTION} from './PageChrome';
import {RecordDialog} from './StoryPanels';
import {recordScalar} from '../../../lib/responsibilityPresentation';
import {when,count,detailName,listNames} from './story-format';
const choices=[['UPHOLD','Hold the driver responsible'],['WAIVE','Take no action against the driver']];
const levels=[['LEVEL_1','Level 1'],['LEVEL_2','Level 2']];

/* The case's own facts stay above every step (dashboardblocks Page Header, "Record"). */
export function CaseRecordHeader({context,story}){
  const isMobile=useIsMobile();
  const caseId=context.case.id??'';
  const truncated=isMobile&&caseId.length>12;
  const shownCaseId=truncated?`${caseId.slice(0,12)}...`:caseId;
  const facts=[['Booking',context.case.bookingId||'Not recorded',FileText],['Scheduled pickup',when(story.scheduled),CalendarDays],['Case opened',when(story.opened),Clock3]];
  return <section className="case-record" aria-labelledby="case-record-title">
      <div className="case-record-heading"><p className="case-record-id" title={truncated?caseId:undefined}><ClipboardCheck size={14}/>Case {truncated?<><span className="sr-only">{caseId}</span><span aria-hidden="true">{shownCaseId}</span></>:caseId}</p><h2 id="case-record-title" className="case-record-title">{story.issue}</h2></div>
      <dl className="case-record-facts">{facts.map(([label,value,Icon])=><div key={label}><dt><Icon size={14}/>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="case-record-actions"><Badge variant="negative" className="review-badge" data-review-tone="warning"><Clock3 className="size-3"/>{recordScalar(context.case.state,'state')}</Badge>
        <RecordDialog title="Case details" label="Case details" summary={story.reason} value={{...context.case,evidenceSnapshot:undefined}}/></div>
  </section>;
}

function missingDetailsNote(story){
  if(story.missing.length)return listNames(story.missing);
  if(story.hasGaps)return 'Some details are missing';
  return story.completenessKnown?'Nothing listed as missing':'Completeness not checked';
}

function pickMilestones(timeline){
  if(timeline.length<=3)return timeline;
  const trigger=timeline.findIndex((item,index)=>index>0&&index<timeline.length-1&&(item.category==='cancellation'||item.category==='progress'));
  const mid=trigger!==-1?trigger:Math.floor(timeline.length/2);
  return [timeline[0],timeline[mid],timeline[timeline.length-1]];
}

function completenessItems(story){
  const absent=new Set((story.missing??[]).map(item=>typeof item==='string'?item:detailName(item)));
  const seen=new Set(),items=[];
  for(const entry of [...(story.requiredCategories??[]),...(story.missing??[])]){
    const key=typeof entry==='string'?entry:detailName(entry);
    if(!key||seen.has(key))continue;
    seen.add(key);
    items.push({key,label:typeof entry==='string'?recordScalar(entry,'category'):key,missing:absent.has(key)});
  }
  return items;
}

export function CaseOverview({story}){
  const reason = /^[A-Z][A-Z_]+$/.test(story.reason) ? recordScalar(story.reason, 'kind') : story.reason;
  const speakers = ['Driver', 'Rider'].filter(role => story.statements.some(item => item.role === role));
  const milestones = pickMilestones(story.timeline);
  const checklist = completenessItems(story);
  const timingGap = story.pickupTiming
    ? (() => {
        const mins = Math.round(Math.abs(story.pickupTiming.deltaMs) / 60_000);
        return story.pickupTiming.deltaMs === 0 ? 'On time' : `${mins ? `${mins} min` : '<1 min'} ${story.pickupTiming.deltaMs < 0 ? 'early' : 'late'}`;
      })()
    : null;
  const ledger = [
    ['Saved events', CalendarDays, story.timeline.length],
    ['Statements', MessageSquareText, story.statements.length],
    ['Account conflicts', TriangleAlert, story.conflicts.length, story.conflicts.length > 0],
    ['Earlier decisions', History, story.decisions.length],
  ];
  return (
    <div className="chapter-body review-bento overview-grid">
      <FramePanel className="ride-brief-panel" aria-labelledby="case-overview-title" label={<h3 id="case-overview-title" className="frame-panel-label"><CarFront aria-hidden="true"/>Ride &amp; incident brief</h3>}>
        <div className="ride-brief">
          <div className="ride-brief-trigger">
            <div className="ride-overview-issue">
              <strong>{story.issue || reason || 'Recorded incident'}</strong>
              {reason && story.issue && reason !== story.issue && <p>{reason}</p>}
            </div>
            <ul className="review-evidence-chips brief-signals" aria-label="Case highlights">
              {speakers.length > 0
                ? speakers.map(role => <li key={role}><SourceIcon by={role} size={14}/>{role} statement</li>)
                : <li><MessageSquareText aria-hidden="true" size={14}/>No statements saved</li>}
              {story.conflicts.length > 0
                ? <li data-warning="true"><TriangleAlert aria-hidden="true" size={14}/>{count(story.conflicts.length, 'difference')} in accounts</li>
                : speakers.length > 1 ? <li><Check aria-hidden="true" size={14}/>Accounts consistent</li> : null}
              {story.model?.envelope && <li><Bot aria-hidden="true" size={14}/>AI suggestion saved</li>}
              {story.decisions.length > 0 && <li><History aria-hidden="true" size={14}/>{count(story.decisions.length, 'earlier review')}</li>}
            </ul>
          </div>
          <div className="ride-brief-route">
            {story.route ? <div className="ride-route" aria-label="Ride route">
              <div className="ride-route-track" aria-hidden="true"><span/><CarFront size={20}/><span/></div>
              <dl className="ride-route-stops">
                <div><dt>Pickup</dt><dd>{story.route.pickup || 'Not recorded'}</dd></div>
                <div><dt>Drop-off</dt><dd>{story.route.drop || 'Not recorded'}</dd></div>
              </dl>
            </div> : <p className="small-note">Route endpoints were not recorded for this booking.</p>}
            {story.pickupTiming && <p className="brief-timing-note"><Clock3 aria-hidden="true" size={14}/><span>{story.pickupTiming.expectedLabel} vs recorded arrival</span><strong>{timingGap}</strong></p>}
          </div>
          <div className="ride-brief-milestones">
            <div className="brief-milestones-head">
              <span>Key ride moments</span>
              {story.timeline.length > 0 && <span className="brief-milestones-meta">{story.timeline.length > 3 ? `${count(story.timeline.length, 'event')} · full timeline next` : count(story.timeline.length, 'event')}</span>}
            </div>
            {milestones.length > 0 ? <ol className="brief-milestones">
              {milestones.map((item, index) => <li key={`${item.id}-${index}`}>
                <SourceIcon by={item.by} size={14} aria-hidden="true"/>
                <span className="brief-milestone-title">{item.title}</span>
                <span className="brief-milestone-by">{item.by}</span>
                <time dateTime={item.at}>{item.time}</time>
              </li>)}
            </ol> : <p className="small-note">No ride events have been saved yet.</p>}
          </div>
        </div>
      </FramePanel>
      <div className="review-bento-stack">
        <FramePanel className="evidence-readiness-panel" aria-labelledby="evidence-coverage-title" label={<h3 id="evidence-coverage-title" className="frame-panel-label"><ClipboardCheck aria-hidden="true"/>Evidence readiness</h3>}>
          {story.coverage && <div className="review-coverage">
            <label htmlFor="review-evidence-coverage">Required evidence <span>{story.coverage.saved} of {story.coverage.total} available</span></label>
            <meter id="review-evidence-coverage" min={0} max={story.coverage.total} value={story.coverage.saved}>{story.coverage.saved} of {story.coverage.total}</meter>
          </div>}
          {checklist.length > 0 ? <ul className="evidence-checklist" data-compact={checklist.length >= 4 || undefined} aria-label="Evidence categories">
            {checklist.map(item => <li key={item.key} data-warning={item.missing || undefined}>
              {item.missing ? <TriangleAlert aria-hidden="true" size={14}/> : <Check aria-hidden="true" size={14}/>}
              <span>{item.label}</span>
              {item.missing && <small>Missing</small>}
            </li>)}
          </ul> : (story.hasGaps || !story.completenessKnown)
            ? <p className="stat-note" data-tone={story.hasGaps ? 'warning' : undefined}>{missingDetailsNote(story)}</p>
            : <p className="stat-note">Nothing listed as missing.</p>}
        </FramePanel>
        <FramePanel className="case-ledger-panel" aria-labelledby="case-records-title" label={<h3 id="case-records-title" className="frame-panel-label"><FileText aria-hidden="true"/>Case ledger</h3>}>
          <dl className="review-separated-rows review-stat-group review-ledger">
            {ledger.map(([label, Icon, value, warning]) => <div key={label} data-warning={warning || undefined}><dt><Icon aria-hidden="true" size={16}/>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </FramePanel>
      </div>
    </div>
  );
}

export function SavedReview({context,receipt,onBrowse}){const summary=receipt;return (<>
        <div className="saved-heading"><Badge variant="negative" className="review-badge saved-check" data-review-tone="success"><CheckMark/></Badge><span>Review saved</span></div>
        <h2 id="step-title" className="stage-title" tabIndex={-1}>Your decision is saved</h2><p className="lead">{context.finalDecision?'The final decision is recorded.':'Notification or appeal steps may still be needed before this case is complete.'}</p>
        <FramePanel className="recap-card" aria-labelledby="recap-title" label={<p id="recap-title" className="frame-panel-label"><ClipboardCheck/>Decision summary</p>}><dl className="details-list"><div><dt>Decision</dt><dd>{recordScalar(summary.decision,'outcome')}</dd></div><div><dt>Cause of the issue</dt><dd>{recordScalar(summary.classification,'classification')}</dd></div><div><dt>Your reason</dt><dd className="preserve-text">{summary.reason}</dd></div></dl></FramePanel><Button className={'primary-action '+ORIGINAL_SAVE_ACTION} onClick={onBrowse}><ArrowLeft/>Back to open cases</Button>
      </>);}

function CheckedRecap({story, reviewed, onNavigate, busy}){
  const checks = [
    [1, 'Ride evidence', `${count(story.timeline.length, 'event')} · ${count(story.statements.length, 'account')}`],
    [2, 'Earlier reviews', count(story.decisions.length, 'human decision')],
  ];
  return (
    <FramePanel className="decision-recap" aria-labelledby="decision-recap-title" label={<h3 id="decision-recap-title" className="frame-panel-label"><History/>What you checked</h3>}>
      <ul className="review-separated-rows review-checklist">
        {checks.map(([index, label, detail]) => <li key={index}>
          <button type="button" className="review-check-row" disabled={busy} onClick={() => onNavigate(index)}>
            <span className="review-check-mark" data-complete={reviewed[index] || undefined}>
              {reviewed[index] ? <CheckMark aria-hidden="true"/> : <Clock3 aria-hidden="true"/>}
            </span>
            <span><strong>{label}</strong><small>{detail}</small><span className="sr-only">{reviewed[index] ? 'Checked' : 'Pending'}</span></span>
            <ChevronRight aria-hidden="true" size={16}/>
          </button>
        </li>)}
      </ul>
      {story.hasGaps && <p className="stat-note" data-tone="warning">{missingDetailsNote(story)}</p>}
    </FramePanel>
  );
}

// Level meanings in the words of the Driver Terms ("Complaints and account action"). The terms set the strike thresholds;
// Level 2 is the level the strike rules count (backend: responsibilityReliabilityConsequences).
const levelInfo=<div className="level-info"><dl><div><dt>Level 1</dt><dd>The driver is held responsible. This does not count as a conduct strike.</dd></div><div><dt>Level 2</dt><dd>The driver is held responsible and this counts as an upheld conduct strike.</dd></div></dl><p className="level-info-policy">Driver Terms: 5 upheld conduct strikes lead to a 7-day temporary block. 7 upheld conduct strikes lead to an indefinite block that an administrator can remove.</p><a className="level-info-link" href="/driver-terms" target="_blank" rel="noreferrer">Read the Driver Terms</a></div>;

export function DecisionFields({context,story,action,valid,busy,decision,classification,level,reason,causeOptions,change,onConfirm,reviewed,onNavigate}){
  if(!action)return <div className="chapter-body review-bento">
    <FramePanel aria-labelledby="decision-status-title" label={<h3 id="decision-status-title" className="frame-panel-label"><ClipboardCheck aria-hidden="true"/>{context.finalDecision?'Final decision saved':'Not ready for a decision'}</h3>}>
      <p className="small-note">{context.finalDecision?'This case is complete. See Earlier reviews for the saved outcome.':'Required notifications or appeal steps must finish before this case can be reviewed.'}</p>
    </FramePanel>
    <CheckedRecap story={story} reviewed={reviewed} onNavigate={onNavigate} busy={busy}/>
  </div>;
  const consequence = decision === 'WAIVE' ? 'No action against the driver'
    : level === 'LEVEL_2' ? 'Counts as an upheld conduct strike' : level === 'LEVEL_1' ? 'No conduct strike' : '';
  return <form id="decision-form" aria-label={action==='review'?'Your decision':'Appeal decision'} onSubmit={event=>{event.preventDefault();if(valid)onConfirm();}} className="chapter-body review-bento decision-layout">
    <FramePanel className="decision-form" aria-labelledby="decision-choices-title"
      label={<h3 id="decision-choices-title" className="frame-panel-label"><ClipboardCheck aria-hidden="true"/>{action==='review'?'Your decision':'Appeal decision'}</h3>}>
      <div className="decision-fields">
        <ChoiceCards name="decision" legend="Decision" value={decision} options={choices} onChange={value=>change('decision',value)} disabled={busy}/>
        {decision&&<>
          <ChoiceCards name="classification" legend="Cause of the issue" value={classification} options={causeOptions} onChange={value=>change('classification',value)} disabled={busy}/>
          {decision==='UPHOLD'&&<ChoiceCards name="consequenceLevel" legend="Action level" value={level} options={levels} onChange={value=>change('level',value)} disabled={busy} help="As set by your service policy" info={levelInfo}/>}
          {consequence && <p className="review-consequence" role="status"><ClipboardCheck aria-hidden="true" size={16}/>{consequence}</p>}
        </>}
      </div>
      <div className="form-row decision-reason">
        <Label htmlFor="review-reason">Reason for your decision <span aria-hidden="true">*</span></Label>
        <Textarea id="review-reason" required minLength={3} maxLength={2000} rows={3} value={reason} disabled={busy || !decision} onChange={event=>change('reason',event.target.value)} aria-describedby="review-reason-help" placeholder={decision?'Explain your decision':'Choose an outcome above to write your reason'}/>
        <p className="field-help" id="review-reason-help">3–2,000 characters <span>{reason.length.toLocaleString('en-IN')} / 2,000</span></p>
      </div>
    </FramePanel>
    <CheckedRecap story={story} reviewed={reviewed} onNavigate={onNavigate} busy={busy}/>
  </form>;
}
export function ReviewConfirmation({saved,decision,classification,level,reason,error,valid,busy,setConfirm,save}){return (<DialogContent restoreFocus={()=>saved?document.querySelector('.responsibility-story .stage-title'):document.getElementById('check-save')} icon={ClipboardCheck} title="Save this decision?" description="Check your decision and reason before saving.">
    <dl className="details-list"><div><dt>Decision</dt><dd>{recordScalar(decision,'outcome')}</dd></div><div><dt>Cause of the issue</dt><dd>{recordScalar(classification,'classification')}</dd></div>{decision==='UPHOLD'&&<div><dt>Action level</dt><dd>{recordScalar(level,'consequenceLevel')}</dd></div>}<div><dt>Your reason</dt><dd className="preserve-text">{reason}</dd></div></dl>
    {error&&<Feedback kind="error">{error}</Feedback>}<div className="confirm-actions"><Button variant="outline" className={ORIGINAL_REFRESH_ACTION} disabled={busy} onClick={()=>setConfirm(false)}>Keep editing</Button><Button className={'primary-action '+ORIGINAL_SAVE_ACTION} disabled={!valid||busy} aria-busy={busy} onClick={save}>{busy?<LoaderCircle className="icon-spin"/>:<Save/>}{busy?'Saving decision':error?'Retry saving':'Save decision'}</Button></div>
  </DialogContent>);}

const stepNames = ['The ride', 'What happened', 'Earlier reviews', 'Your decision'];

export function ReviewSteps({step, highest, reviewed, busy, onNavigate}) {
  return (
    <nav className="review-step-wheel" aria-label="Review steps">
      <ol>{stepNames.map((label, index) => {
        const current = step === index;
        const available = index <= highest;
        const complete = reviewed[index];
        return <li key={label}>
          <button
            type="button"
            className="review-step-quarter"
            data-available={available || undefined}
            data-reviewed={complete || undefined}
            aria-current={current ? 'step' : undefined}
            aria-label={`Step ${index + 1}, ${label}${complete ? ', reviewed' : ''}`}
            title={`Step ${index + 1} · ${label}`}
            disabled={busy || !available}
            onClick={() => onNavigate(index)}
          ><span className="review-step-arc" aria-hidden="true"/></button>
        </li>;
      })}</ol>
      <span className="review-step-number" aria-hidden="true">{step + 1}</span>
    </nav>
  );
}
