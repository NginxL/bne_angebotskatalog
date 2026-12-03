import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./components/auth/AuthContext";
import Callback from "./components/auth/Callback";
import { Header } from "./components/layout/Header";
import Home from "./pages/Home";
import InstitutionPage from "./pages/InstitutionPage";
import InstitutionsPage from "./pages/InstitutionsPage";
import OfferPage from "./pages/OfferPage";
import { AgentCreatePage, AgentEditPage, ProfilePage } from "./pages/AgentFormPage";
import { InstitutionCreatePage, InstitutionEditPage } from "./pages/InstitutionFormPage";
import { ManagementPage } from "./pages/ManagementPage";
import { OfferCreatePage, OfferEditPage } from "./pages/OfferFormPage";

function App() {
  return (
    <AuthProvider>
      <div className="flex min-h-screen flex-col bg-[var(--bg)]">
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/institutionen" element={<InstitutionsPage />} />
          <Route path="/institutionen/:id" element={<InstitutionPage />} />
          <Route path="/institutionen/neu" element={<InstitutionCreatePage />} />
          <Route path="/institutionen/:id/bearbeiten" element={<InstitutionEditPage />} />
          <Route path="/institutionen/:id/angebote/neu" element={<OfferCreatePage />} />
          <Route path="/institutionen/:id/agenten/neu" element={<AgentCreatePage />} />
          <Route path="/angebote/:id" element={<OfferPage />} />
          <Route path="/angebote/:id/bearbeiten" element={<OfferEditPage />} />
          <Route path="/agenten/:id/bearbeiten" element={<AgentEditPage />} />
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/verwaltung" element={<ManagementPage />} />
          <Route path="/callback" element={<Callback />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </AuthProvider>
  );
}

export default App;
