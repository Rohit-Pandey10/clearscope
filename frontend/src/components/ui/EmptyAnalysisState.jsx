import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from './Button.jsx';
import { Card, CardContent } from './Card.jsx';

export function EmptyAnalysisState({
  title,
  description = 'Paste a client request and run analysis to populate this view.',
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {title && (
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#F3EFE8]">{title}</h1>
      )}
      <Card>
        <CardContent className="py-12 px-6 text-center flex flex-col items-center justify-center gap-4">
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-lg font-semibold text-[#F3EFE8]">Analyse a request first</h2>
            <p className="text-sm text-[#A39E96]">{description}</p>
          </div>
          <Link to="/intake">
            <Button variant="primary" size="sm">
              <span>Analyse a request</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
