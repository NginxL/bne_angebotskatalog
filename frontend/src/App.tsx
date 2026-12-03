import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./components/auth/AuthContext";
import Callback from "./components/auth/Callback";
import { Header } from "./components/layout/Header";
import Home from "./pages/Home";
import InstitutionPage from "./pages/InstitutionPage";
import InstitutionsPage from "./pages/InstitutionsPage";
import OfferPage from "./pages/OfferPage";
import { AgentCreatePage, AgentEditPage } from "./pages/AgentFormPage";
import { InstitutionCreatePage, InstitutionEditPage } from "./pages/InstitutionFormPage";
import { SettingsPage } from "./pages/SettingsPage";
import { OfferCreatePage, OfferEditPage } from "./pages/OfferFormPage";

function App() {
  return (
    <AuthProvider>
      <div className="flex min-h-screen flex-col bg-[var(--bg)]">
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/institutions" element={<InstitutionsPage />} />
          <Route path="/institutions/:id" element={<InstitutionPage />} />
          <Route path="/institutions/new" element={<InstitutionCreatePage />} />
          <Route path="/institutions/:id/edit" element={<InstitutionEditPage />} />
          <Route path="/institutions/:id/offers/new" element={<OfferCreatePage />} />
          <Route path="/institutions/:id/agents/new" element={<AgentCreatePage />} />
          <Route path="/offers/:id" element={<OfferPage />} />
          <Route path="/offers/:id/edit" element={<OfferEditPage />} />
          <Route path="/agents/:id/edit" element={<AgentEditPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/:tab" element={<SettingsPage />} />
          <Route path="/callback" element={<Callback />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </AuthProvider>
  );
}

export default App;
