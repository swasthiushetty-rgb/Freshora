import { useState } from 'react';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { ImageUrlField } from '../../components/ui/ImageUrlField';
import { Button, EmptyState, ErrorState, LoadingState } from '../../components/ui/Primitives';

export function DesignPreviewPage() {
  const [sampleUrl, setSampleUrl] = useState('/images/hero-fresh-bowls.jpg');

  return (
    <div className="min-h-screen bg-cream dark:bg-[#0B1220] text-navy dark:text-slate-100 p-6 sm:p-10 space-y-8">
      <div className="max-w-5xl mx-auto flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl font-extrabold">Freshora Design Preview</h1>
          <p className="text-sm text-muted dark:text-slate-400">
            Dev-only showcase of shared components in Light &amp; Dark mode.
          </p>
        </div>
        <ThemeToggle />
      </div>

      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="store-glass rounded-3xl p-6 space-y-4">
          <h2 className="font-heading text-xl font-bold">Buttons &amp; Inputs</h2>
          <div className="flex flex-wrap gap-3">
            <Button>Primary Button</Button>
            <Button variant="secondary">Secondary Button</Button>
          </div>
          <ImageUrlField value={sampleUrl} onChange={setSampleUrl} />
        </div>

        <div className="store-glass rounded-3xl p-6 space-y-4">
          <h2 className="font-heading text-xl font-bold">States</h2>
          <LoadingState message="Loading sample state..." />
          <ErrorState message="Sample error state" onRetry={() => {}} />
          <EmptyState title="Sample Empty State" description="No records found." />
        </div>
      </div>
    </div>
  );
}
