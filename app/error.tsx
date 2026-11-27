'use client';

import ErrorPage from './error-page';

export default function PageError({ reset }: { reset: () => void }) {
  return (
    <ErrorPage
      title="Something went wrong"
      description="We couldn’t load this page."
      onRetry={reset}
    />
  );
}
