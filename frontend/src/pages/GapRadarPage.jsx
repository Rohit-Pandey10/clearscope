import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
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
        {rings.map((ring) => {
          const pts = axes
            .map((a) => toPoint(a.angle, ring).map((n) => n.toFixed(1)).join(','))
            .join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke="#22262E"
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
              stroke="#22262E"
              strokeWidth="1"
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(249, 115, 22, 0.16)"
          stroke="#F97316"
          strokeWidth="1.75"
        />

        {dataPoints.map(([x, y], idx) => (
          <rect
            key={axes[idx].key}
            x={x - 2.5}
            y={y - 2.5}
            width="5"
            height="5"
            fill="#F97316"
            stroke="#0B0D10"
            strokeWidth="1"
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
                className="fill-[#9CA3AF] text-[11px] font-medium"
              >
                {a.label}
              </text>
              <text
                y="14"
                textAnchor={anchor}
                className="fill-[#F3F4F6] font-mono text-[11px] font-medium"
              >
                {a.value}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 font-mono text-[11px] text-[#6B7280]">
        <span>ACTIVE COVERAGE (#F97316)</span>
        <span>·</span>
        <span>100% BASELINE TARGET</span>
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
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">
          Scope Gap Radar &amp; Risk Matrix
        </h1>
        <p className="mt-1 font-mono text-xs text-[#6B7280]">
          Projects / {activeProject.slug} / Gap Radar
        </p>
      </div>

      {/* Unified Divided Metrics Strip */}
      <div className="rounded-[4px] border border-[#22262E] bg-[#111418] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#22262E]">
        <div className="p-5">
          <div className="section-header">01 // TOTAL GAPS</div>
          <div className="mt-2 text-2xl font-semibold text-[#F3F4F6] tabular-nums">
            {metrics.openGapsCount} {metrics.openGapsCount === 1 ? 'Gap' : 'Gaps'}
          </div>
          <div className="mt-1.5 font-mono text-xs text-[#9CA3AF]">
            {metrics.highCount} HIGH · {metrics.medCount} MED · {metrics.lowCount} LOW
          </div>
        </div>

        <div className="p-5">
          <div className="section-header">02 // RISK SCORE</div>
          <div className="mt-2 text-2xl font-semibold text-[#F3F4F6] tabular-nums">
            {metrics.riskLabel} ({metrics.riskScore}/100)
          </div>
          <div className="mt-1.5 font-mono text-xs text-[#6B7280]">
            IMPROVED FROM 32/100 AFTER CLARIFICATION
          </div>
        </div>

        <div className="p-5">
          <div className="section-header">03 // AUDIT STATUS</div>
          <div className="mt-2 text-2xl font-semibold text-[#F3F4F6]">Completed</div>
          <div className="mt-1.5 font-mono text-xs text-[#6B7280]">
            5 CORE AREAS EVALUATED
          </div>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        <section className="w-full xl:flex-[1.2] min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>01 // RISK MATRIX &amp; GAP INVENTORY</CardTitle>
              <span className="font-mono text-[11px] text-[#6B7280]">
                {openGaps.length} OPEN · {resolvedGaps.length} RESOLVED
              </span>
            </CardHeader>

            <div className="divide-y divide-[#22262E]">
              {openGaps.length === 0 ? (
                <div className="p-6 text-center space-y-1">
                  <div className="text-sm font-semibold text-[#F3F4F6]">All Scope Gaps Resolved</div>
                  <p className="text-xs text-[#9CA3AF]">
                    Every identified security, export, and architecture risk is added to your PRD.
                  </p>
                </div>
              ) : (
                openGaps.map((gap) => {
                  const riskLabel =
                    gap.risk === 'high' ? 'HIGH RISK' : gap.risk === 'medium' ? 'MED RISK' : 'LOW RISK';
                  return (
                    <div key={gap.id} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="text-sm font-semibold text-[#F3F4F6]">{gap.title}</div>
                        <span className="font-mono text-[11px] font-medium text-[#F3F4F6] shrink-0">
                          {riskLabel}
                        </span>
                      </div>
                      <p className="text-[15px] leading-[1.6] text-[#9CA3AF]">{gap.description}</p>
                      <div className="pt-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="whitespace-normal text-left"
                          onClick={() => resolveGap(gap.id)}
                        >
                          {gap.actionLabel || 'Add to Scope'}
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}

              {resolvedGaps.map((gap) => (
                <div
                  key={gap.id}
                  className="p-4 flex flex-wrap items-baseline justify-between gap-2 bg-[#111418]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#9CA3AF]">{gap.title}</div>
                    <div className="mt-0.5 text-xs text-[#6B7280]">
                      {gap.resolvedText || gap.description}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#6B7280] shrink-0">RESOLVED</span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <aside className="w-full xl:flex-1 flex flex-col gap-5 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>02 // SCOPE COMPLETENESS RADAR</CardTitle>
            </CardHeader>
            <CardContent>
              <ScopeRadarChart radar={metrics.radar} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>03 // ACTIONABLE RECOMMENDATIONS</CardTitle>
            </CardHeader>
            <div className="divide-y divide-[#22262E]">
              {recommendations.length === 0 ? (
                <div className="p-4 text-xs text-[#9CA3AF]">No pending recommendations.</div>
              ) : (
                recommendations.map((rec, idx) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap sm:flex-nowrap items-baseline justify-between gap-2 px-4 py-3 text-xs"
                  >
                    <span
                      className={cn(
                        'text-[#9CA3AF]',
                        rec.applied && 'line-through text-[#6B7280]'
                      )}
                    >
                      {idx + 1}. {rec.text}
                    </span>
                    <span
                      className={cn(
                        'shrink-0 font-mono text-[11px]',
                        rec.applied ? 'text-[#6B7280]' : 'text-[#F3F4F6]'
                      )}
                    >
                      {rec.applied ? 'APPLIED' : `PRIORITY: ${rec.priority.toUpperCase()}`}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-[#22262E] p-4">
              <Button
                variant="primary"
                className="w-full"
                disabled={pendingRecsCount === 0}
                onClick={applyRecommendations}
              >
                {pendingRecsCount === 0
                  ? 'All Recommendations Applied'
                  : `Apply ${Math.min(2, pendingRecsCount)} Recommendations to Scope`}
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
