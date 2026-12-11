import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, Copy } from 'lucide-react';
import { AutoTextarea } from '../components/ui/AutoTextarea.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { copyText, questionsText } from '../lib/export.js';
import { cn } from '../lib/utils.js';

export default function QuestionsPage() {
  const {
    requestTitle,
    questions,
    updateQuestionPrompt,
    answerQuestion,
    reopenQuestion,
    notify,
  } = useScope();
  const [filter, setFilter] = useState('all');
  const [inputs, setInputs] = useState({});
  const [copiedAll, setCopiedAll] = useState(false);

  const visible = questions.filter((q) => {
    if (filter === 'pending') return q.status !== 'resolved';
    if (filter === 'resolved') return q.status === 'resolved';
    return true;
  });

  const handleCopyAll = async () => {
    const text = questionsText(questions.map((q) => ({ text: q.prompt })));
    const ok = await copyText(text);
    if (ok) {
      setCopiedAll(true);
      notify('Copied all questions');
      setTimeout(() => setCopiedAll(false), 1800);
    } else {
      notify('Could not copy questions');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">
            Questions to Clarify
          </h1>
          <p className="mt-1 text-sm text-[#9AA4B2] break-words">
            Customize and copy follow-up questions for <span className="text-[#F2F4F7]">{requestTitle}</span>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {questions.length > 0 && (
            <Button variant="primary" size="sm" onClick={handleCopyAll}>
              {copiedAll ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedAll ? 'Copied all' : 'Copy all questions'}</span>
            </Button>
          )}
          <Link to="/intake">
            <Button variant="secondary" size="sm">
              <span>Back to Request</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-[#222831]">
        {[
          { id: 'all', label: `All (${questions.length})` },
          { id: 'pending', label: `Open (${questions.filter((q) => q.status !== 'resolved').length})` },
          { id: 'resolved', label: `Answered (${questions.filter((q) => q.status === 'resolved').length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'pb-2.5 text-sm font-medium transition-colors border-b-2 -mb-px',
              filter === tab.id
                ? 'border-[#6EC4B4] text-[#F2F4F7]'
                : 'border-transparent text-[#9AA4B2] hover:text-[#F2F4F7]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Question List</CardTitle>
          <span className="text-xs text-[#6B7584]">{visible.length} shown</span>
        </CardHeader>

        {visible.length === 0 ? (
          <CardContent className="py-10 text-center text-sm text-[#9AA4B2]">
            No questions in this view.
          </CardContent>
        ) : (
          <div className="divide-y divide-[#222831]">
            {visible.map((q) => {
              const val = inputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
              const resolved = q.status === 'resolved';
              return (
                <div key={q.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 text-sm font-semibold text-[#F2F4F7] break-words">{q.title}</div>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'text-xs font-medium',
                          resolved ? 'text-[#34D399]' : 'text-[#9AA4B2]'
                        )}
                      >
                        {resolved ? 'Answered' : 'Open'}
                      </span>
                      {resolved && (
                        <button
                          type="button"
                          onClick={() => reopenQuestion(q.id)}
                          className="text-xs text-[#9AA4B2] hover:text-[#F2F4F7] underline"
                        >
                          Edit answer
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor={`page-q-prompt-${q.id}`} className="block text-[11px] text-[#6B7584] mb-1">
                      Question wording (editable)
                    </label>
                    <AutoTextarea
                      id={`page-q-prompt-${q.id}`}
                      value={q.prompt}
                      onChange={(e) => updateQuestionPrompt(q.id, e.target.value)}
                      className="rounded-[8px] border border-[#222831] bg-[#181D24]/70 px-3 py-2 text-sm leading-relaxed text-[#F2F4F7] focus:border-[#6EC4B4] focus:outline-none"
                    />
                  </div>

                  {resolved ? (
                    <div className="flex items-start gap-2 rounded-[8px] border border-[#222831] bg-[#181D24] px-3.5 py-2.5 text-sm text-[#F2F4F7]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399] mt-0.5" />
                      <span className="min-w-0 flex-1 break-words">{q.answer}</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <textarea
                        rows={2}
                        value={val}
                        onChange={(e) => setInputs((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Record the client's answer..."
                        className="w-full resize-none rounded-[8px] border border-[#2A313C] focus:border-[#6EC4B4] bg-[#181D24] p-3 text-sm text-[#F2F4F7] placeholder:text-[#6B7584] focus:outline-none"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!val.trim()}
                        onClick={() => answerQuestion(q.id, val)}
                      >
                        Save answer
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
