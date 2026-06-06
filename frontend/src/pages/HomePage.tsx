import { useState } from "react";
import { ShortenForm } from "../components/ShortenForm";
import { RecentLinks } from "../components/RecentLinks";

export function HomePage() {
  // Bumped whenever a link is created so the recent-links list refetches.
  const [reloadToken, setReloadToken] = useState(0);

  return (
    <div className="home rise">
      <ShortenForm onCreated={() => setReloadToken((n) => n + 1)} />
      <RecentLinks reloadToken={reloadToken} />
    </div>
  );
}
