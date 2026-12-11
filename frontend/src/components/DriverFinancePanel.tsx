import { Button as ReviewButton } from "./responsibility/ui/button";
import { Input } from "./responsibility/ui/input";
import InlineError from "./ui/InlineError";
import { DetailCard, DetailField, DetailFieldList, DetailSection, FactPill } from "./ui/RecordDetailParts";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { useWebsiteCopy } from '../hooks/useWebsiteCopy';

const money = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value ?? 0);

type Props = { driverId: string };

const DriverFinancePanel = ({ driverId }: Props) => {
  const api = useApi();
  const copy = useWebsiteCopy();
  const [finance, setFinance] = useState<any>(null);
  const [reconciliation, setReconciliation] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const mutationPending = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [adjustmentNote, setAdjustmentNote] = useState('');
  const [adjustmentReference, setAdjustmentReference] = useState(() => `adj-${driverId}-${Date.now()}`);
  const [repairNote, setRepairNote] = useState('Reconcile cached wallet balance to ledger');
  const [repairReference, setRepairReference] = useState(() => `repair-${driverId}-${Date.now()}`);
  const [payoutReference, setPayoutReference] = useState(() => `payout-${driverId}-${Date.now()}`);

  const load = useCallback(async () => {
    const [financeResult, reconciliationResult, batchesResult] = await Promise.all([
      api.getDriverFinance(driverId),
      api.getFinanceReconciliation(),
      api.getPayoutBatches(),
    ]);
    if (financeResult.error) setError(financeResult.error);
    else setFinance(financeResult);
    if (!reconciliationResult.error) {
      setReconciliation(reconciliationResult.drivers?.find((row: any) => row.id === driverId) ?? null);
    }
    if (!batchesResult.error) setBatches(batchesResult.batches ?? []);
  }, [api, driverId]);

  useEffect(() => { void load(); }, [load]);

  const run = async (key: string, action: () => Promise<any>, success: string) => {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setBusy(key);
    setError(null);
    setMessage(null);
    try {
      const result = await action();
      if (result?.error) setError(result.error);
      else {
        setMessage(success);
        await load();
      }
      return result;
    } catch {
      setError("Request failed. Please try again.");
    } finally {
      mutationPending.current = false;
      setBusy(null);
    }
  };

  const driverBatches = useMemo(() => batches.filter((batch) =>
    batch.payouts?.some((payout: any) => payout.driverId === driverId)), [batches, driverId]);

  const submitAdjustment = async () => {
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric === 0 || !adjustmentNote.trim() || !adjustmentReference.trim()) {
      setError('Enter a non-zero amount, note, and stable reference.');
      return;
    }
    const result = await run('adjust', () => api.postDriverFinanceAdjustment(driverId, {
      amount: numeric,
      note: adjustmentNote.trim(),
      reference: adjustmentReference.trim(),
    }), 'Wallet adjustment posted.');
    if (result && !result.error) {
      setAmount('');
      setAdjustmentNote('');
      setAdjustmentReference(`adj-${driverId}-${Date.now()}`);
    }
  };

  const createAndExecutePayout = async () => {
    if (mutationPending.current || !finance?.payoutAccount.verified || finance.balances.available <= 0 || !payoutReference.trim()) return;
    mutationPending.current = true;
    setBusy('payout');
    setError(null);
    setMessage(null);
    try {
      const created = await api.createPayoutBatch({ reference: payoutReference.trim(), driverIds: [driverId] });
      if (created.error) { setError(created.error); return; }
      const executed = await api.executePayoutBatch(created.id);
      if (executed.error) { setError(executed.error); return; }
      setMessage(`Payout batch ${executed.batch?.status ?? 'submitted'}.`);
      setPayoutReference(`payout-${driverId}-${Date.now()}`);
      await load();
    } catch {
      setError("Request failed. Please try again.");
    } finally {
      mutationPending.current = false;
      setBusy(null);
    }
  };

  const title = copy('Wallet, payouts and reconciliation');
  if (!finance) {
    return (
      <DetailSection title={title}>
        <DetailCard>
          <div className="py-3 text-ink-muted">{error ? <InlineError>{error}</InlineError> : 'Loading finance…'}</div>
        </DetailCard>
      </DetailSection>
    );
  }

  return (
    <DetailSection title={title} meta={`Cache ${money(finance.cacheBalance)}`}>
      <DetailCard className="divide-y divide-border">
        <DetailFieldList columns={3} className="record-wallet-metrics">
          <DetailField label="Available">{money(finance.balances.available)}</DetailField>
          <DetailField label="Held">{money(finance.balances.held)}</DetailField>
          <DetailField label="Total">{money(finance.balances.total)}</DetailField>
        </DetailFieldList>
        <DetailFieldList>
          <DetailField label="Payout UPI">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="text-base font-semibold wrap-anywhere">{finance.payoutAccount.upiId || 'Not linked'}</span>
              <ReviewButton variant="outline" size="sm" aria-busy={busy === "verify"}
                disabled={!finance.payoutAccount.upiId || busy !== null}
                onClick={() => run('verify', () => api.setPayoutVerification(driverId, !finance.payoutAccount.verified), finance.payoutAccount.verified ? 'Payout verification removed.' : 'Payout account verified.')}
              >
                {finance.payoutAccount.verified ? 'Remove verification' : 'Verify UPI'}
              </ReviewButton>
            </div>
          </DetailField>
        </DetailFieldList>

        <div className="grid gap-2 py-3">
          <h4 className="text-base font-semibold">Manual wallet adjustment</h4>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input disabled={busy !== null} inputMode="decimal" aria-label="Amount" placeholder="Amount, e.g. -150 or 250" value={amount} onChange={(event) => setAmount(event.target.value)} />
            <Input disabled={busy !== null} aria-label="Stable reference" placeholder="Stable reference" value={adjustmentReference} onChange={(event) => setAdjustmentReference(event.target.value)} />
          </div>
          <Input disabled={busy !== null} aria-label="Reason / audit note" placeholder="Reason / audit note" value={adjustmentNote} onChange={(event) => setAdjustmentNote(event.target.value)} />
          <ReviewButton variant="outline" size="sm" className="justify-self-start" aria-busy={busy === "adjust"} disabled={busy !== null} onClick={submitAdjustment}>Post adjustment</ReviewButton>
        </div>

        <div>
          <DetailFieldList>
            <DetailField label="Reconciliation">
              {reconciliation
                ? <span className={`font-semibold ${reconciliation.inSync ? 'text-status-success' : 'text-status-danger'}`}>{reconciliation.inSync ? 'Ledger and cache match' : `Drift ${money(reconciliation.drift)}`}</span>
                : <span className="text-ink-muted">Unavailable</span>}
            </DetailField>
          </DetailFieldList>
          {reconciliation && !reconciliation.inSync && (
            <div className="grid gap-2 pb-3">
              <Input disabled={busy !== null} aria-label="Repair reference" placeholder="Repair reference" value={repairReference} onChange={(event) => setRepairReference(event.target.value)} />
              <Input disabled={busy !== null} aria-label="Repair audit note" placeholder="Repair audit note" value={repairNote} onChange={(event) => setRepairNote(event.target.value)} />
              <ReviewButton variant="outline" size="sm" className="justify-self-start" aria-busy={busy === "repair"} disabled={busy !== null} onClick={() => run('repair', () => api.repairDriverFinance(driverId, { reference: repairReference.trim(), note: repairNote.trim() }), 'Wallet cache repaired and audited.')}>Repair cached balance</ReviewButton>
            </div>
          )}
        </div>

        <div className="grid gap-2 py-3">
          <h4 className="text-base font-semibold">Payout</h4>
          <p className="text-sm text-ink-muted">Creates a batch for this captain’s current positive available balance, then sends it through the configured payout provider.</p>
          <Input disabled={busy !== null} aria-label="Stable payout reference" placeholder="Stable payout reference" value={payoutReference} onChange={(event) => setPayoutReference(event.target.value)} />
          <ReviewButton size="sm" className="justify-self-start" aria-busy={busy === "payout"} disabled={busy !== null || !payoutReference.trim() || !finance.payoutAccount.verified || finance.balances.available <= 0} onClick={createAndExecutePayout}>Create & execute payout</ReviewButton>
          {driverBatches.slice(0, 3).map((batch) => (
            <div key={batch.id} className="border-t border-border pt-2 text-xs text-ink-muted">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-ink wrap-anywhere">{batch.reference}</span><FactPill>{batch.status}</FactPill></div>
              {batch.payouts?.filter((p: any) => p.driverId === driverId).map((payout: any) => (
                <div key={payout.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span><span className="text-sm font-semibold text-ink tabular-nums">{money((payout.amount ?? 0) / 100)}</span> · {payout.status}</span>
                  {payout.externalPayoutId && <ReviewButton variant="outline" size="sm" disabled={busy !== null} aria-busy={busy === `refresh-${payout.id}`} onClick={() => run(`refresh-${payout.id}`, () => api.refreshPayout(payout.id), 'Payout status refreshed.')}>Refresh</ReviewButton>}
                </div>
              ))}
            </div>
          ))}
        </div>

        {finance.openHolds.length > 0 && (
          <div className="pt-3">
            <h4 className="text-base font-semibold">Open wallet holds</h4>
            <DetailFieldList>
              {finance.openHolds.map((hold: any) => <DetailField key={hold.bookingId} label={hold.bookingId.slice(0, 8)}><span className="font-semibold tabular-nums">{money(hold.amount)}</span> held</DetailField>)}
            </DetailFieldList>
          </div>
        )}

        {(error || message) && (
          <div className="py-3">
            <InlineError>{error}</InlineError>
            {message && <p role="status" className="text-sm text-status-success">{message}</p>}
          </div>
        )}
      </DetailCard>
    </DetailSection>
  );
};

export default DriverFinancePanel;
