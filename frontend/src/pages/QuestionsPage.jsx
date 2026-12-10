import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { useScope } from '../context/ScopeContext.jsx';
import { cn } from '../lib/utils.js';

export default function QuestionsPage() {
  const { activeProject, questions, answerQuestion, reopenQuestion } = useScope();
  const [filter, setFilter] = useState('all');
  const [inputs, setInputs] = useState({});

  const visible = questions.filter((q) => {
    if (filter === 'pending') return q.status !== 'resolved';
    if (filter === 'resolved') return q.status === 'resolved';
    return true;
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F2F4F7]">
            Questions to Clarify
          </h1>
          <p className="mt-1 text-sm text-[#9AA4B2]">
            Follow-up questions for <span className="text-[#F2F4F7]">{activeProject.name}</span> to close vague or missing details.
          </p>
        </div>
        <Link to="/intake">
          <Button variant="secondary" size="sm">
            <span>Back to Request</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      {/* Clean Filter Tabs */}
      <div className="flex flex-wrap items-center gap-6 border-b border-[#222831]">
        {[
          { id: 'all', label: `All (${questions.length})` },
          { id: 'pending', label: `Needs answer (${questions.filter((q) => q.status !== 'resolved').length})` },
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
                    <div className="text-sm font-semibold text-[#F2F4F7]">{q.title}</div>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium',
                          resolved
                            ? 'bg-[#34D399]/12 text-[#34D399]'
                            : 'bg-[#F59E0B]/12 text-[#F59E0B]'
                        )}
                      >
                        <span
                          className={cn(
                            'h-1.5 w-1.5 rounded-full',
                            resolved ? 'bg-[#34D399]' : 'bg-[#F59E0B]'
                          )}
                        />
                        {resolved ? 'Answered' : 'Needs answer'}
                      </span>
                      {resolved && (
                        <button
                          type="button"
                          onClick={() => reopenQuestion(q.id)}
                          className="text-xs text-[#9AA4B2] hover:text-[#F2F4F7] underline"
                        >
                          Edit
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-[#9AA4B2]">{q.prompt}</p>

                  {resolved ? (
                    <div className="flex items-start gap-2 rounded-[8px] border border-[#222831] bg-[#181D24] px-3.5 py-2.5 text-sm text-[#F2F4F7]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399] mt-0.5" />
                      <span>{q.answer}</span>
                    </div>
                  ) : q.kind === 'choice' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="whitespace-normal text-left"
                        onClick={() => answerQuestion(q.id, q.recommendedAnswer)}
                      >
                        {q.recommendedLabel}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => answerQuestion(q.id, q.skipAnswer)}
                      >
                        {q.skipLabel}
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <textarea
                        rows={2}
                        value={val}
                        onChange={(e) => setInputs((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder="Write your answer for the brief..."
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
