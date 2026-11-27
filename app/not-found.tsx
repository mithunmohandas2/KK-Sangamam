import type { Metadata } from 'next';
import { siteName } from '../lib/brand';
import ErrorPage from './error-page';

export const metadata: Metadata = { title: `Page not found | ${siteName}` };

export default function NotFound() {
  return (
    <ErrorPage
      title="404 — Page not found"
      description="The page you’re looking for may have moved or the address may be incorrect."
    />
  );
}
