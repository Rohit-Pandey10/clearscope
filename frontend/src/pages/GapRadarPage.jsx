import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

function ScopeRadarChart({ radar }) {
  const axes = [
    { key: 'functional', label: 'Functional Scope', value: radar.functional, angle: -90 },
    { key: 'security', label: 'Security & Auth', value: radar.security, angle: -18 },
    { key: 'architecture', label: 'Architecture & Data', value: radar.architecture, angle: 54 },
    { key: 'deliverables', label: 'Deliverables', value: radar.deliverables, angle: 126 },
    { key: 'performance', label: 'Performance & Cache', value: radar.performance, angle: 198 },
  ];

  const cx = 210;
  const cy = 132;
  const maxR = 72;

  const toPoint = (angleDeg, pct) => {
    const rad = (angleDeg * Math.PI) / 180;
    const r = (Math.max(10, Math.min(100, pct)) / 100) * maxR;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };

  const rings = [25, 50, 75, 100];
  const dataPoints = axes.map((a) => toPoint(a.angle, a.value));
  const polygonPoints = dataPoints.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 420 264" className="w-full max-w-[420px] h-auto" role="img" aria-label="Scope Completeness Radar">
        {/* Concentric grid pentagons */}
        {rings.map((ring) => {
          const pts = axes
            .map((a) => toPoint(a.angle, ring).map((n) => n.toFixed(1)).join(','))
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="#242A35"
              strokeWidth="1"
            />
          );
        })}

        {/* Axis spokes */}
        {axes.map((a) => {
          const [x, y] = toPoint(a.angle, 100);
          return (
            <line
              key={a.key}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="#242A35"
              strokeWidth="1"
            />
          );
        })}

        {/* Data polygon */}
        <polygon
          points={polygonPoints}
          fill="rgba(255, 85, 0, 0.20)"
          stroke="#FF5500"
          strokeWidth="2"
          className="transition-all duration-300 ease-out"
        />

        {/* Vertex dots */}
        {dataPoints.map(([x, y], idx) => (
          <circle
            key={axes[idx].key}
            cx={x}
            cy={y}
            r="3.5"
            fill="#FF5500"
            stroke="#0A0C10"
            strokeWidth="1.5"
          />
        ))}

        {/* Axis labels */}
        {axes.map((a) => {
          const [lx, ly] = toPoint(a.angle, 126);
          const anchor =
            Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end';
          const yOffset = ly < cy - 30 ? -4 : ly > cy + 40 ? 8 : 0;
          return (
            <g key={a.key} transform={`translate(${lx.toFixed(1)}, ${(ly + yOffset).toFixed(1)})`}>
              <text
                textAnchor={anchor}
                className="fill-[#94A3B8] text-[11px] font-medium"
              >
                {a.label}
              </text>
              <text
                y="14"
                textAnchor={anchor}
                className="fill-[#F8FAFC] text-[11px] font-semibold"
              >
                {a.value}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-[#94A3B8]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-[#FF5500]" />
          Active Scope Coverage
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-[#242A35]" />
          100% Baseline Target
        </span>
      </div>
    </div>
  );
}

export default function GapRadarPage() {
  const { activeProject, gaps, recommendations, metrics, resolveGap, applyRecommendations } = useScope();

  const openGaps = gaps.filter((g) => g.status !== 'resolved');
  const resolvedGaps = gaps.filter((g) => g.status === 'resolved');
  const pendingRecsCount = recommendations.filter((r) => !r.applied).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
          Scope Gap Radar &amp; Risk Matrix
        </h1>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Projects / {activeProject.slug} / Gap Radar
        </p>
      </div>

      {/* Top Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-[#94A3B8]">Total Gaps Identified</div>
            <div className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {metrics.openGapsCount} {metrics.openGapsCount === 1 ? 'Gap' : 'Gaps'}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="text-[#FF5500]">{metrics.highCount} High Risk</span>
              <span className="text-[#475569]">•</span>
              <span className="text-[#D97706]">{metrics.medCount} Medium Risk</span>
              <span className="text-[#475569]">•</span>
              <span className="text-[#10B981]">{metrics.lowCount} Low Risk</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-[#94A3B8]">Risk Score</div>
            <div className="mt-2 text-2xl font-bold text-[#F8FAFC] tabular-nums">
              {metrics.riskLabel} ({metrics.riskScore}/100)
            </div>
            <div className="mt-1.5 text-xs text-[#94A3B8] tabular-nums">
              → Improved from <span className="text-[#F8FAFC] font-medium">32/100</span> after clarification
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="text-xs font-medium text-[#94A3B8]">Audit Status</div>
            <div className="mt-2 text-2xl font-bold text-[#F8FAFC]">Completed</div>
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#10B981]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>5 Core Areas Evaluated</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Two-Column Grid */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Left Column: Gap Inventory */}
        <section className="w-full xl:flex-[1.2] flex flex-col gap-4 min-w-0">
          <h2 className="text-base font-semibold text-[#F8FAFC]">Risk Matrix &amp; Gap Inventory</h2>

          <Card>
            <CardContent className="p-4 space-y-3.5">
              {openGaps.length === 0 ? (
                <div className="rounded-lg border border-[#10B981]/20 bg-[#10B981]/5 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-[#10B981]" />
                  <div className="mt-2 text-sm font-semibold text-[#F8FAFC]">All Scope Gaps Resolved</div>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Every identified security, export, and architecture risk has been added to your PRD.
                  </p>
                </div>
              ) : (
                openGaps.map((gap) => {
                  const isHigh = gap.risk === 'high';
                  const isMed = gap.risk === 'medium';

                  return (
                    <div
                      key={gap.id}
                      className={cn(
                        'p-4 rounded-lg border space-y-2.5',
                        isHigh
                          ? 'border-[#FF5500]/30 bg-[#FF5500]/5'
                          : isMed
                            ? 'border-[#D97706]/30 bg-[#D97706]/5'
                            : 'border-[#242A35] bg-[#0A0C10]'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold text-sm text-[#F8FAFC]">
                          {isHigh ? (
                            <ShieldAlert className="h-4 w-4 text-[#FF5500] shrink-0" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0" />
                          )}
                          <span>{gap.title}</span>
                        </div>
                        <StatusBadge tone={isHigh ? 'orange' : isMed ? 'amber' : 'neutral'}>
                          {isHigh ? 'High Risk' : isMed ? 'Medium Risk' : 'Low Risk'}
                        </StatusBadge>
                      </div>

                      <p className="text-xs leading-relaxed text-[#94A3B8]">{gap.description}</p>

                      <button
                        type="button"
                        onClick={() => resolveGap(gap.id)}
                        className={cn(
                          'mt-1 text-xs font-semibold bg-[#14171E] text-[#F8FAFC] px-3 py-1.5 rounded border text-left whitespace-normal transition-colors hover:bg-[#242A35]',
                          isHigh ? 'border-[#FF5500]/30' : 'border-[#242A35]'
                        )}
                      >
                        {gap.actionLabel || 'Add to Scope'}
                      </button>
                    </div>
                  );
                })
              )}

              {/* Resolved Items */}
              <div className="pt-1 space-y-2.5">
                {resolvedGaps.map((gap) => (
                  <div
                    key={gap.id}
                    className="border border-[#10B981]/20 bg-[#10B981]/5 p-3.5 rounded-lg flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-medium text-[#F8FAFC]">
                        <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>{gap.title}</span>
                      </div>
                      <div className="mt-0.5 pl-6 text-xs text-[#94A3B8]">
                        {gap.resolvedText || gap.description}
                      </div>
                    </div>
                    <StatusBadge tone="green">Resolved</StatusBadge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Right Column: Radar Chart & Actionable Recommendations */}
        <aside className="w-full xl:flex-1 flex flex-col gap-4 min-w-0">
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Scope Completeness Radar &amp; Recommendations
          </h2>

          <Card>
            <CardHeader className="pb-1">
              <CardTitle>Scope Completeness Radar</CardTitle>
            </CardHeader>
            <CardContent>
              <ScopeRadarChart radar={metrics.radar} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle>Actionable Scope Recommendations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {recommendations.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No pending recommendations.</p>
              ) : (
                <ol className="space-y-2.5 text-xs">
                  {recommendations.map((rec, idx) => (
                    <li
                      key={rec.id}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-md border border-[#242A35] bg-[#0A0C10] px-3 py-2.5"
                    >
                      <span
                        className={cn(
                          'text-[#F8FAFC]',
                          rec.applied && 'line-through text-[#475569]'
                        )}
                      >
                        {idx + 1}. {rec.text}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 text-xs font-medium',
                          rec.applied
                            ? 'text-[#10B981]'
                            : rec.priority === 'High'
                              ? 'text-[#FF5500]'
                              : rec.priority === 'Medium'
                                ? 'text-[#D97706]'
                                : 'text-[#10B981]'
                        )}
                      >
                        {rec.applied ? 'Applied' : `Priority: ${rec.priority}`}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              <Button
                variant="primary"
                className="w-full text-sm font-semibold py-2"
                disabled={pendingRecsCount === 0}
                onClick={applyRecommendations}
              >
                {pendingRecsCount === 0
                  ? 'All Recommendations Applied'
                  : `Apply ${Math.min(2, pendingRecsCount)} Recommendations to Scope`}
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
