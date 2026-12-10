import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

export default function IntegrationsPage() {
  const { activeProject, integrations, toggleIntegration, serverHealth } = useScope();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">Connections</h1>
        <p className="mt-1 text-sm text-[#9AA4B2]">
          Choose where your clarified briefs and checklists for <span className="text-[#F2F4F7]">{activeProject.name}</span> can be exported.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Analyzer Service</CardTitle>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
              serverHealth.ok
                ? 'bg-[#34D399]/12 text-[#34D399]'
                : 'bg-[#6EC4B4]/12 text-[#6EC4B4]'
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                serverHealth.ok ? 'bg-[#34D399]' : 'bg-[#6EC4B4]'
              )}
            />
            {serverHealth.ok ? 'Online' : 'Demo mode'}
          </span>
        </CardHeader>
        <CardContent className="text-sm text-[#9AA4B2]">
          {serverHealth.ok
            ? 'Live request analysis and draft sharing are ready.'
            : 'Running in interactive preview mode. Start the backend server anytime for live AI analysis.'}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export Destinations</CardTitle>
        </CardHeader>
        <div className="divide-y divide-[#222831]">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-[#F2F4F7]">{item.name}</span>
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-medium',
                      item.connected
                        ? 'bg-[#34D399]/12 text-[#34D399]'
                        : 'bg-[#181D24] text-[#9AA4B2]'
                    )}
                  >
                    {item.connected ? 'Connected' : 'Not connected'}
                  </span>
                </div>
                <p className="text-xs text-[#9AA4B2]">{item.description}</p>
                <div className="text-[11px] text-[#6B7584]">{item.target}</div>
              </div>

              <Button
                variant={item.connected ? 'outline' : 'secondary'}
                size="sm"
                className="shrink-0 self-start sm:self-center"
                onClick={() => toggleIntegration(item.id)}
              >
                {item.connected ? 'Disconnect' : 'Connect'}
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
