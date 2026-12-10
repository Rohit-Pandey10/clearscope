import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, MessageSquareMore } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent } from '../components/ui/Card.jsx';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">Clarifying Questions</h1>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Projects / {activeProject.slug} / Socratic Clarifier Queue
          </p>
        </div>
        <Link to="/intake">
          <Button variant="secondary" size="sm">
            <span>Back to Brief Intake</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all', label: `All (${questions.length})` },
          { id: 'pending', label: `Pending (${questions.filter((q) => q.status !== 'resolved').length})` },
          { id: 'resolved', label: `Resolved (${questions.filter((q) => q.status === 'resolved').length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors tabular-nums',
              filter === tab.id
                ? 'border-[#FF5500] bg-[#FF5500]/10 text-[#FF5500]'
                : 'border-[#242A35] bg-[#14171E] text-[#94A3B8] hover:text-[#F8FAFC]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-2">
            <MessageSquareMore className="mx-auto h-6 w-6 text-[#94A3B8]" />
            <div className="text-sm font-medium text-[#F8FAFC]">No questions match this filter</div>
            <p className="text-xs text-[#94A3B8]">
              Switch filters or run a new brief analysis in Requirement Intake.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((q) => {
            const val = inputs[q.id] ?? q.draftAnswer ?? q.answer ?? '';
            const resolved = q.status === 'resolved';
            return (
              <Card key={q.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#F8FAFC]">{q.title}</div>
                    <StatusBadge tone={resolved ? 'green' : 'orange'}>
                      {resolved ? 'Resolved' : 'Pending Answer'}
                    </StatusBadge>
                  </div>
                  <p className="text-sm text-[#94A3B8]">{q.prompt}</p>

                  {resolved ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#242A35] bg-[#0A0C10] p-3 text-sm text-[#F8FAFC]">
                      <span className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
                        <span>{q.answer}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => reopenQuestion(q.id)}
                        className="text-xs text-[#94A3B8] hover:text-[#F8FAFC]"
                      >
                        Reopen
                      </button>
                    </div>
                  ) : q.kind === 'choice' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="accentOutline"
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
                        className="w-full resize-none rounded border border-[#FF5500]/50 focus:border-[#FF5500] bg-[#0A0C10] p-3 text-sm text-[#F8FAFC] focus:outline-none"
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
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
