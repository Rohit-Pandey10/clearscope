import { RotateCcw, Share2, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';

export default function SettingsPage() {
  const { activeProject, serverHealth, saveShareableDraft, resetDemoState } = useScope();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">Workspace Settings</h1>
        <p className="mt-1 text-xs text-[#94A3B8]">
          Projects / {activeProject.slug} / Settings
        </p>
      </div>

      <Card>
        <CardHeader className="border-b border-[#242A35] pb-3">
          <CardTitle>Project Configuration</CardTitle>
          <span className="text-xs text-[#94A3B8]">v1.0.4</span>
        </CardHeader>
        <CardContent className="pt-4 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-[#94A3B8]">Project Name</div>
              <div className="mt-1 rounded-md border border-[#242A35] bg-[#0A0C10] px-3 py-2 text-xs text-[#F8FAFC]">
                {activeProject.name}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#94A3B8]">Deployment Host</div>
              <div className="mt-1 rounded-md border border-[#242A35] bg-[#0A0C10] px-3 py-2 text-xs text-[#F8FAFC]">
                {activeProject.slug}
              </div>
            </div>
          </div>
          <div>
            <div className="text-xs text-[#94A3B8]">Linked GitHub Repository</div>
            <div className="mt-1 rounded-md border border-[#242A35] bg-[#0A0C10] px-3 py-2 text-xs text-[#F8FAFC]">
              {activeProject.repo}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[#242A35] pb-3">
          <CardTitle>Extractor Failover &amp; Verification Policy</CardTitle>
          <ShieldCheck className="h-4 w-4 text-[#10B981]" />
        </CardHeader>
        <CardContent className="pt-4 space-y-3 text-xs text-[#94A3B8]">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#242A35] bg-[#0A0C10] px-3.5 py-2.5">
            <span>Extraction Chain</span>
            <span className="text-[#F8FAFC]">Groq → Gemini → Deterministic Rules</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#242A35] bg-[#0A0C10] px-3.5 py-2.5">
            <span>Quote Verification Guard</span>
            <span className="text-[#10B981] font-medium">Strict Verbatim Offsets Enabled</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#242A35] bg-[#0A0C10] px-3.5 py-2.5">
            <span>Server Draft Sharing</span>
            <span className="text-[#F8FAFC]">
              {serverHealth.drafts ? 'Enabled (30-day TTL)' : 'Disabled (no MONGODB_URI)'}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-[#242A35] pb-3">
          <CardTitle>Workspace Actions</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 flex flex-wrap items-center gap-3">
          {serverHealth.drafts && (
            <Button variant="secondary" size="sm" onClick={saveShareableDraft}>
              <Share2 className="h-3.5 w-3.5" />
              Save Shareable Snapshot
            </Button>
          )}
          <Button variant="accentOutline" size="sm" onClick={resetDemoState}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Workspace to Demo Defaults
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
