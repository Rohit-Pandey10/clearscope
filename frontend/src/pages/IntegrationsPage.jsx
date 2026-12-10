import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';

export default function IntegrationsPage() {
  const { activeProject, integrations, toggleIntegration, serverHealth } = useScope();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">Integrations</h1>
        <p className="mt-1 font-mono text-xs text-[#6B7280]">
          Projects / {activeProject.slug} / Export Targets
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>01 // EXTRACTION BACKEND</CardTitle>
          <span className="font-mono text-xs text-[#9CA3AF]">
            {serverHealth.ok ? 'STATUS: ONLINE (:8080)' : 'STATUS: FALLBACK READY'}
          </span>
        </CardHeader>
        <CardContent className="text-xs text-[#9CA3AF]">
          Endpoints: <code className="font-mono text-[#F3F4F6]">/api/analyze</code>,{' '}
          <code className="font-mono text-[#F3F4F6]">/api/drafts</code>,{' '}
          <code className="font-mono text-[#F3F4F6]">/api/health</code>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>02 // CONNECTED DESTINATIONS</CardTitle>
        </CardHeader>
        <div className="divide-y divide-[#22262E]">
          {integrations.map((item) => (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-[#F3F4F6]">{item.name}</span>
                  <span className="font-mono text-[11px] text-[#6B7280]">
                    {item.connected ? 'CONNECTED' : 'DISCONNECTED'}
                  </span>
                </div>
                <p className="text-xs text-[#9CA3AF]">{item.description}</p>
                <div className="font-mono text-[11px] text-[#6B7280]">TARGET: {item.target}</div>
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
