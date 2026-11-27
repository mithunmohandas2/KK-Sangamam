'use client';

import PageError from './error';
import { siteName } from '../lib/brand';
import './style.css';

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <head>
        <title>{`Something went wrong | ${siteName}`}</title>
      </head>
      <body>
        <PageError reset={reset} />
      </body>
    </html>
  );
}
