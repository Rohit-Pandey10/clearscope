import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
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
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3F4F6]">Clarifying Questions</h1>
          <p className="mt-1 font-mono text-xs text-[#6B7280]">
            Projects / {activeProject.slug} / Question Queue
          </p>
        </div>
        <Link to="/intake">
          <Button variant="secondary" size="sm">
            <span>Back to Intake</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      {/* Ruled Filter Strip */}
      <div className="flex flex-wrap items-center gap-4 border-b border-[#22262E]">
        {[
          { id: 'all', label: `ALL (${questions.length})` },
          { id: 'pending', label: `PENDING (${questions.filter((q) => q.status !== 'resolved').length})` },
          { id: 'resolved', label: `RESOLVED (${questions.filter((q) => q.status === 'resolved').length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'pb-2.5 font-mono text-xs transition-colors border-b-2 -mb-px',
              filter === tab.id
                ? 'border-[#F97316] text-[#F3F4F6]'
                : 'border-transparent text-[#6B7280] hover:text-[#9CA3AF]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>01 // CLARIFICATION QUEUE</CardTitle>
          <span className="font-mono text-[11px] text-[#6B7280]">{visible.length} ITEMS</span>
        </CardHeader>

        {visible.length === 0 ? (
          <CardContent className="py-10 text-center text-sm text-[#9CA3AF]">
            No questions match this filter.
          </CardContent>
        ) : (
          <div className="divide-y divide-[#22262E]">
            {visible.map((q) => {
              const val = inputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
              const resolved = q.status === 'resolved';
              return (
                <div key={q.id} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-[#F3F4F6]">{q.title}</div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11px] text-[#6B7280]">
                        {resolved ? 'RESOLVED' : 'PENDING'}
                      </span>
                      {resolved && (
                        <button
                          type="button"
                          onClick={() => reopenQuestion(q.id)}
                          className="font-mono text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] underline"
                        >
                          REOPEN
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[15px] leading-[1.6] text-[#9CA3AF]">{q.prompt}</p>

                  {resolved ? (
                    <div className="rounded-[4px] border border-[#22262E] bg-[#161A20] px-3.5 py-2.5 text-[15px] text-[#F3F4F6]">
                      {q.answer}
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
                        placeholder="Provide clarification for the specification..."
                        className="w-full resize-none rounded-[4px] border border-[#323844] focus:border-[#F97316] bg-[#161A20] p-3 text-[15px] text-[#F3F4F6] focus:outline-none"
                      />
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={!val.trim()}
                        onClick={() => answerQuestion(q.id, val)}
                      >
                        Submit Answer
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
