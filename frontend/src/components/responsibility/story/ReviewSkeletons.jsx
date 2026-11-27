import {useRef} from 'react';
import {cn} from '@/components/responsibility/utils';
import {FramePanel} from './ui/frame-panel';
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
function RecordAction({w}) { return <Bone shape="pill" w={w} className="record-action"/>; }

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
  return <div className="step-tabs"><ol>{repeat(4,index=><li key={index}>
    <span className="step-tab" data-current={index===step||undefined}><Bone w={['3.25rem','5.5rem','6rem','5.5rem'][index]}/></span>
  </li>)}</ol></div>;
}

function StepHeaderSkeleton({step}) {
  return <div className="step-heading-row"><div className="step-heading"><p className="stage-title"><Bone w="14rem"/></p><p className="lead"><Bone w="20rem"/></p></div><StepsSkeleton step={step}/></div>;
}

function OverviewSkeleton() {
  return <div className="chapter-body overview">
    <div className="overview-grid">
      <FramePanel as="div" className="intro-card" label={<PanelLabel w="11rem"/>}>
        <p className="panel-lead"><Bone w="95%"/><br/><Bone w="55%"/></p>
        <ul className="signal-list">{['16rem','14rem','15rem'].map(w=><li key={w}><Bone shape="icon"/><span><Bone w={w}/></span></li>)}</ul>
      </FramePanel>
      <FramePanel as="div" className="review-plan" label={<PanelLabel w="6rem"/>}>
        <ol className="plan-list">{repeat(3,index=><li key={index}><Bone shape="circle" className="plan-number"/><span><strong><Bone w="7rem"/></strong><span><Bone w="11rem"/></span></span></li>)}</ol>
      </FramePanel>
    </div>
    <div className="stat-tiles">{['6rem','5rem','7rem','8rem'].map(w=><FramePanel key={w} as="div" className="stat-tile" label={<PanelLabel w={w}/>}><p className="stat-value"><Bone w="1.25ch"/></p><p className="stat-note"><Bone w="8rem"/></p></FramePanel>)}</div>
  </div>;
}

function EvidenceSkeleton() {
  return <div className="chapter-body evidence-body"><div className="evidence-step"><div className="evidence-panels">
    <div className="timeline-column"><FramePanel as="div" className="evidence-panel timeline-panel" label={<PanelLabel w="12rem"/>} aside={<RecordAction w="7rem"/>}>
      <div className="timeline-scroll"><ol className="ride-timeline">{['9rem','11rem','8rem'].map(w=><li key={w} className="history-event"><span className="history-mark"/><div className="history-body"><div className="history-head"><h3><Bone w={w}/></h3><time><Bone w="3.5rem"/></time></div><p><Bone w="80%"/></p><div className="history-meta"><Bone w="3.5rem"/><Bone shape="pill" w="5.5rem"/></div></div></li>)}</ol></div>
    </FramePanel></div>
    <div className="accounts-panel"><FramePanel as="div" className="evidence-panel accounts" label={<PanelLabel w="11rem"/>} aside={<RecordAction w="7rem"/>}>
      <ul className="account-columns">{['85%','70%'].map(w=><li key={w} className="account-quote"><span className="account-speaker source-label"><Bone shape="icon"/><Bone w="3rem"/></span><blockquote><p><Bone w={w}/><br/><Bone w="50%"/></p></blockquote></li>)}</ul>
    </FramePanel></div>
  </div></div></div>;
}

function EarlierReviewsSkeleton() {
  return <div className="chapter-body"><div className="earlier-reviews-panels">
    <FramePanel as="div" className="assessment-card" label={<PanelLabel w="6.5rem"/>} aside={<RecordAction w="8rem"/>}>
      <div className="ai-verdict"><p className="assessment-outcome"><Bone w="16rem"/></p><p className="assessment-summary"><Bone w="95%"/><br/><Bone w="55%"/></p></div>
      <div className="basis"><p className="basis-title"><Bone w="10rem"/></p><ul className="basis-list">{['8rem','14rem','16rem'].map(w=><li key={w}><Bone shape="icon"/><span><Bone w={w}/></span></li>)}</ul></div>
    </FramePanel>
    <FramePanel as="div" className="earlier-decisions-card" label={<PanelLabel w="11rem"/>}><p className="empty-line"><Bone w="80%"/></p></FramePanel>
  </div></div>;
}

function ChoiceSkeleton({legend,widths,name}) {
  return <div className="choice-cards" data-name={name}><p className="choice-legend"><Bone w={legend}/></p>
    <div className="choice-grid">{widths.map(w=><div key={w} className="choice-card"><span className="choice-radio"/><span className="choice-text"><Bone w={w}/></span></div>)}</div></div>;
}

function DecisionSkeleton() {
  return <div className="chapter-body decision-layout">
    <div className="decision-form frame-panel" data-slot="frame-panel">
      <div className="frame-panel-rim"><PanelLabel w="6.5rem"/></div>
      <div className="frame-panel-body decision-fields">
        <ChoiceSkeleton legend="4rem" widths={['10rem','12rem']}/>
        <ChoiceSkeleton legend="7rem" name="classification" widths={['8rem','6rem','7.5rem','7rem']}/>
        <div className="form-row"><p className="skeleton-form-label"><Bone w="10rem"/></p><Bone shape="block" className="skeleton-textarea"/><p className="field-help"><Bone w="7rem"/><span><Bone w="3.5rem"/></span></p></div>
      </div>
    </div>
    <FramePanel as="div" className="decision-recap" label={<PanelLabel w="7rem"/>}>
      <dl className="recap-list">{['5.5rem','4.5rem','6rem','6rem','7rem'].map(w=><div key={w}><dt><Bone w={w}/></dt><dd><Bone w="6rem"/></dd></div>)}</dl>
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
            <Bone shape="button" w="5.25rem"/>{step>0&&step<3&&<span className="acknowledge"><Bone shape="icon"/><Bone w="15rem"/></span>}<Bone shape="button" w="8.5rem" className="primary-action"/>
          </div></div></div>
        </div>
      </div>
    </div>
  </div>;
}
