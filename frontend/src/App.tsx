import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { HomePage } from "./pages/HomePage";
import { ScissorsIcon } from "./components/Icon";
import { clientMeta } from "./api/client";
import "./app.css";

// Recharts is heavy and only the stats route needs it — split it into its own
// chunk so the landing page stays lean.
const StatsPage = lazy(() =>
  import("./pages/StatsPage").then((m) => ({ default: m.StatsPage })),
);

function Header() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link to="/" className="brand" aria-label="Snipp home">
          <span className="brand__mark" aria-hidden>
            <ScissorsIcon size={20} />
          </span>
          <span className="brand__word">Snipp</span>
        </Link>
        {clientMeta.USE_MOCKS && (
          <span
            className="demo-badge"
            title="Running against frozen-contract fixtures — no backend required."
          >
            demo data
          </span>
        )}
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <span className="muted">
          Snipp · short links with sharp analytics
        </span>
      </div>
    </footer>
  );
}

function NotFound() {
  return (
    <div className="card stats-error rise" role="alert">
      <p className="stats-error__code mono">404</p>
      <h2 className="stats-error__title">Page not found</h2>
      <p className="muted">That page doesn&apos;t exist.</p>
      <Link to="/" className="btn btn-accent">
        Go home
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <Header />
        <main className="container site-main">
          <Suspense fallback={<div className="route-fallback muted">Loading…</div>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/stats/:shortCode" element={<StatsPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
