import {useLayoutEffect,useRef,useState} from 'react';
import {Badge} from '../ui/badge';
import {FramePanel} from './ui/frame-panel';
import {RecordDetails} from '../RecordViewer';
import {Dialog,DialogContent,DialogTrigger} from './ui/motion-dialog';
import {SourceIcon,ExternalLink,TriangleAlert,History,Bot,CalendarDays,MessageSquareText} from './ui/icons';
import {Feedback} from './ui/feedback';
import {count,listNames} from './story-format';
import {recordLabel,recordScalar} from '../../../lib/responsibilityPresentation';
const sourceBadges={Driver:{label:'By driver',tone:'info'},Rider:{label:'By rider',tone:'source-rider'},'Booking record':{label:'Booking record',tone:'source-booking'}};
/* Records open in a side sheet (bottom sheet on phones) so the step stays in view. */
export function RecordDialog({title,value,label='View details',ariaLabel,layout,summary}){return <Dialog><Badge asChild variant="outline" className="record-action"><DialogTrigger type="button" aria-label={ariaLabel || label}>{label}<ExternalLink data-icon="inline-end" aria-hidden="true"/></DialogTrigger></Badge><DialogContent variant="sheet" className="record-details-dialog" title={title} description="Saved details · India time (IST)">{summary&&<p className="record-summary">{summary}</p>}<RecordDetails title={title} value={value} layout={layout}/></DialogContent></Dialog>;}
export function RideTimeline({ records, allRecords }) {
  const viewport = useRef(null), list = useRef(null);
  const [scrollable, setScrollable] = useState(false);
  useLayoutEffect(() => {
    const element = viewport.current, panel = element.closest('.timeline-panel');
    const accounts = panel.closest('.evidence-panels').querySelector('.accounts-panel');
    const heading = panel.querySelector('.timeline-heading');
    let frame;
    function measure() {
      const bounds = panel.getBoundingClientRect(), reference = accounts.getBoundingClientRect();
      const beside = Math.abs(bounds.top - reference.top) < 1;
      const value = beside ? `${reference.height}px` : '';
      if (panel.style.getPropertyValue('--timeline-panel-window') !== value) {
        if (value) panel.style.setProperty('--timeline-panel-window', value);
        else panel.style.removeProperty('--timeline-panel-window');
      }
      panel.dataset.heightBound = beside ? 'accounts' : 'viewport';
      setScrollable(element.scrollHeight > element.clientHeight + 1);
    }
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(panel);
    observer.observe(accounts);
    observer.observe(heading);
    observer.observe(element);
    observer.observe(list.current);
    measure();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [records]);
  return <FramePanel as="div" className="evidence-panel timeline-panel" role="region" aria-label="Ride timeline" rimClassName="timeline-heading"
    label={<p className="frame-panel-label date-label"><CalendarDays/>{records[0]?.date ? `${records[0].date} · India time (IST)` : 'Saved ride events'}</p>}
    aside={<span className="frame-panel-actions">{scrollable && <span id="timeline-scroll-help" className="timeline-scroll-hint">Scroll for more<span className="sr-only"> events. Focus this list and use the arrow keys to scroll.</span></span>}<RecordDialog title="All ride records" label="All ride records" value={allRecords}/></span>}>
    <div ref={viewport} className="timeline-scroll" data-scrollable={scrollable}
      tabIndex={scrollable ? 0 : undefined} role={scrollable ? 'region' : undefined}
      aria-label={scrollable ? 'Scrollable ride events' : undefined} aria-describedby={scrollable ? 'timeline-scroll-help' : undefined}>
      {!records.length && <p className="small-note">No ride events have been saved yet.</p>}<ol ref={list} className="ride-timeline" aria-label="Saved ride events">{records.map((record, index) => <li key={`${record.id}-${index}`} className="history-event" data-by={record.by}>
        <span className="history-mark" aria-hidden="true"><SourceIcon by={record.by} size={14} /></span>
        <div className="history-body">
          <div className="history-head"><h3>{record.title}</h3><time dateTime={record.at}>{records.some(item => item.date !== records[0]?.date) && record.date && <>{record.date} · </>}{record.time}</time></div>
          <p>{record.body}</p>
          <div className="history-meta"><span className="history-by">{sourceBadges[record.by]?.label || record.by}</span>
            <RecordDialog title={record.title} value={record.raw} label="View record" ariaLabel={`View record ${index + 1}`} /></div>
        </div>
      </li>)}</ol>
    </div>
  </FramePanel>;
}

// Each point the saved accounts disagree on, with the two answers side by side.
function DifferenceRows({conflicts}) {
  return <div className="difference-rows"><p className="basis-title">Where they differ</p>
    <dl>{conflicts.map((conflict, index) => {
      const values = (Array.isArray(conflict?.observations) ? conflict.observations : []).map(item => recordScalar(item && typeof item === 'object' ? item.value : item, 'value'));
      return <div key={index}><dt>{typeof conflict?.claimKey === 'string' ? recordLabel(conflict.claimKey) : `Point ${index + 1}`}</dt>
        <dd>{values.map((value, position) => <span key={position} className="difference-value">{value}</span>)}</dd></div>;
    })}</dl></div>;
}

export function EvidenceStep({story, context}) {
  return <div className="evidence-step">
    {story.hasGaps ? <div className="gap-notice" role="note"><TriangleAlert aria-hidden="true" size={16}/><p><strong>Some booking details are missing.</strong> {story.missing.length ? `Not saved: ${listNames(story.missing)}. ` : ''}Review what is available.</p></div>
      : !story.completenessKnown ? <p className="small-note">The saved records do not confirm whether all booking details are available.</p> : null}
    <div className="evidence-panels">
    <div className="timeline-column"><RideTimeline records={story.timeline} allRecords={{evidence:context.evidence,evidenceVersions:context.evidenceVersions}}/></div>
    <section className="accounts-panel" aria-labelledby="accounts-heading">
      <FramePanel as="div" className="evidence-panel accounts"
        label={<h3 id="accounts-heading" className="frame-panel-label"><MessageSquareText/>{story.conflicts.length ? 'Where the accounts differ' : 'Driver and rider accounts'}</h3>}
        aside={story.conflicts.length > 0 && <RecordDialog title="Differences in the saved accounts" label={`View ${count(story.conflicts.length, 'difference')}`} summary={`The saved accounts give different answers on ${count(story.conflicts.length, 'point')}.`} value={story.conflicts} layout="differences"/>}>
        {story.statements.length ? <ul className="account-columns" aria-label="Saved driver and rider statements">{story.statements.map((item,index) => <li className="account-quote" data-speaker={item.role.toLowerCase()} key={item.id}>
          <span className="account-speaker source-label" id={`statement-speaker-${index}`}><SourceIcon by={item.role} size={14}/>{item.role}</span>
          <blockquote aria-labelledby={`statement-speaker-${index}`}><p>{item.body}</p></blockquote>
        </li>)}</ul> : <p className="small-note">No driver or rider statements were saved.</p>}
        {story.conflicts.length > 0 && <DifferenceRows conflicts={story.conflicts}/>}
      </FramePanel>
    </section>
    </div>
  </div>;
}

export function EarlierReviewsStep({story,context}) {
  const basis=[
    story.timeline.length>0&&[CalendarDays,count(story.timeline.length,'saved ride event')],
    story.statements.length>0&&[MessageSquareText,'The saved driver and rider accounts'],
    story.hasGaps&&[TriangleAlert,'A notice that booking information is incomplete'],
  ].filter(Boolean);
  return <div className="earlier-reviews-panels">
    <FramePanel className="assessment-card" aria-labelledby="ai-suggestion-title"
      label={<h3 id="ai-suggestion-title" className="frame-panel-label"><Bot/>AI suggestion</h3>}
      aside={<RecordDialog title="Full AI assessment" label="Full AI assessment" layout="assessment" summary={story.aiSummary} value={{suggestion:story.model.envelope,informationChecks:story.model.validation,serviceRules:context.shadowResult,assessmentHistory:context.shadowHistory,work:context.adjudicationWork}}/>}>
      <div className="ai-verdict"><p className="assessment-outcome">{story.aiOutcome}</p><p className="assessment-summary">{story.aiSummary}</p></div>
      {story.model.validation?.valid===false&&<Feedback kind="error">The AI suggestion failed its information checks. Review the saved records before deciding.</Feedback>}
      <div className="basis"><p className="basis-title">The records behind this</p>
        <ul className="basis-list">{basis.length ? basis.map(([Icon,text]) => <li key={text}><Icon size={16} aria-hidden="true"/><span>{text}</span></li>) : <li><span>No supporting ride records were saved.</span></li>}</ul></div>
    </FramePanel>
    <FramePanel className="earlier-decisions-card" aria-labelledby="earlier-decisions-title"
      label={<h3 id="earlier-decisions-title" className="frame-panel-label"><History/>Earlier human decisions</h3>}
      aside={(context.provisionalDecision || context.appeal || context.appealWindow || context.finalDecision) && <RecordDialog title="Decision and appeal records" label="Decision and appeal records" value={{initialDecision:context.provisionalDecision,appealWindow:context.appealWindow,appeal:context.appeal,appealReview:context.appealReview,finalDecision:context.finalDecision}}/>}>
      {story.decisions.length ? <ol className="decision-history">{story.decisions.map(item => <li key={item.title}><div className="assessment-title"><h4>{item.title}</h4><RecordDialog title={item.title} label="View decision" value={item.value}/></div>
          <dl className="recap-list"><div><dt>Outcome</dt><dd>{item.outcome}</dd></div>{item.date && <div><dt>Decided</dt><dd><time dateTime={item.date.dateTime}>{item.date.date} · {item.date.time}</time></dd></div>}{item.reason && <div><dt>Reason</dt><dd className="preserve-text">{item.reason}</dd></div>}</dl></li>)}</ol>
        : <p className="empty-line">No human decisions have been saved for this case.</p>}
    </FramePanel>
  </div>;
}
