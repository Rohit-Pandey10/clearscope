import { Copy, Download, Share2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { EmptyAnalysisState } from '../components/ui/EmptyAnalysisState.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { copyText } from '../lib/export.js';

export default function IntegrationsPage() {
  const { analysisResult, requestTitle, markdownSpec, serverHealth, saveShareableDraft, notify } = useScope();

  if (!analysisResult) {
    return (
      <EmptyAnalysisState
        pageTitle="Export & Sharing"
        description="Paste and analyse a client message first to copy, download, or share your project brief."
      />
    );
  }

  const handleCopy = async () => {
    const ok = await copyText(markdownSpec);
    notify(ok ? 'Brief copied to clipboard' : 'Copy failed');
  };

  const handleDownload = () => {
    const blob = new Blob([markdownSpec], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clearscope_project_brief.md';
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded project brief');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3EFE8]">
          Export &amp; Sharing
        </h1>
        <p className="mt-1 text-sm text-[#A39E96] break-words">
          Real export and draft-sharing options currently available for{' '}
          <span className="text-[#F3EFE8]">{requestTitle}</span>.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Analyzer Service</CardTitle>
          <span className="text-xs font-medium text-[#FF6A1A]">
            {serverHealth.ok ? 'Online' : 'Offline'}
          </span>
        </CardHeader>
        <CardContent className="text-sm text-[#A39E96]">
          {serverHealth.ok
            ? 'Connected to the ClearScope backend (/api/analyze, /api/health).'
            : 'Cannot reach /api/health right now. Start the backend server to analyze new messages.'}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Available Export Methods</CardTitle>
        </CardHeader>
        <div className="divide-y divide-[#2B2B2B]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm font-semibold text-[#F3EFE8]">Clipboard &amp; Markdown Download</span>
                <span className="text-xs font-medium text-[#FF6A1A]">Available</span>
              </div>
              <p className="text-xs text-[#A39E96] break-words">
                Copy your edited brief and questions directly or download as a Markdown file.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="secondary" size="sm" onClick={handleCopy}>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </Button>
              <Button variant="primary" size="sm" onClick={handleDownload}>
                <Download className="h-3.5 w-3.5" />
                Download
              </Button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-sm font-semibold text-[#F3EFE8]">Shareable Draft Links</span>
                <span className="text-xs font-medium text-[#A39E96]">
                  {serverHealth.drafts ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <p className="text-xs text-[#A39E96] break-words">
                {serverHealth.drafts
                  ? 'Save a 30-day link via /api/drafts so teammates or clients can view the same draft.'
                  : 'MongoDB draft storage is not configured on the server; drafts are saved in your browser.'}
              </p>
            </div>
            {serverHealth.drafts && (
              <Button variant="secondary" size="sm" onClick={saveShareableDraft} className="shrink-0">
                <Share2 className="h-3.5 w-3.5" />
                Copy Share Link
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
