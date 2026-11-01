import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

export function AuthServiceError({ message, onRetry }) {
  return (
    <div className="grid min-h-svh place-items-center bg-page px-5 py-10">
      <section
        role="alert"
        className="w-full max-w-lg rounded-3xl border border-line bg-white p-7 text-center shadow-xl sm:p-9"
      >
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-error-soft text-error">
          <AlertCircle aria-hidden="true" className="size-7" />
        </span>
        <h1 className="mt-5 text-xl font-bold tracking-tight text-deep">
          We couldn’t verify your session
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          We couldn’t reach the service needed to verify your sign-in. Please
          try again, or contact your school administrator if the problem
          continues.
        </p>
        {message ? (
          <p className="mt-4 rounded-xl border border-error/15 bg-error-soft/60 px-3 py-2 text-left text-xs text-error">
            {message}
          </p>
        ) : null}
        <Button
          type="button"
          onClick={onRetry}
          className="mt-5"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Try again
        </Button>
      </section>
    </div>
  );
}
