import {useRef} from 'react';
import {cn} from '@/components/responsibility/utils';
import {FramePanel} from './ui/frame-panel';
import {Bubble, BubbleContent} from './ui/bubble';
import {TableRow,TableCell} from './ui/table';
import {useStageHeight} from './stage-height';

/*
 * Loading skeletons. Each one reuses the real element's classes (and FramePanel itself),
 * so it has the same box, spacing and line heights; only the content is a placeholder.
 * Text placeholders sit inside the real text class so a line keeps the real height.
 */
export function Bone({w,shape,className}) {
  return <span aria-hidden="true" data-shape={shape} className={cn('skeleton-bone',className)} style={w?{width:w}:undefined}/>;
}
const repeat=(count,render)=>Array.from({length:count},(_,index)=>render(index));
function PanelLabel({w}) { return <span className="frame-panel-label"><Bone shape="icon"/><Bone w={w}/></span>; }
function RecordAction({w}) { return <Bone w={w} className="record-action"/>; }

/* Case list: one row per expected case, with each column's own shape. */
export function CaseRowsSkeleton({rows=5}) {
  return repeat(rows,index=><TableRow key={index} className="case-row-skeleton">
    <TableCell data-column="id"><div className="case-id-cell"><Bone shape="square" className="case-id-copy"/><span className="case-id-link"><Bone w="5.5rem"/></span></div>
      {index===0&&<span className="sr-only" role="status">Loading cases…</span>}</TableCell>
    <TableCell data-column="status"><Bone shape="pill" w="6.25rem"/></TableCell>
    <TableCell data-column="booking"><Bone w="5rem"/></TableCell>
    <TableCell data-column="reporter"><span className="source-label"><Bone shape="icon"/><Bone w="3.5rem"/></span></TableCell>
    <TableCell data-column="opened"><Bone w="3.5rem"/><span className="case-opened-time"><Bone w="3rem"/></span></TableCell>
  </TableRow>);
}

/* Search suggestions: the same rows the combobox list shows. */
export function SuggestionsSkeleton() {
  return <div className="p-1"><span className="sr-only" role="status">Searching cases…</span>{repeat(3,index=><div key={index} className="flex min-h-11 flex-col items-start justify-center gap-1 rounded-md px-3 py-2 text-sm">
    <span className="flex w-full items-center justify-between gap-3"><span className="font-medium"><Bone w="5.5rem"/></span><Bone shape="icon"/></span>
    <span className="text-xs"><Bone w="8rem"/></span>
  </div>)}</div>;
}

function CaseRecordSkeleton() {
  return <div className="case-record">
    <div className="case-record-heading"><p className="case-record-id"><Bone shape="icon"/><Bone w="6.5rem"/></p><p className="case-record-title"><Bone w="9rem"/></p></div>
    <div className="case-record-facts">{[['3.5rem','5rem'],['6.5rem','12rem'],['5.5rem','11rem']].map(([label,value])=><div key={label}><p className="case-record-id"><Bone shape="icon"/><Bone w={label}/></p><p className="case-record-title"><Bone w={value}/></p></div>)}</div>
    <div className="case-record-actions"><Bone shape="pill" w="6.5rem"/><Bone shape="pill" w="6rem"/></div>
  </div>;
}

function StepsSkeleton({step}) {
  return <div className="review-step-wheel">
    <ol>{repeat(4,index=><li key={index}><span className="review-step-arc"/></li>)}</ol>
    <span className="review-step-number">{step+1}</span>
  </div>;
}

function StepHeaderSkeleton({step}) {
  return <div className="step-heading-row">
    <StepsSkeleton step={step}/>
    <div className="step-heading">
      <p className="stage-title"><Bone w="14rem"/></p>
      <p className="lead"><Bone w="20rem"/></p>
    </div>
  </div>;
}

function OverviewSkeleton() {
  return <div className="chapter-body review-bento overview-grid">
    <FramePanel as="div" className="ride-brief-panel" label={<PanelLabel w="8rem"/>}>
      <div className="ride-brief">
        <div className="ride-brief-trigger">
          <div className="ride-overview-issue"><strong><Bone w="11rem"/></strong><p><Bone w="7.5rem"/></p></div>
          <ul className="review-evidence-chips brief-signals"><li><Bone shape="pill" w="7rem"/></li><li><Bone shape="pill" w="6rem"/></li></ul>
        </div>
        <div className="ride-brief-route">
          <div className="ride-route"><div className="ride-route-track"><span/><Bone shape="circle"/><span/></div><div className="ride-route-stops"><Bone w="9rem"/><Bone w="9rem"/></div></div>
        </div>
        <div className="ride-brief-milestones">
          <div className="brief-milestones-head"><Bone w="7.5rem"/><Bone w="5rem"/></div>
          <ol className="brief-milestones">{['11rem','10rem','9.5rem'].map(w=><li key={w}><Bone shape="icon"/><Bone w={w}/><Bone w="4.5rem"/></li>)}</ol>
        </div>
      </div>
    </FramePanel>
    <div className="review-bento-stack">
      <FramePanel as="div" className="evidence-readiness-panel" label={<PanelLabel w="8.5rem"/>}>
        <div className="review-coverage"><Bone w="8rem"/><Bone w="100%"/></div>
        <ul className="evidence-checklist" data-compact="true">{['5rem','5.5rem','4.5rem','6rem'].map(w=><li key={w}><Bone shape="icon"/><Bone w={w}/></li>)}</ul>
      </FramePanel>
      <FramePanel as="div" className="case-ledger-panel" label={<PanelLabel w="5.5rem"/>}>
        <dl className="review-separated-rows review-stat-group review-ledger">{['6rem','5rem','7.5rem','7rem'].map(w=><div key={w}><dt><Bone shape="icon"/><Bone w={w}/></dt><dd><Bone w="1.25ch"/></dd></div>)}</dl>
      </FramePanel>
    </div>
  </div>;
}

function EvidenceSkeleton() {
  return <div className="chapter-body evidence-step"><div className="review-bento evidence-panels">
    <FramePanel as="div" className="evidence-panel timeline-panel" label={<PanelLabel w="12rem"/>} aside={<RecordAction w="7rem"/>}>
      <div className="timeline-scroll"><ol className="ride-timeline">{['9rem','11rem','8rem'].map(w=><li key={w} className="history-event"><span className="history-mark"/><div className="history-body"><p><Bone w={w}/></p><div className="history-meta"><Bone w="3.5rem"/></div></div><div className="history-action"><Bone w="3.5rem"/><Bone shape="pill" w="5.5rem"/></div></li>)}</ol></div>
    </FramePanel>
    <div className="review-bento-stack"><FramePanel as="div" className="evidence-panel accounts" label={<PanelLabel w="11rem"/>} aside={<RecordAction w="7rem"/>}>
      <ul className="account-messages">{['driver', 'rider'].map(speaker => <li key={speaker} className="account-message" data-speaker={speaker}>
        <span className="account-speaker source-label"><Bone shape="circle" w="1.5rem"/><Bone w="2.5rem"/></span>
        <Bubble align={speaker === 'rider' ? 'end' : 'start'} variant="secondary"><BubbleContent><Bone w="8rem"/></BubbleContent></Bubble>
      </li>)}</ul>
    </FramePanel>
    <FramePanel as="div" className="event-sources-panel" label={<PanelLabel w="9rem"/>}>
      <dl className="review-separated-rows review-stat-group review-source-stats">{['5rem','6rem'].map(w=><div key={w}><dt><Bone w={w}/></dt><dd><Bone w="1.25ch"/></dd></div>)}</dl>
    </FramePanel></div>
  </div></div>;
}

function EarlierReviewsSkeleton() {
  return <div className="chapter-body review-bento earlier-reviews-panels">
    <FramePanel as="div" className="assessment-card" label={<PanelLabel w="6.5rem"/>} aside={<RecordAction w="8rem"/>}>
      <div className="review-empty"><span/><p><Bone w="10rem"/></p></div>
    </FramePanel>
    <FramePanel as="div" className="earlier-decisions-card" label={<PanelLabel w="11rem"/>}><div className="review-empty"><span/><p><Bone w="10rem"/></p></div></FramePanel>
  </div>;
}

function ChoiceSkeleton({legend,widths,name}) {
  return <div className="choice-cards" data-name={name}><p className="choice-legend"><Bone w={legend}/></p>
    <div className="choice-grid">{widths.map(w=><div key={w} className="choice-card"><span className="choice-radio"/><span className="choice-text"><Bone w={w}/></span></div>)}</div></div>;
}

function DecisionSkeleton() {
  return <div className="chapter-body review-bento decision-layout">
    <FramePanel as="div" className="decision-form" label={<PanelLabel w="6.5rem"/>}>
      <div className="decision-fields"><ChoiceSkeleton legend="4rem" widths={['10rem','12rem']}/></div>
      <div className="form-row decision-reason"><Bone w="9rem"/><Bone shape="block"/><Bone w="7rem"/></div>
    </FramePanel>
    <FramePanel as="div" className="decision-recap" label={<PanelLabel w="7rem"/>}>
      <ul className="review-separated-rows review-checklist">{['5.5rem','6rem'].map(w=><li key={w}><span className="review-check-row"><span className="review-check-mark"/><Bone w={w}/><Bone shape="icon"/></span></li>)}</ul>
    </FramePanel>
  </div>;
}

const stepBodies=[OverviewSkeleton,EvidenceSkeleton,EarlierReviewsSkeleton,DecisionSkeleton];

/* A case while it loads: the case header, step tabs, the step it will open on, and the action bar. */
export function ReviewSkeleton({step=0,footerRef}) {
  const section=useRef(null),Body=stepBodies[step]||OverviewSkeleton;
  useStageHeight(section,`skeleton-${step}`);
  return <div className="review-skeleton" aria-busy="true"><span className="sr-only" role="status">Loading case…</span>
    <div aria-hidden="true"><CaseRecordSkeleton/>
      <div className="review-shell" data-layout="tabs">
        <div className="review-main"><div ref={section} className="step-content" data-stage="true"><StepHeaderSkeleton step={step}/><Body/></div>
          <div ref={footerRef} className="chapter-actions"><div className="chapter-actions-frame"><div className="chapter-actions-inner">
            <Bone shape="button" w="5.25rem"/>{step>0&&step<3&&<span className="acknowledge"><Bone shape="icon"/><Bone w="8rem"/></span>}<Bone shape="button" w="8.5rem" className="primary-action"/>
          </div></div></div>
        </div>
      </div>
    </div>
  </div>;
}
