import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './app/App';
import { handleSpotifyCallback } from './features/music/spotify/auth';

// Finish a Spotify login redirect (?code=…&state=…) before the router mounts.
handleSpotifyCallback().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
