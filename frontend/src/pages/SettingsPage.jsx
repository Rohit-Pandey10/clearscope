import { RotateCcw, Share2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';

export default function SettingsPage() {
  const { requestTitle, setRequestTitle, serverHealth, saveShareableDraft, resetDemoState } =
    useScope();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">Settings</h1>
        <p className="mt-1 text-sm text-[#9AA4B2]">
          Preferences for the current workspace session.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Request</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <label htmlFor="settings-title" className="block text-xs font-medium text-[#9AA4B2]">
            Request Title
          </label>
          <input
            id="settings-title"
            type="text"
            value={requestTitle}
            onChange={(e) => setRequestTitle(e.target.value)}
            className="w-full rounded-[8px] border border-[#222831] bg-[#181D24] px-3.5 py-2.5 text-sm text-[#F2F4F7] focus:border-[#6EC4B4] focus:outline-none"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Backend &amp; Storage Status</CardTitle>
        </CardHeader>
        <div className="divide-y divide-[#222831] text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <span className="text-[#9AA4B2]">Analyzer server</span>
            <span className="text-[#F2F4F7]">{serverHealth.ok ? 'Online' : 'Offline'}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <span className="text-[#9AA4B2]">Source matching</span>
            <span className="text-[#F2F4F7]">Every confirmed quote links to exact offsets</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <span className="text-[#9AA4B2]">Shareable links</span>
            <span className="text-[#F2F4F7]">
              {serverHealth.drafts ? 'Enabled (30-day saved links)' : 'Disabled (local browser storage only)'}
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Workspace Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          {serverHealth.drafts && (
            <Button variant="secondary" size="sm" onClick={saveShareableDraft}>
              <Share2 className="h-3.5 w-3.5" />
              Save Shareable Link
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={resetDemoState}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset to Sample Request
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
