// Empêche toute page blanche : une erreur d'affichage dans une page est interceptée et
// remplacée par un message avec « Réessayer » / « Retour à l'accueil ».
// Si l'erreur vient d'un fichier de page introuvable (nouvelle version déployée pendant que
// l'onglet était ouvert), la page est rechargée automatiquement une fois.
import { Component, type ErrorInfo, type ReactNode } from "react";

const RELOAD_KEY = "erh_chunk_reload_at";

/** Fichier JS d'une page introuvable : typiquement après un déploiement. */
export function isChunkLoadError(error: unknown): boolean {
  const msg = String((error as Error)?.message ?? error ?? "");
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [\w-]+ failed|ChunkLoadError|Unable to preload CSS/i.test(msg);
}

/** Recharge la page une seule fois par minute (évite une boucle si le serveur est vraiment en panne). */
export function reloadOnceForNewVersion(): boolean {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
  if (Date.now() - last < 60_000) return false;
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
  return true;
}

type Props = { children: ReactNode; fullPage?: boolean };
type State = { error: Error | null };

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
    if (isChunkLoadError(error)) reloadOnceForNewVersion();
  }

  private reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const chunk = isChunkLoadError(error);
    return (
      <div className={`flex items-center justify-center px-4 ${this.props.fullPage ? "min-h-screen bg-slate-50" : "min-h-[60vh]"}`}>
        <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-2xl">⚠️</div>
          <h2 className="text-lg font-bold text-[#003c71]">
            {chunk ? "Une nouvelle version est disponible" : "Un problème d'affichage est survenu"}
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            {chunk
              ? "Rechargez la page pour continuer avec la dernière version de l'application."
              : "Vos données ne sont pas perdues. Réessayez ; si le problème persiste, rechargez la page ou revenez à l'accueil."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {chunk ? (
              <button onClick={() => window.location.reload()}
                className="rounded-xl bg-[#003c71] px-4 py-2 text-sm font-semibold text-white hover:bg-[#002d56]">
                Recharger la page
              </button>
            ) : (
              <>
                <button onClick={this.reset}
                  className="rounded-xl bg-[#003c71] px-4 py-2 text-sm font-semibold text-white hover:bg-[#002d56]">
                  Réessayer
                </button>
                <button onClick={() => window.location.reload()}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">
                  Recharger
                </button>
                <a href="/" className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">
                  Accueil
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }
}
