import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { EmptyAnalysisState } from '../components/ui/EmptyAnalysisState.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

function ScopeRadarChart({ metrics }) {
  const { radar } = metrics;
  const axes = [
    { key: 'scope', label: 'Scope', value: radar.scope, angle: -90 },
    { key: 'timeline', label: 'Timeline', value: radar.timeline, angle: -18 },
    { key: 'content', label: 'Content', value: radar.content, angle: 54 },
    { key: 'acceptance', label: 'Done', value: radar.acceptance, angle: 126 },
    { key: 'budget', label: 'Budget', value: radar.budget, angle: 198 },
  ];

  const cx = 210;
  const cy = 132;
  const maxR = 72;

  const toPoint = (angleDeg, pct) => {
    const rad = (angleDeg * Math.PI) / 180;
    const r = (Math.max(4, Math.min(100, pct)) / 100) * maxR;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };

  const rings = [50, 100];
  const dataPoints = axes.map((a) => toPoint(a.angle, a.value));
  const polygonPoints = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 420 264" className="w-full max-w-[420px] h-auto" role="img" aria-label="Scope Completeness Radar">
        {rings.map((ring) => {
          const pts = axes
            .map((a) => toPoint(a.angle, ring).map((n) => n.toFixed(1)).join(','))
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="#2B2B2B"
              strokeWidth="1"
            />
          );
        })}

        {axes.map((a) => {
          const [x, y] = toPoint(a.angle, 100);
          return (
            <line
              key={a.key}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="#2B2B2B"
              strokeWidth="1"
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(255, 106, 26, 0.16)"
          stroke="#FF6A1A"
          strokeWidth="2"
        />

        {dataPoints.map(([x, y], idx) => (
          <circle
            key={axes[idx].key}
            cx={x}
            cy={y}
            r="3.5"
            fill="#FF6A1A"
            stroke="#0A0A0A"
            strokeWidth="1.5"
          />
        ))}

        {axes.map((a) => {
          const [lx, ly] = toPoint(a.angle, 126);
          const anchor =
            Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
          const yOffset = ly < cy - 30 ? -4 : ly > cy + 40 ? 8 : 0;
          return (
            <g key={a.key} transform={`translate(${lx.toFixed(1)}, ${(ly + yOffset).toFixed(1)})`}>
              <text
                textAnchor={anchor}
                className="fill-[#A39E96] text-[11px] font-medium"
              >
                {a.label}
              </text>
              <text
                y="14"
                textAnchor={anchor}
                className="fill-[#F3EFE8] text-[11px] font-semibold"
              >
                {a.value}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-xs text-[#757068]">
        <span>{metrics.coveredCount} covered</span>
        {metrics.partialCount > 0 && (
          <>
            <span>·</span>
            <span>{metrics.partialCount} partial</span>
          </>
        )}
        <span>·</span>
        <span>{metrics.unclearCount} unclear</span>
        <span>·</span>
        <span>{metrics.missingCount} missing</span>
      </div>
    </div>
  );
}

export default function GapRadarPage() {
  const { analysisResult, requestTitle, gaps, recommendations, metrics } = useScope();

  if (!analysisResult) {
    return (
      <EmptyAnalysisState
        title="Baseline Coverage"
        description="Analyse a client request to inspect coverage across the 5 baseline areas."
      />
    );
  }

  const openGaps = gaps.filter((g) => g.status !== 'resolved');
  const resolvedGaps = gaps.filter((g) => g.status === 'resolved');
  const allBaselineCovered = metrics.allBaselineCovered;
  const unclearAndPartialCount = metrics.unclearCount + metrics.partialCount;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3EFE8]">
          Baseline Coverage
        </h1>
        <p className="mt-1 text-sm text-[#A39E96] break-words">
          Baseline area status for <span className="text-[#F3EFE8]">{requestTitle}</span>.
        </p>
      </div>

      {/* Derived Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="space-y-1">
            <div className="text-xs font-medium text-[#A39E96]">Areas covered</div>
            <div className="text-2xl font-semibold text-[#F3EFE8]">
              {metrics.coveredCount} of {metrics.totalBaseline} ({metrics.clarityPct}%)
            </div>
            <p className="text-xs text-[#757068]">
              {metrics.coveredCount} covered
              {metrics.partialCount > 0 ? ` · ${metrics.partialCount} partial` : ''} ·{' '}
              {metrics.unclearCount} unclear · {metrics.missingCount} missing
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1">
            <div className="text-xs font-medium text-[#A39E96]">Unclear or partial</div>
            <div className="text-2xl font-semibold text-[#F3EFE8]">
              {unclearAndPartialCount} {unclearAndPartialCount === 1 ? 'area' : 'areas'}
            </div>
            <p className="text-xs text-[#757068]">Needs concrete confirmation</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1">
            <div className="text-xs font-medium text-[#A39E96]">Not mentioned yet</div>
            <div className="text-2xl font-semibold text-[#F3EFE8]">
              {metrics.missingCount} {metrics.missingCount === 1 ? 'area' : 'areas'}
            </div>
            <p className="text-xs text-[#757068]">No quote found in the message</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Two-Column Grid */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        <section className="w-full xl:flex-[1.3] min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Baseline Areas</CardTitle>
              <span className="text-xs text-[#757068]">
                {openGaps.length} open · {resolvedGaps.length} covered
              </span>
            </CardHeader>

            <div className="divide-y divide-[#2B2B2B]">
              {allBaselineCovered ? (
                <div className="p-8 text-center space-y-1.5">
                  <div className="text-sm font-semibold text-[#F3EFE8]">All baseline areas covered</div>
                  <p className="text-xs text-[#A39E96]">
                    All 5 baseline requirements have been addressed for this request.
                  </p>
                </div>
              ) : (
                openGaps.map((gap) => {
                  const statusLabel =
                    gap.baselineStatus === 'partial'
                      ? 'Partial'
                      : gap.baselineStatus === 'unclear'
                        ? 'Unclear'
                        : 'Missing';
                  return (
                    <div key={gap.id} className="p-5 space-y-3 border-l-2 border-l-[#FF6A1A]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 text-sm font-semibold text-[#F3EFE8] break-words">{gap.title}</div>
                        <span className="text-xs font-medium shrink-0 text-[#FF6A1A]">
                          {statusLabel}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#A39E96] break-words">{gap.description}</p>
                      <div>
                        <Link
                          to="/questions"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF6A1A] hover:underline"
                        >
                          <span>Answer in Questions</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}

              {resolvedGaps.map((gap) => (
                <div
                  key={gap.id}
                  className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 bg-[#131313]"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-[#FF6A1A] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#A39E96] break-words">{gap.title}</div>
                      <div className="mt-0.5 text-xs text-[#757068] break-words">
                        {gap.resolvedText || gap.description}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#F3EFE8] shrink-0">Covered</span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <aside className="w-full xl:flex-1 flex flex-col gap-5 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>Coverage Map</CardTitle>
            </CardHeader>
            <CardContent>
              <ScopeRadarChart metrics={metrics} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Open Baseline Prompts</CardTitle>
            </CardHeader>
            <div className="divide-y divide-[#2B2B2B]">
              {allBaselineCovered ? (
                <div className="p-4 text-xs text-[#A39E96]">All baseline areas covered.</div>
              ) : recommendations.length === 0 ? (
                <div className="p-4 text-xs text-[#A39E96]">No open prompts recorded.</div>
              ) : (
                recommendations.map((rec, idx) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-5 py-3 text-xs"
                  >
                    <span
                      className={cn(
                        'min-w-0 break-words text-[#A39E96]',
                        rec.applied && 'line-through text-[#757068]'
                      )}
                    >
                      {idx + 1}. {rec.text}
                    </span>
                    <span
                      className={cn(
                        'shrink-0 text-[11px] font-medium',
                        rec.applied ? 'text-[#A39E96]' : 'text-[#FF6A1A]'
                      )}
                    >
                      {rec.applied ? 'Covered' : rec.statusLabel}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-[#2B2B2B] px-5 py-3 text-xs text-[#757068]">
              {allBaselineCovered
                ? 'All baseline areas covered from the message and your answers.'
                : 'Coverage updates automatically as you answer the open questions.'}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
