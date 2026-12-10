import { Plug, Server } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';

export default function IntegrationsPage() {
  const { activeProject, integrations, toggleIntegration, serverHealth } = useScope();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">Integrations</h1>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Projects / {activeProject.slug} / Integrations &amp; Export Targets
        </p>
      </div>

      {/* Live API Connection Banner */}
      <Card>
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#242A35] bg-[#0A0C10]">
              <Server className="h-4 w-4 text-[#FF5500]" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F8FAFC]">ClearScope Express Extraction API</div>
              <div className="text-xs text-[#94A3B8]">
                Endpoints: <code className="font-mono text-[#F8FAFC]">/api/analyze</code>,{' '}
                <code className="font-mono text-[#F8FAFC]">/api/drafts</code>,{' '}
                <code className="font-mono text-[#F8FAFC]">/api/health</code>
              </div>
            </div>
          </div>
          <span className={`text-xs font-medium ${serverHealth.ok ? 'text-[#10B981]' : 'text-[#D97706]'}`}>
            {serverHealth.ok ? '● Connected (:8080)' : '● Offline (Fallback Ready)'}
          </span>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {integrations.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
                    <Plug className="h-4 w-4 text-[#FF5500] shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      item.connected ? 'text-[#10B981]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {item.badge}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#94A3B8]">{item.description}</p>
                <div className="text-xs text-[#94A3B8]">Target: {item.target}</div>
              </div>

              <div className="pt-2 border-t border-[#242A35] flex justify-end">
                <Button
                  variant={item.connected ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() => toggleIntegration(item.id)}
                >
                  {item.connected ? 'Disconnect' : 'Connect'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
