import {useLayoutEffect,useRef,useState} from 'react';
import {Badge} from '../ui/badge';
import {Button} from '../ui/button';
import {Avatar, AvatarFallback} from '../ui/avatar';
import {FramePanel} from './ui/frame-panel';
import {Bubble, BubbleContent} from './ui/bubble';
import {RecordDetails} from '../RecordViewer';
import {Dialog,DialogContent,DialogTrigger} from './ui/motion-dialog';
import {ExternalLink,TriangleAlert,History,Bot,CalendarDays,MessageSquareText,Clock3,FileText,Globe,CarFront} from './ui/icons';
import {Feedback} from './ui/feedback';
import {count,listNames} from './story-format';
import {recordLabel,recordScalar} from '../../../lib/responsibilityPresentation';
const eventIcons = { assignment: CarFront, location: Globe, routing: Globe, notification: MessageSquareText, cancellation: TriangleAlert };
/* Records open in a side sheet (bottom sheet on phones) so the step stays in view. */
export function RecordDialog({title,value,label='View details',ariaLabel,layout,summary,inRim=false}) {
  const Action = inRim ? Button : Badge;
  const actionProps = inRim ? {variant:'ghost',size:'sm'} : {variant:'outline'};
  return <Dialog>
    <Action asChild className="record-action" {...actionProps}>
      <DialogTrigger type="button" aria-label={ariaLabel || label}>
        {label}<ExternalLink data-icon="inline-end" aria-hidden="true"/>
      </DialogTrigger>
    </Action>
    <DialogContent variant="sheet" className="record-details-dialog" title={title} description="Saved details · India time (IST)">
      {summary&&<p className="record-summary">{summary}</p>}
      <RecordDetails title={title} value={value} layout={layout}/>
    </DialogContent>
  </Dialog>;
}
function PickupTiming({ timing }) {
  const { expected, reached, expectedLabel, deltaMs } = timing;
  const minutes = Math.round(Math.abs(deltaMs) / 60_000);
  const gap = deltaMs === 0 ? 'Same time' : `${minutes ? `${minutes} min` : '<1 min'} ${deltaMs < 0 ? 'early' : 'late'}`;
  const points = [[expectedLabel, expected], ['Recorded arrival', reached]];
  if (deltaMs < 0) points.reverse();
  return (
    <figure className="pickup-timing" aria-label="Pickup timing in India time">
      <figcaption><Clock3 aria-hidden="true" size={16}/>Pickup timing <strong>{gap}</strong></figcaption>
      <dl>{points.map(([label, time]) => <div key={label}>
        <dt>{label}</dt>
        <dd><time dateTime={time.dateTime}>{expected.date !== reached.date && `${time.date} · `}{time.time.replace(/:\d{2}(?:\.\d+)? (?=[AP]M)/, ' ').replace(/ IST$/, '')}</time></dd>
      </div>)}</dl>
    </figure>
  );
}

function usePanelScroll(content) {
  const viewport = useRef(null), list = useRef(null);
  const [scrollable, setScrollable] = useState(false);
  useLayoutEffect(() => {
    const element = viewport.current;
    let frame;
    function measure() {
      setScrollable(element.scrollHeight > element.clientHeight + 1);
    }
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(element);
    observer.observe(list.current);
    measure();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [content]);
  return { viewport, list, scrollable };
}

function RideTimeline({ records, allRecords }) {
  const { viewport, list, scrollable } = usePanelScroll(records);
  return <FramePanel as="div" className="evidence-panel timeline-panel" role="region" aria-label="Ride timeline" rimClassName="timeline-heading"
    label={<p className="frame-panel-label"><CalendarDays/>{records[0]?.date ? `${records[0].date} · India time (IST)` : 'Saved ride events'}</p>}
    aside={<span className="frame-panel-actions">{scrollable && <span id="timeline-scroll-help">Scroll for more<span className="sr-only"> events. Focus this list and use the arrow keys to scroll.</span></span>}<RecordDialog inRim title="All ride records" label="All ride records" value={allRecords}/></span>}>
    <div ref={viewport} className="timeline-scroll" data-scrollable={scrollable}
      tabIndex={scrollable ? 0 : undefined} role={scrollable ? 'region' : undefined}
      aria-label={scrollable ? 'Scrollable ride events' : undefined} aria-describedby={scrollable ? 'timeline-scroll-help' : undefined}>
      {!records.length && <p className="small-note">No ride events have been saved yet.</p>}<ol ref={list} className="ride-timeline" aria-label="Saved ride events">{records.map((record, index) => {
        const Icon = eventIcons[record.category] || FileText;
        return <li key={`${record.id}-${index}`} className="history-event" data-by={record.by}>
        <span className="history-mark" data-category={record.category} aria-hidden="true"><Icon size={14}/></span>
        <div className="history-body">
          <h3>{record.title}</h3>
          <div className="history-meta"><span className="history-by">{record.by}</span>{record.unavailable && <span className="history-unavailable">Unavailable</span>}</div>
          {record.body && <p>{record.body}</p>}
        </div>
        <div className="history-action">
          {record.at ? <time dateTime={record.at}>{record.date !== records[0]?.date && record.date && `${record.date} · `}{record.time}</time> : <span>Time not recorded</span>}
          <RecordDialog title={record.title} value={record.raw} label="View record" ariaLabel={`View record ${index + 1}: ${record.title}`} />
        </div>
      </li>})}</ol>
    </div>
  </FramePanel>;
}

// Each point the saved accounts disagree on, with the two answers side by side.
function DifferenceRows({conflicts, timeline}) {
  const sources = new Map(timeline.map(record => [record.id, record.by]));
  return <div className="difference-rows"><p className="basis-title">Where they differ</p>
    <dl>{conflicts.map((conflict, index) => {
      const observations = Array.isArray(conflict?.observations) ? conflict.observations : [];
      return <div key={index}><dt>{typeof conflict?.claimKey === 'string' ? recordLabel(conflict.claimKey) : `Point ${index + 1}`}</dt>
        <dd>{observations.map((item, position) => {
          const value = item && typeof item === 'object' ? item.value : item;
          const structured = value !== null && typeof value === 'object';
          const roles = new Set((Array.isArray(item?.evidenceIds) ? item.evidenceIds : []).map(id => sources.get(id)).filter(Boolean));
          return <span key={position} className="difference-value">
            {roles.size === 1 && <small>{[...roles][0]}</small>}
            {structured ? `Saved value ${position + 1}` : recordScalar(value, 'value')}
          </span>;
        })}</dd></div>;
    })}</dl></div>;
}

function EvidenceSummary({story}) {
  if (story.pickupTiming) return <FramePanel aria-labelledby="recorded-timing-title"
    label={<h3 id="recorded-timing-title" className="frame-panel-label"><Clock3 aria-hidden="true"/>Scheduled and recorded pickup</h3>}>
    <PickupTiming timing={story.pickupTiming}/>
  </FramePanel>;
  if (!story.timeline.length) return null;
  const sources = new Map();
  for (const event of story.timeline) sources.set(event.by, (sources.get(event.by) || 0) + 1);
  return <FramePanel className="event-sources-panel" aria-labelledby="event-sources-title"
    label={<h3 id="event-sources-title" className="frame-panel-label"><FileText aria-hidden="true"/>Ride event sources</h3>}>
    <dl className="review-separated-rows review-stat-group review-source-stats">
      {[...sources].map(([source, total]) => <div key={source}><dt>{source}</dt><dd>{total}</dd></div>)}
    </dl>
  </FramePanel>;
}

function AccountConversation({story}) {
  const { viewport, list, scrollable } = usePanelScroll(story.accountMessages);
  return <div ref={viewport} className="accounts-scroll" data-scrollable={scrollable}
    tabIndex={scrollable ? 0 : undefined} role={scrollable ? 'region' : undefined}
    aria-label={scrollable ? 'Scrollable driver and rider accounts' : undefined}>
    <div ref={list} className="accounts-content">
      {story.accountMessages.length ? <ol className="account-messages" role="list" aria-label="Saved statements and system messages">
        {story.accountMessages.map(({ id, role, body }) => {
          if (role === 'System') return <li key={id} className="account-checkpoint">
            <span><span className="sr-only">System: </span>{body}</span>
          </li>;
          const rider = role === 'Rider';
          const speakerId = "account-speaker-" + id;
          return <li key={id} className="account-message" data-speaker={role.toLowerCase()}>
            <span id={speakerId} className="account-speaker source-label"><Avatar className="size-6" aria-hidden="true"><AvatarFallback className="text-xs">{role[0]}</AvatarFallback></Avatar>{role}</span>
            <Bubble align={rider ? 'end' : 'start'} variant={rider ? 'default' : 'secondary'}>
              <BubbleContent render={<blockquote aria-labelledby={speakerId}/>}>{body}</BubbleContent>
            </Bubble>
          </li>;
        })}
      </ol> : <p className="small-note">No driver or rider statements were saved.</p>}
      {story.conflicts.length > 0 && <DifferenceRows conflicts={story.conflicts} timeline={story.timeline}/>}
    </div>
  </div>;
}

export function EvidenceStep({story, context}) {
  return <div className="chapter-body evidence-step">
    {story.hasGaps ? <div className="gap-notice" role="note"><TriangleAlert aria-hidden="true" size={16}/><p><strong>Missing details</strong>{story.missing.length ? ` · ${listNames(story.missing)}` : ' · Some booking details were unavailable'}</p></div>
      : !story.completenessKnown ? <p className="small-note">The saved records do not confirm whether all booking details are available.</p> : null}
    <div className="review-bento evidence-panels">
      <RideTimeline records={story.timeline} allRecords={{evidence:context.evidence,evidenceVersions:context.evidenceVersions}}/>
      <div className="review-bento-stack">
        <FramePanel className="evidence-panel accounts" aria-labelledby="accounts-heading"
          label={<h3 id="accounts-heading" className="frame-panel-label"><MessageSquareText/>{story.conflicts.length ? 'Where the accounts differ' : 'Driver and rider accounts'}</h3>}
          aside={story.conflicts.length > 0 && <RecordDialog inRim title="Differences in the saved accounts" label={`View ${count(story.conflicts.length, 'difference')}`} summary={`The saved accounts give different answers on ${count(story.conflicts.length, 'point')}.`} value={story.conflicts} layout="differences"/>}>
          <AccountConversation story={story}/>
        </FramePanel>
        <EvidenceSummary story={story}/>
      </div>
    </div>
  </div>;
}

function ReviewEmpty({Icon, children}) {
  return <div className="review-empty"><span aria-hidden="true"><Icon size={22}/></span><p>{children}</p></div>;
}

export function EarlierReviewsStep({story,context}) {
  const {envelope, validation} = story.model;
  const hasAssessment = envelope || validation || context.shadowResult || context.shadowHistory?.length || context.adjudicationWork;
  return <div className="chapter-body review-bento earlier-reviews-panels">
    <FramePanel className="assessment-card" aria-labelledby="ai-suggestion-title"
      label={<h3 id="ai-suggestion-title" className="frame-panel-label"><Bot/>AI suggestion</h3>}
      aside={hasAssessment ? <RecordDialog inRim title="Full AI assessment" label="Full AI assessment" layout="assessment" summary={story.aiSummary} value={{suggestion:envelope,informationChecks:validation,serviceRules:context.shadowResult,assessmentHistory:context.shadowHistory,work:context.adjudicationWork}}/> : null}>
      {envelope ? <div className="review-suggestion">
        <span className="review-illustration-icon" aria-hidden="true"><Bot size={24}/></span>
        <div><p className="assessment-outcome">{story.aiOutcome}</p><p className="assessment-summary">Advisory suggestion</p></div>
      </div> : <ReviewEmpty Icon={Bot}>{story.aiOutcome}</ReviewEmpty>}
      {validation?.valid===false&&<Feedback kind="error">The AI suggestion failed its information checks. Review the saved records before deciding.</Feedback>}
      {envelope && <ul className="review-evidence-chips" aria-label="Available case records">
        <li><CalendarDays aria-hidden="true" size={14}/>{count(story.timeline.length, 'saved event')}</li>
        <li><MessageSquareText aria-hidden="true" size={14}/>{count(story.statements.length, 'saved account')}</li>
        {story.hasGaps && <li data-warning="true"><TriangleAlert aria-hidden="true" size={14}/>Missing details</li>}
      </ul>}
    </FramePanel>
    <FramePanel className="earlier-decisions-card" aria-labelledby="earlier-decisions-title"
      label={<h3 id="earlier-decisions-title" className="frame-panel-label"><History/>Decision history</h3>}
      aside={(context.provisionalDecision || context.appeal || context.appealWindow || context.finalDecision) && <RecordDialog inRim title="Decision and appeal records" label="Decision and appeal records" value={{initialDecision:context.provisionalDecision,appealWindow:context.appealWindow,appeal:context.appeal,appealReview:context.appealReview,finalDecision:context.finalDecision}}/>}>
      {story.decisionHistory.length ? <ol className="decision-history review-decision-history">{story.decisionHistory.map(item => <li key={item.title}>
        <span className="history-mark" aria-hidden="true"><FileText size={14}/></span>
        <div className="history-body"><h4>{item.title}</h4>{item.outcome && <p>{item.outcome}</p>}</div>
        <div className="history-action">
          {item.date && <time dateTime={item.date.dateTime}>{item.date.date}</time>}
          <RecordDialog title={item.title} label="View record" summary={item.reason} value={item.value}/>
        </div>
      </li>)}</ol> : <ReviewEmpty Icon={History}>No decisions or appeals saved</ReviewEmpty>}
    </FramePanel>
  </div>;
}
