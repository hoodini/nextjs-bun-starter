'use client';

import { PageHeader } from '@/components/coach/ui';
import { Skeleton } from '@/components/ui/skeleton';
import { Slider } from '@/components/ui/slider';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ClipboardList, CheckCircle, Save, Activity } from 'lucide-react';
import { useState, useEffect } from 'react';
import { RunDataEditor } from '@/components/coach/run-data-editor';
import type { Run } from '@/lib/db/types';
import { VertBadge } from '@/components/coach/vert-badge';

const feelingOptions = ['Great', 'Good', 'Okay', 'Tired', 'Exhausted'];

interface FeedbackFormProps {
  rating: number[];
  setRating: (v: number[]) => void;
  effort: number[];
  setEffort: (v: number[]) => void;
  feeling: string;
  setFeeling: (v: string) => void;
  preRunFeeling: string;
  setPreRunFeeling: (v: string) => void;
  followedPlan: string;
  setFollowedPlan: (v: string) => void;
  comment: string;
  setComment: (v: string) => void;
  selectedRun: string;
  submitting: boolean;
  submitted: boolean;
  submitError: string | null;
  isEditing: boolean;
  onSubmit: () => void;
  /** Treadmill / manual data editor for the selected run, shown above the feedback. */
  dataEditor?: React.ReactNode;
}

function FeedbackFormContent({
  rating, setRating, effort, setEffort, feeling, setFeeling,
  preRunFeeling, setPreRunFeeling, followedPlan, setFollowedPlan,
  comment, setComment, selectedRun, submitting, submitted, submitError,
  isEditing, onSubmit, dataEditor,
}: FeedbackFormProps) {
  return (
    <div className="space-y-6">
      {dataEditor}
      {/* Rating */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <label className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>Overall Rating</label>
          <span
            className="rc-mono text-[14px] font-semibold px-2.5 py-1 rounded-full"
            style={{ background: 'var(--rc-blue-soft)', color: 'var(--rc-blue-deep)' }}
          >
            {rating[0]}/10
          </span>
        </div>
        <Slider value={rating} onValueChange={setRating} max={10} min={1} step={1} />
      </div>

      {/* Effort */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <label className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>Effort Level (RPE)</label>
          <span
            className="rc-mono text-[14px] font-semibold px-2.5 py-1 rounded-full"
            style={{ background: 'var(--rc-blue-soft)', color: 'var(--rc-blue-deep)' }}
          >
            {effort[0]}/10
          </span>
        </div>
        <Slider value={effort} onValueChange={setEffort} max={10} min={1} step={1} />
      </div>

      {/* Feeling — pill buttons */}
      <div className="space-y-3">
        <label className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>How did you feel?</label>
        <div className="flex flex-wrap gap-2">
          {feelingOptions.map((opt) => {
            const isSelected = feeling === opt.toLowerCase();
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setFeeling(opt.toLowerCase())}
                className="rc-mono px-4 py-[7px] rounded-full text-[13px] font-medium transition-colors"
                // Inline hex colors instead of var(--rc-ink) so iOS Safari
                // can't lose the selected pill's contrast through Radix
                // portals. -WebkitTextFillColor forces the white text even
                // if a parent sets a different color-scheme.
                style={{
                  WebkitAppearance: 'none',
                  appearance: 'none',
                  background: isSelected ? 'var(--rc-ink)' : 'var(--rc-surface-2)',
                  color: isSelected ? '#FFFFFF' : 'var(--rc-ink-3)',
                  WebkitTextFillColor: isSelected ? '#FFFFFF' : 'var(--rc-ink-3)',
                  border: `1px solid ${isSelected ? 'var(--rc-ink)' : 'var(--rc-line)'}`,
                  
                }}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pre-run feeling */}
      <div className="space-y-3">
        <label className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>Before the run, you felt…</label>
        <div className="flex flex-wrap gap-2">
          {([
            { value: 'fresh', label: 'Fresh' },
            { value: 'good', label: 'Good' },
            { value: 'tired', label: 'Tired' },
            { value: 'sore_legs', label: 'Sore legs' },
            { value: 'stressed', label: 'Stressed' },
          ] as const).map(({ value, label }) => {
            const isSelected = preRunFeeling === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setPreRunFeeling(preRunFeeling === value ? '' : value)}
                className="rc-mono px-4 py-[7px] rounded-full text-[13px] font-medium transition-colors"
                style={{
                  WebkitAppearance: 'none',
                  appearance: 'none',
                  background: isSelected ? 'var(--rc-ink)' : 'var(--rc-surface-2)',
                  color: isSelected ? '#FFFFFF' : 'var(--rc-ink-3)',
                  WebkitTextFillColor: isSelected ? '#FFFFFF' : 'var(--rc-ink-3)',
                  border: `1px solid ${isSelected ? 'var(--rc-ink)' : 'var(--rc-line)'}`,
                  
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Followed plan */}
      <div className="space-y-3">
        <label className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>Did you follow the plan?</label>
        <div className="flex gap-2">
          {([
            { value: 'yes', label: 'Yes' },
            { value: 'modified', label: 'Modified it' },
            { value: 'no', label: 'No' },
          ] as const).map(({ value, label }) => (
            <button
              key={value}
              type="button"
              onClick={() => setFollowedPlan(followedPlan === value ? '' : value)}
              className="flex-1 rc-mono py-[9px] rounded-xl text-[13px] font-medium transition-colors"
              style={{
                background: followedPlan === value
                  ? value === 'yes' ? 'var(--rc-good-soft)' : value === 'no' ? 'var(--rc-bad-soft)' : 'var(--rc-amber-soft)'
                  : 'var(--rc-surface-2)',
                color: followedPlan === value
                  ? value === 'yes' ? 'var(--rc-good)' : value === 'no' ? 'var(--rc-bad)' : 'var(--rc-amber)'
                  : 'var(--rc-ink-3)',
                border: `1px solid ${followedPlan === value ? 'transparent' : 'var(--rc-line)'}`,
                
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Comment */}
      <div className="space-y-3">
        <label className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>Notes (optional)</label>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Any notes about the run..."
          rows={3}
          className="w-full px-4 py-3 rounded-xl text-sm resize-none focus:outline-none focus:ring-2"
          style={{
            background: 'var(--rc-surface-2)',
            border: '1px solid var(--rc-line)',
            color: 'var(--rc-ink)',
          }}
        />
      </div>

      {/* Submit — sticky at the bottom so it's always reachable on mobile
          (iOS Safari was hiding it under the on-screen keyboard / safe area
          when the Notes textarea was focused). */}
      <div
        className="sticky bottom-0 left-0 right-0 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] -mx-1 px-1"
        style={{
          background: 'var(--rc-surface)',
        }}
      >
        {submitError && (
          <div
            className="mb-2 text-[13px] px-3 py-2 rounded-lg"
            style={{
              background: 'var(--rc-bad-soft)',
              color: 'var(--rc-bad)',
              border: '1px solid var(--rc-bad-soft)',
            }}
          >
            Couldn&apos;t save: {submitError}
          </div>
        )}
        <button
          onClick={onSubmit}
          disabled={!selectedRun || submitting}
          className="w-full flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-semibold transition-all disabled:opacity-50"
          style={{
            WebkitAppearance: 'none',
            appearance: 'none',
            background: 'var(--rc-blue)',
            color: '#FFFFFF',
            WebkitTextFillColor: '#FFFFFF',
          }}
        >
          {submitted ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {submitting ? 'Saving...' : submitted ? 'Saved!' : isEditing ? 'Update feedback' : 'Save Feedback'}
        </button>
      </div>
    </div>
  );
}

interface FeedbackRow {
  run_id: string;
  run_date?: string | null;
  rating?: number | null;
  effort_level?: number | null;
  feeling?: string | null;
  comment?: string | null;
  followed_plan?: string | null;
  pre_run_feeling?: string | null;
  created_at?: string | null;
}

export default function LogRunsPage() {
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState([5]);
  const [effort, setEffort] = useState([5]);
  const [feeling, setFeeling] = useState('');
  const [preRunFeeling, setPreRunFeeling] = useState('');
  const [followedPlan, setFollowedPlan] = useState('');
  const [comment, setComment] = useState('');
  const [selectedRun, setSelectedRun] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  // Map run_id → ISO timestamp of the most recent feedback for that run, so
  // the UI can distinguish "I logged this 2 weeks ago" from "I just saved
  // this one". Replaces an older Set<string> shape.
  const [loggedRunMeta, setLoggedRunMeta] = useState<Map<string, string>>(new Map());
  // Tracks the run_id whose Save was triggered in this session, so we can
  // briefly highlight it as "Just saved".
  const [justSavedRunId, setJustSavedRunId] = useState<string | null>(null);
  // Cache of the latest feedback row per run, so reopening an already-logged
  // run shows what was actually saved instead of leaking the previous run's
  // form state.
  const [feedbackByRunId, setFeedbackByRunId] = useState<Map<string, FeedbackRow>>(new Map());
  // Surface API failures inline rather than silently swallowing them.
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    fetchRuns();
    fetchLoggedRuns();
  }, []);

  const fetchRuns = async () => {
    try {
      const response = await fetch('/api/coach/runs?limit=30');
      const data = await response.json();
      setRuns(data.runs || []);
    } catch (error) {
      console.error('Failed to fetch runs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLoggedRuns = async () => {
    try {
      const response = await fetch('/api/coach/feedback?days=60');
      const data = await response.json();
      // Build run_id → latest created_at so the badge can show when this
      // run was logged, AND cache the latest feedback row so reopening an
      // already-logged run pre-fills the form with what was actually saved.
      const tsMap = new Map<string, string>();
      const rowMap = new Map<string, FeedbackRow>();
      for (const f of (data.feedback || []) as FeedbackRow[]) {
        if (!f.run_id) continue;
        const ts = f.created_at || f.run_date || '';
        const existing = tsMap.get(f.run_id);
        if (!existing || ts > existing) {
          tsMap.set(f.run_id, ts);
          rowMap.set(f.run_id, f);
        }
      }
      setLoggedRunMeta(tsMap);
      setFeedbackByRunId(rowMap);
    } catch (error) {
      console.error('Failed to fetch feedback:', error);
    }
  };

  const resetFormFields = () => {
    setRating([5]);
    setEffort([5]);
    setFeeling('');
    setPreRunFeeling('');
    setFollowedPlan('');
    setComment('');
  };

  const loadFormFromFeedback = (fb: FeedbackRow) => {
    setRating([fb.rating ?? 5]);
    setEffort([fb.effort_level ?? 5]);
    setFeeling(fb.feeling ?? '');
    setPreRunFeeling(fb.pre_run_feeling ?? '');
    setFollowedPlan(fb.followed_plan ?? '');
    setComment(fb.comment ?? '');
  };

  const getSelectedRunData = () => {
    return runs.find(r => r.id === selectedRun);
  };

  const handleSubmit = async () => {
    if (!selectedRun) return;

    const runData = getSelectedRunData();
    if (!runData) return;

    setSubmitting(true);
    setSubmitted(false);
    setSubmitError(null);

    // Normalize the payload. Empty strings were silently failing Zod's
    // enum validation server-side ("" is neither undefined nor one of
    // the listed values), which manifested as Save appearing to succeed
    // while no row actually landed in run_feedback. Send undefined for
    // any empty value so .optional() can accept it.
    const payload = {
      run_id: runData.id,
      run_date: runData.date.split('T')[0],
      rating: rating[0],
      effort_level: effort[0],
      feeling: feeling || undefined,
      comment: comment || undefined,
      followed_plan: followedPlan || undefined,
      pre_run_feeling: preRunFeeling || undefined,
    };

    try {
      const response = await fetch('/api/coach/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        const msg = (result && (result.error || result.message)) || `Save failed (${response.status})`;
        setSubmitError(typeof msg === 'string' ? msg : 'Save failed');
        return;
      }

      // Success — cache the freshly-saved row, mark, close, reset.
      const savedRow: FeedbackRow = {
        run_id: runData.id,
        run_date: payload.run_date,
        rating: payload.rating,
        effort_level: payload.effort_level,
        feeling: payload.feeling ?? null,
        comment: payload.comment ?? null,
        followed_plan: payload.followed_plan ?? null,
        pre_run_feeling: payload.pre_run_feeling ?? null,
        created_at: new Date().toISOString(),
      };

      setSubmitted(true);
      setMobileSheetOpen(false);
      setLoggedRunMeta(prev => {
        const next = new Map(prev);
        next.set(runData.id, savedRow.created_at!);
        return next;
      });
      setFeedbackByRunId(prev => {
        const next = new Map(prev);
        next.set(runData.id, savedRow);
        return next;
      });
      setJustSavedRunId(runData.id);
      setTimeout(() => setJustSavedRunId(prev => (prev === runData.id ? null : prev)), 6000);
      resetFormFields();
      setSelectedRun('');
      setTimeout(() => setSubmitted(false), 3000);
    } catch (error) {
      console.error('Failed to submit feedback:', error);
      setSubmitError(error instanceof Error ? error.message : 'Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const isLogged = (run: Run) => loggedRunMeta.has(run.id);
  const loggedDateLabel = (run: Run): string | null => {
    const ts = loggedRunMeta.get(run.id);
    if (!ts) return null;
    const d = new Date(ts);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
  };

  const handleRunSelect = (runId: string) => {
    setSelectedRun(runId);
    setSubmitError(null);
    // Pre-fill the form: if this run already has feedback, show what was
    // actually saved; otherwise reset to defaults so we never leak the
    // previous run's form state into a new one.
    const existing = feedbackByRunId.get(runId);
    if (existing) {
      loadFormFromFeedback(existing);
    } else {
      resetFormFields();
    }
    if (window.innerWidth < 1024) {
      setMobileSheetOpen(true);
    }
  };

  const selectedRunRow = runs.find((r) => r.id === selectedRun) ?? null;
  const formProps: FeedbackFormProps = {
    rating, setRating, effort, setEffort, feeling, setFeeling,
    preRunFeeling, setPreRunFeeling, followedPlan, setFollowedPlan,
    comment, setComment, selectedRun, submitting, submitted,
    submitError,
    isEditing: !!selectedRun && feedbackByRunId.has(selectedRun),
    onSubmit: handleSubmit,
    dataEditor: selectedRunRow ? (
      <RunDataEditor
        run={selectedRunRow}
        onSaved={(updated) => setRuns((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)))}
      />
    ) : null,
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" style={{ background: 'var(--rc-line)' }} />
        <Skeleton className="h-10 w-full" style={{ background: 'var(--rc-line)' }} />
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" style={{ background: 'var(--rc-line)' }} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <PageHeader title="Log" sub="Say how each run felt. The coach reads it." />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Run Selector */}
        <div className="rc-card p-0 overflow-hidden lg:row-span-2">
          <div className="flex items-center justify-between px-6 pt-5 pb-3.5" style={{ borderBottom: '1px solid var(--rc-line)' }}>
            <div>
              <div className="rc-kicker mb-1">Select a run</div>
              <h3 className="text-[18px] font-bold" style={{ letterSpacing: '-0.015em', color: 'var(--rc-ink)' }}>Recent runs</h3>
            </div>
            <div className="p-2.5 rounded-xl" style={{ background: 'var(--rc-blue-soft)', color: 'var(--rc-blue-deep)' }}>
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          {runs.length > 0 ? (
            <div className="overflow-y-auto" style={{ maxHeight: '500px' }}>
              {runs.map((run) => {
                const logged = isLogged(run);
                const isSelected = selectedRun === run.id;
                const justSaved = justSavedRunId === run.id;
                const loggedOn = loggedDateLabel(run);
                return (
                  <div
                    key={run.id}
                    onClick={() => handleRunSelect(run.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && handleRunSelect(run.id)}
                    className="relative grid items-center gap-4 px-6 py-4 transition-colors cursor-pointer overflow-hidden"
                    style={{
                      gridTemplateColumns: '36px 1fr auto',
                      borderBottom: '1px solid var(--rc-line)',
                      background: justSaved
                        ? 'var(--rc-good-soft)'
                        : isSelected
                          ? 'var(--rc-blue-soft)'
                          : 'transparent',
                    }}
                  >
                    {/* Logged ribbon */}
                    {logged && (
                      <span
                        className="absolute left-0 top-0 bottom-0 w-[3px]"
                        style={{ background: 'var(--rc-good)' }}
                      />
                    )}
                    <div
                      className="w-9 h-9 rounded-[10px] grid place-items-center"
                      style={{
                        background: isSelected ? 'var(--rc-blue)' : logged ? 'var(--rc-good-soft)' : 'var(--rc-blue-soft)',
                        color: isSelected ? '#fff' : logged ? 'var(--rc-good)' : 'var(--rc-blue-deep)',
                      }}
                    >
                      {logged ? <CheckCircle className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14.5px] font-semibold" style={{ letterSpacing: '-0.005em', color: 'var(--rc-ink)' }}>
                          {run.workout_name || 'Run'}
                        </span>
                        {justSaved && (
                          // Strong pill only on the row we *just* saved this
                          // session, so the user can tell new from old.
                          <span
                            className="rc-mono text-[13px] px-2 py-0.5 rounded-full font-semibold"
                            style={{ background: 'var(--rc-good)', color: '#FFFFFF', WebkitTextFillColor: '#FFFFFF' }}
                          >
                            Just saved
                          </span>
                        )}
                        {logged && !justSaved && (
                          <span
                            className="rc-mono text-[13px] px-1.5 py-0.5 rounded-full font-semibold"
                            style={{ background: 'var(--rc-good-soft)', color: 'var(--rc-good)' }}
                            title={loggedOn ? `Feedback saved on ${loggedOn}` : undefined}
                          >
                            Logged{loggedOn ? ` · ${loggedOn}` : ''}
                          </span>
                        )}
                      </div>
                      <div className="rc-mono text-[13px] mt-0.5" style={{ color: 'var(--rc-ink-3)' }}>
                        {new Date(run.date).toLocaleDateString('en-GB', { weekday: 'short' })} · {new Date(run.date).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="rc-mono font-semibold text-[16px]" style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--rc-ink)' }}>
                        {run.distance_km.toFixed(1)}<span className="text-[13px] font-medium ml-0.5" style={{ color: 'var(--rc-ink-3)' }}>km</span>
                      </div>
                      <div className="rc-mono text-[14px]" style={{ color: 'var(--rc-ink-3)' }}>{run.avg_pace_str || '-'}</div>
                      <VertBadge gainM={run.elevation_gain_m} distanceKm={run.distance_km} showAbsent className="mt-0.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16" style={{ color: 'var(--rc-ink-3)' }}>
              <ClipboardList className="w-10 h-10 mb-3" style={{ color: 'var(--rc-ink-4)' }} />
              <p className="text-sm font-medium">No runs available to log</p>
              <p className="text-[13px] mt-1">Sync from Strava to see your recent runs.</p>
            </div>
          )}
        </div>

        {/* Feedback Form — Desktop */}
        <div className="rc-card p-0 overflow-hidden hidden lg:block">
          <div className="flex items-center justify-between px-6 pt-5 pb-3.5" style={{ borderBottom: '1px solid var(--rc-line)' }}>
            <div>
              <div className="rc-kicker mb-1">Feedback</div>
              <h3 className="text-[18px] font-bold" style={{ letterSpacing: '-0.015em', color: 'var(--rc-ink)' }}>How did it feel?</h3>
            </div>
            <div className="p-2.5 rounded-xl" style={{ background: 'var(--rc-good-soft)', color: 'var(--rc-good)' }}>
              <Save className="w-4 h-4" />
            </div>
          </div>
          <div className="p-6">
            <FeedbackFormContent {...formProps} />
          </div>
        </div>
      </div>

      {/* Mobile Feedback Sheet */}
      <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
        <SheetContent side="bottom" className="h-[88dvh] rounded-t-[24px] overflow-y-auto gap-0" style={{ background: 'var(--rc-surface)' }}>
          <SheetHeader className="pb-4">
            <div className="flex items-center justify-between">
              <SheetTitle className="flex items-center gap-2">
                <div className="p-2 rounded-xl" style={{ background: 'var(--rc-good-soft)', color: 'var(--rc-good)' }}>
                  <Save className="w-4 h-4" />
                </div>
                <span style={{ color: 'var(--rc-ink)' }}>How did it feel?</span>
              </SheetTitle>
            </div>
            {selectedRun && (
              <p className="text-sm" style={{ color: 'var(--rc-ink-3)' }}>
                {runs.find(r => r.id === selectedRun)?.workout_name || 'Run'},{' '}
                {runs.find(r => r.id === selectedRun)?.distance_km?.toFixed(1)} km
              </p>
            )}
          </SheetHeader>
          <div className="px-4 pb-8">
            <FeedbackFormContent {...formProps} />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
