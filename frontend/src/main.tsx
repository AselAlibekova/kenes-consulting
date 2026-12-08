import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth';
import { Page, ScrollToHash } from './components/Layout';
import { Home } from './pages/Home';
import { Cabinet } from './pages/Cabinet';
import { Admin } from './pages/Admin';
import './styles.css';

function NotFound() {
  return <section className="band"><div className="wrap"><h2>Страница не найдена</h2><p><a href="/">На главную</a></p></div></section>;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ScrollToHash />
        <Page>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/cabinet" element={<Cabinet />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Page>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
