export function Footer({ className = '' }) {
  return (
    <footer className={`border-t-0 bg-page px-4 py-5 text-center text-xs text-muted sm:px-6 lg:px-8 ${className}`}>
     Copyright © {new Date().getFullYear()} School SMIS. All rights reserved.
    </footer>
  );
}
