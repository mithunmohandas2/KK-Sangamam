type ErrorPageProps = {
  title: string;
  description: string;
  onRetry?: () => void;
};

export default function ErrorPage({ title, description, onRetry }: ErrorPageProps) {
  return (
    <main className="error-page">
      <section className="error-card" aria-labelledby="error-title">
        <h1 id="error-title">{title}</h1>
        <p>{description}</p>
        <div className="error-actions">
          {onRetry && (
            <button type="button" className="primary" onClick={onRetry}>
              Try again
            </button>
          )}
          <a href="/" className={onRetry ? undefined : 'primary'}>
            Go to Home
          </a>
        </div>
      </section>
    </main>
  );
}
