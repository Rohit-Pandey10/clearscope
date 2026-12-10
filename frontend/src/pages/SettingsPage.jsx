import { RotateCcw, Share2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';

export default function SettingsPage() {
  const { activeProject, serverHealth, saveShareableDraft, resetDemoState } = useScope();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">Workspace Settings</h1>
        <p className="mt-1 font-mono text-xs text-[#6B7280]">
          Projects / {activeProject.slug} / Settings
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>01 // PROJECT CONFIGURATION</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="font-mono text-[11px] text-[#6B7280]">PROJECT NAME</div>
              <div className="mt-1 rounded-[4px] border border-[#22262E] bg-[#161A20] px-3 py-2 text-xs text-[#F3F4F6]">
                {activeProject.name}
              </div>
            </div>
            <div>
              <div className="font-mono text-[11px] text-[#6B7280]">DEPLOYMENT HOST</div>
              <div className="mt-1 rounded-[4px] border border-[#22262E] bg-[#161A20] px-3 py-2 font-mono text-xs text-[#F3F4F6]">
                {activeProject.slug}
              </div>
            </div>
          </div>
          <div>
            <div className="font-mono text-[11px] text-[#6B7280]">REPOSITORY</div>
            <div className="mt-1 rounded-[4px] border border-[#22262E] bg-[#161A20] px-3 py-2 font-mono text-xs text-[#F3F4F6]">
              {activeProject.repo}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>02 // EXTRACTION &amp; VERIFICATION POLICY</CardTitle>
        </CardHeader>
        <div className="divide-y divide-[#22262E] font-mono text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="text-[#9CA3AF]">FAILOVER CHAIN</span>
            <span className="text-[#F3F4F6]">Groq -&gt; Gemini -&gt; Deterministic Rules</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="text-[#9CA3AF]">QUOTE VERIFICATION</span>
            <span className="text-[#F3F4F6]">STRICT VERBATIM OFFSETS</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
            <span className="text-[#9CA3AF]">SERVER DRAFTS</span>
            <span className="text-[#F3F4F6]">
              {serverHealth.drafts ? 'ENABLED (30-DAY TTL)' : 'DISABLED (NO MONGODB_URI)'}
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>03 // WORKSPACE ACTIONS</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          {serverHealth.drafts && (
            <Button variant="secondary" size="sm" onClick={saveShareableDraft}>
              <Share2 className="h-3.5 w-3.5" />
              Save Shareable Snapshot
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={resetDemoState}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Workspace Defaults
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
