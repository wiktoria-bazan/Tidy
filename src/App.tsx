import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './lib/store';
import { ToastProvider } from './components/Toast';
import { ConsentProvider } from './components/Consent';
import { TabBar } from './components/TabBar';
import { usePickPhotos } from './lib/usePick';
import { IcPlus } from './lib/icons';
import { Home } from './screens/Home';
import { Clean } from './screens/Clean';
import { Review } from './screens/Review';
import { Gallery } from './screens/Gallery';
import { Swipe } from './screens/Swipe';
import { Albums } from './screens/Albums';
import { AlbumView } from './screens/AlbumView';
import { You } from './screens/You';

function Fab() {
  const pick = usePickPhotos();
  return (
    <button className="fab" onClick={pick} aria-label="Add photos">
      <IcPlus size={24} />
    </button>
  );
}

function Shell() {
  const { ready } = useStore();
  const loc = useLocation();
  const immersive = loc.pathname.startsWith('/gallery/swipe');
  if (!ready) return <div className="app" />;
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/clean" element={<Clean />} />
        <Route path="/clean/:cat" element={<Review />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/gallery/swipe" element={<Swipe />} />
        <Route path="/albums" element={<Albums />} />
        <Route path="/albums/:coverId" element={<AlbumView />} />
        <Route path="/you" element={<You />} />
        <Route path="*" element={<Home />} />
      </Routes>
      {!immersive && <Fab />}
      {!immersive && <TabBar />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ToastProvider>
          <ConsentProvider>
            <Shell />
          </ConsentProvider>
        </ToastProvider>
      </StoreProvider>
    </BrowserRouter>
  );
}
