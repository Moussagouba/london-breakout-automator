'use client';

import React, { useEffect } from 'react';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div id="error-boundary-container" className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-slate-800">
      <div id="error-boundary-card" className="max-w-md w-full text-center space-y-6 bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
        <h1 id="error-boundary-title" className="text-4xl font-extrabold font-sans tracking-tight text-slate-900">Une erreur est survenue</h1>
        <p id="error-boundary-desc" className="text-slate-500 text-sm">
          {"Une erreur inattendue s'est produite lors de l'exécution du terminal de backtesting."}
        </p>
        {error.message && (
          <code id="error-msg-code" className="block p-3 text-xs font-mono text-left bg-slate-50 border border-slate-100 rounded-lg text-rose-600 break-all overflow-x-auto">
            {error.message}
          </code>
        )}
        <div id="error-boundary-action" className="pt-2 flex flex-col gap-2">
          <button
            id="error-reset-btn"
            onClick={() => reset()}
            className="w-full inline-flex items-center justify-center p-3 px-6 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl transition-colors duration-200 shadow-md shadow-indigo-100 cursor-pointer"
          >
            Réessayer
          </button>
          <button
            id="error-home-btn"
            onClick={() => { window.location.href = '/'; }}
            className="w-full inline-flex items-center justify-center p-3 px-6 text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 active:bg-slate-350 rounded-xl transition-colors duration-200 cursor-pointer"
          >
            {"Retourner à l'accueil"}
          </button>
        </div>
      </div>
    </div>
  );
}
