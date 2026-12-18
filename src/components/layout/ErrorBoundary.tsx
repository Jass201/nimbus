import { Component, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface State { error: Error | null; }
export class ErrorBoundary extends Component<{ children: ReactNode; compact?: boolean }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('[DAYSPACE]', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className={this.props.compact ? 'flex h-full flex-col items-center justify-center gap-2 p-4 text-center' : 'flex min-h-[50vh] flex-col items-center justify-center gap-3 p-8 text-center'}>
        <AlertTriangle className="size-6 text-warning" />
        <p className="text-sm font-medium">Something went wrong here.</p>
        {!this.props.compact && <p className="max-w-md text-xs text-muted">{this.state.error.message}</p>}
        <Button size="sm" variant="secondary" onClick={() => this.setState({ error: null })}>Try again</Button>
      </div>
    );
  }
}
