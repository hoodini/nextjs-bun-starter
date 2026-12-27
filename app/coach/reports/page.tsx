'use client';

import { PageHeader, Segmented } from '@/components/coach/ui';
import { Skeleton } from '@/components/ui/skeleton';
import { FileText, Calendar, ArrowLeft, Activity, Brain } from 'lucide-react';
import { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { CoachHealthWidget } from '@/components/coach/coach-health-widget';
import remarkGfm from 'remark-gfm';

interface Report {
  id: string;
  report_type: string;
  title: string;
  content?: string;
  week_start: string;
  week_end: string;
  metadata: {
    runs_count?: number;
    total_km?: number;
    overall_feeling?: number;
    sleep_quality?: number;
    stress_level?: number;
  };
  created_at: string;
}

export default function CoachReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  // Coach = your weekly reviews and analyses. System = how the app itself is
  // running: the 7-day health panel (moved off the dashboard) and the weekly
  // system-health reports, which used to crowd out the coach's reviews here.
  const [tab, setTab] = useState<'coach' | 'system'>('coach');

  useEffect(() => {
    fetchReports();
    if (new URLSearchParams(window.location.search).get('tab') === 'system') setTab('system');
  }, []);

  const isSystem = (r: Report) => r.report_type === 'system_health';
  const shown = reports.filter((r) => (tab === 'system' ? isSystem(r) : !isSystem(r)));

  const fetchReports = async () => {
    try {
      const response = await fetch('/api/coach/reports?limit=50');
      const data = await response.json();
      setReports(data.reports || []);
    } catch (error) {
      console.error('Failed to fetch reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const openReport = async (id: string) => {
    setLoadingReport(true);
    try {
      const response = await fetch(`/api/coach/reports?id=${id}`);
      const data = await response.json();
      if (data.report) {
        setSelectedReport(data.report);
      }
    } catch (error) {
      console.error('Failed to fetch report:', error);
    } finally {
      setLoadingReport(false);
    }
  };

  // Saved titles carry ISO dates ("Week of 2026-12-20").
  const fmtTitle = (t: string) => t.replace(/\d{4}-\d{2}-\d{2}/g, (d) => new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short', day: 'numeric' }));

  const formatDateRange = (start: string, end: string) => {
    const s = new Date(start + 'T00:00:00');
    const e = new Date(end + 'T00:00:00');
    return `${s.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString('en-GB', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  if (selectedReport) {
    return (
      <div className="space-y-6">
        {/* Back button */}
        <button
          onClick={() => setSelectedReport(null)}
          className="flex items-center gap-2 text-sm font-medium transition-opacity hover:opacity-70"
          style={{ color: 'var(--rc-ink-3)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to reports
        </button>

        {/* Report header */}
        <div>
          <div className="rc-kicker flex items-center gap-2.5 mb-2">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--rc-blue)' }} />
            {selectedReport.week_start && selectedReport.week_end
              ? formatDateRange(selectedReport.week_start, selectedReport.week_end)
              : new Date(selectedReport.created_at).toLocaleDateString('en-GB', { month: 'long', day: 'numeric', year: 'numeric' })}
          </div>
          <h1
            className="text-[28px] md:text-[36px] font-bold leading-[1.1]"
            style={{ letterSpacing: '-0.03em', color: 'var(--rc-ink)' }}
          >
            {fmtTitle(selectedReport.title)}
          </h1>
        </div>

        {/* Quick stats */}
        {selectedReport.metadata && (
          <div className="flex flex-wrap gap-3">
            {selectedReport.metadata.runs_count != null && (
              <div className="rc-mono text-[13px] px-3 py-1.5 rounded-full" style={{ background: 'var(--rc-surface-2)', color: 'var(--rc-ink-3)', border: '1px solid var(--rc-line)' }}>
                <Activity className="w-3 h-3 inline mr-1.5" style={{ color: 'var(--rc-blue)' }} />
                {selectedReport.metadata.runs_count} RUNS
              </div>
            )}
            {selectedReport.metadata.total_km != null && (
              <div className="rc-mono text-[13px] px-3 py-1.5 rounded-full" style={{ background: 'var(--rc-surface-2)', color: 'var(--rc-ink-3)', border: '1px solid var(--rc-line)' }}>
                {selectedReport.metadata.total_km.toFixed(1)} km
              </div>
            )}
            {selectedReport.metadata.overall_feeling != null && (
              <div className="rc-mono text-[13px] px-3 py-1.5 rounded-full" style={{ background: 'var(--rc-surface-2)', color: 'var(--rc-ink-3)', border: '1px solid var(--rc-line)' }}>
                FEELING {selectedReport.metadata.overall_feeling}/10
              </div>
            )}
          </div>
        )}

        {/* Report content */}
        <div
          className="relative rounded-[28px] overflow-hidden"
          style={{ background: 'var(--rc-ink)', color: '#fff' }}
        >
          <div className="relative p-8">
            <div className="rc-kicker mb-4" style={{ color: 'rgba(255,255,255,0.5)' }}>
              <Brain className="w-4 h-4 inline mr-2" />
              Coach&apos;s analysis
            </div>
            <div className="prose prose-invert prose-sm max-w-none [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-5 [&_h3]:mb-2 [&_ul]:space-y-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:text-sm [&_p]:text-sm [&_p]:leading-relaxed [&_strong]:text-white [&_table]:my-4 [&_table]:w-full [&_table]:text-sm [&_th]:text-left [&_th]:font-semibold [&_th]:py-2 [&_th]:px-2 [&_th]:border-b [&_th]:border-white/10 [&_td]:py-2 [&_td]:px-2 [&_td]:border-b [&_td]:border-white/5 [&_tr:last-child_td]:border-b-0" style={{ color: 'rgba(255,255,255,0.85)' }}>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{selectedReport.content || ''}</ReactMarkdown>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Coach reports" sub={tab === 'coach' ? 'Every weekly review and analysis, newest first.' : 'How the app itself is running: AI calls, quality checks and weekly system reports.'} />
      <Segmented label="Report kind" value={tab} onChange={setTab} options={[
        { value: 'coach', label: `Reviews (${reports.filter((r) => !isSystem(r)).length})` }, { value: 'system', label: `System (${reports.filter(isSystem).length})` },
      ]} />

      {tab === 'system' && <CoachHealthWidget />}

      {/* Reports list */}
      <div className="rc-card p-0 overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-5 pb-3.5" style={{ borderBottom: '1px solid var(--rc-line)' }}>
          <div>
            <div className="rc-kicker mb-1">History</div>
            <h3 className="text-[18px] font-bold" style={{ letterSpacing: '-0.015em', color: 'var(--rc-ink)' }}>{tab === 'coach' ? 'Weekly reviews' : 'System health reports'}</h3>
          </div>
          <div className="p-2.5 rounded-xl" style={{ background: 'var(--rc-blue-soft)', color: 'var(--rc-blue-deep)' }}>
            <FileText className="w-4 h-4" />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" style={{ background: 'var(--rc-line)' }} />
            ))}
          </div>
        ) : shown.length > 0 ? (
          <div>
            {shown.map((report) => (
              <div
                key={report.id}
                onClick={() => openReport(report.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && openReport(report.id)}
                className="relative grid items-center gap-4 px-6 py-5 transition-colors cursor-pointer hover:bg-black/[0.02]"
                style={{
                  gridTemplateColumns: '40px 1fr auto',
                  borderBottom: '1px solid var(--rc-line)',
                }}
              >
                <div
                  className="w-10 h-10 rounded-[10px] grid place-items-center"
                  style={{ background: 'var(--rc-blue-soft)', color: 'var(--rc-blue-deep)' }}
                >
                  <Brain className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="text-[14.5px] font-semibold" style={{ letterSpacing: '-0.005em', color: 'var(--rc-ink)' }}>
                    {fmtTitle(report.title)}
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <div className="rc-mono text-[13px] " style={{ color: 'var(--rc-ink-3)' }}>
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {report.week_start && report.week_end
                        ? formatDateRange(report.week_start, report.week_end)
                        : new Date(report.created_at).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })}
                    </div>
                    {report.metadata?.runs_count != null && (
                      <div className="rc-mono text-[13px] px-2 py-0.5 rounded-full" style={{ background: 'var(--rc-surface-2)', color: 'var(--rc-ink-4)' }}>
                        {report.metadata.runs_count} runs, {report.metadata.total_km?.toFixed(1)} km
                      </div>
                    )}
                  </div>
                </div>
                <div className="rc-mono text-[13px]" style={{ color: 'var(--rc-ink-4)' }}>
                  {new Date(report.created_at).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-16" style={{ color: 'var(--rc-ink-3)' }}>
            <FileText className="w-10 h-10 mb-3" style={{ color: 'var(--rc-ink-4)' }} />
            <p className="text-sm font-medium">{tab === 'coach' ? 'No coach reports yet' : 'No system reports yet'}</p>
            <p className="text-[13px] mt-1">{tab === 'coach'
              ? 'Run a Weekly Review analysis to generate your first report.'
              : 'A system health report is written every Sunday night.'}</p>
          </div>
        )}
      </div>

      {loadingReport && (
        <div className="fixed inset-0 bg-black/20 grid place-items-center z-50">
          <div className="rc-card p-8 flex items-center gap-3">
            <Brain className="w-5 h-5 animate-pulse" style={{ color: 'var(--rc-blue)' }} />
            <span className="text-sm font-medium" style={{ color: 'var(--rc-ink)' }}>Loading report...</span>
          </div>
        </div>
      )}
    </div>
  );
}
