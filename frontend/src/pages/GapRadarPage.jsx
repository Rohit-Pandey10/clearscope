import { CheckCircle2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

function ScopeRadarChart({ radar }) {
  // Exact 5 baseline areas from backend/src/lib/baseline.js
  // 100% = covered, 50% = unclear, 0% = missing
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
              stroke="#222831"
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
              stroke="#222831"
              strokeWidth="1"
            />
          );
        })}

        <polygon
          points={polygonPoints}
          fill="rgba(110, 196, 180, 0.16)"
          stroke="#6EC4B4"
          strokeWidth="2"
        />

        {dataPoints.map(([x, y], idx) => (
          <circle
            key={axes[idx].key}
            cx={x}
            cy={y}
            r="3.5"
            fill="#6EC4B4"
            stroke="#0B0E11"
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
                className="fill-[#9AA4B2] text-[11px] font-medium"
              >
                {a.label}
              </text>
              <text
                y="14"
                textAnchor={anchor}
                className="fill-[#F2F4F7] text-[11px] font-semibold"
              >
                {a.value}%
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-xs text-[#6B7584]">
        <span>100% covered</span>
        <span>·</span>
        <span>50% unclear</span>
        <span>·</span>
        <span>0% missing</span>
      </div>
    </div>
  );
}

export default function GapRadarPage() {
  const { requestTitle, gaps, recommendations, metrics, resolveGap, applyRecommendations } = useScope();

  const openGaps = gaps.filter((g) => g.status !== 'resolved');
  const resolvedGaps = gaps.filter((g) => g.status === 'resolved');
  const pendingRecsCount = recommendations.filter((r) => !r.applied).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">
          Baseline Coverage
        </h1>
        <p className="mt-1 text-sm text-[#9AA4B2] break-words">
          Every request is checked against the same 5 baseline areas for <span className="text-[#F2F4F7]">{requestTitle}</span>.
        </p>
      </div>

      {/* Derived Summary Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="space-y-1">
            <div className="text-xs font-medium text-[#9AA4B2]">Areas covered</div>
            <div className="text-2xl font-semibold text-[#F2F4F7]">
              {metrics.coveredCount} of {metrics.totalBaseline} ({metrics.clarityPct}%)
            </div>
            <p className="text-xs text-[#6B7584]">
              {metrics.coveredCount} covered · {metrics.unclearCount} unclear · {metrics.missingCount} missing
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1">
            <div className="text-xs font-medium text-[#9AA4B2]">Unclear wording</div>
            <div className="text-2xl font-semibold text-[#F2F4F7]">
              {metrics.unclearCount} {metrics.unclearCount === 1 ? 'area' : 'areas'}
            </div>
            <p className="text-xs text-[#6B7584]">Mentioned vaguely in the message</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1">
            <div className="text-xs font-medium text-[#9AA4B2]">Not mentioned yet</div>
            <div className="text-2xl font-semibold text-[#F2F4F7]">
              {metrics.missingCount} {metrics.missingCount === 1 ? 'area' : 'areas'}
            </div>
            <p className="text-xs text-[#6B7584]">No quote found in the message</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Two-Column Grid */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        <section className="w-full xl:flex-[1.3] min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>5 Baseline Areas</CardTitle>
              <span className="text-xs text-[#6B7584]">
                {openGaps.length} open · {resolvedGaps.length} covered
              </span>
            </CardHeader>

            <div className="divide-y divide-[#222831]">
              {openGaps.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <div className="text-sm font-semibold text-[#F2F4F7]">All 5 baseline areas covered</div>
                  <p className="text-xs text-[#9AA4B2]">
                    Every baseline requirement has been addressed for this request.
                  </p>
                </div>
              ) : (
                openGaps.map((gap) => {
                  const isUnclear = gap.baselineStatus === 'unclear';
                  return (
                    <div key={gap.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 text-sm font-semibold text-[#F2F4F7] break-words">{gap.title}</div>
                        <span
                          className={cn(
                            'text-xs font-medium shrink-0',
                            isUnclear ? 'text-[#F59E0B]' : 'text-[#F87171]'
                          )}
                        >
                          {isUnclear ? 'Unclear' : 'Missing'}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-[#9AA4B2] break-words">{gap.description}</p>
                      <div>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-auto whitespace-normal break-words text-left"
                          onClick={() => resolveGap(gap.id)}
                        >
                          {gap.actionLabel || 'Mark as covered'}
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}

              {resolvedGaps.map((gap) => (
                <div
                  key={gap.id}
                  className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3 bg-[#12161B]"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#9AA4B2] break-words">{gap.title}</div>
                      <div className="mt-0.5 text-xs text-[#6B7584] break-words">
                        {gap.resolvedText || gap.description}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[#34D399] shrink-0">Covered</span>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <aside className="w-full xl:flex-1 flex flex-col gap-5 min-w-0">
          <Card>
            <CardHeader>
              <CardTitle>5-Area Coverage Map</CardTitle>
            </CardHeader>
            <CardContent>
              <ScopeRadarChart radar={metrics.radar} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Open Baseline Prompts</CardTitle>
            </CardHeader>
            <div className="divide-y divide-[#222831]">
              {recommendations.length === 0 ? (
                <div className="p-4 text-xs text-[#9AA4B2]">All 5 baseline areas are already covered.</div>
              ) : (
                recommendations.map((rec, idx) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-5 py-3 text-xs"
                  >
                    <span
                      className={cn(
                        'min-w-0 break-words text-[#9AA4B2]',
                        rec.applied && 'line-through text-[#6B7584]'
                      )}
                    >
                      {idx + 1}. {rec.text}
                    </span>
                    <span
                      className={cn(
                        'shrink-0 text-[11px] font-medium',
                        rec.applied ? 'text-[#34D399]' : 'text-[#F2F4F7]'
                      )}
                    >
                      {rec.applied ? 'Covered' : rec.statusLabel}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="border-t border-[#222831] p-4">
              <Button
                variant="primary"
                className="w-full"
                disabled={pendingRecsCount === 0}
                onClick={applyRecommendations}
              >
                {pendingRecsCount === 0
                  ? 'All Baseline Items Covered'
                  : `Mark all ${pendingRecsCount} open items covered`}
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
