import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "./components/ui/sonner";
import { AuthProvider, useAuth } from "./lib/auth";
import Dashboard from "./pages/Dashboard";
import Editor from "./pages/Editor";
import ClientPage from "./pages/ClientPage";
import AuthPage from "./pages/AuthPage";
import ConnectClaude from "./pages/ConnectClaude";
import ReceiptPage from "./pages/ReceiptPage";

const Protected = ({ children }) => {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div data-testid="app-loading" className="flex min-h-screen items-center justify-center text-sm text-[#5B6478]">Loading</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return children;
};

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/signup" element={<AuthPage mode="signup" />} />
          <Route path="/p/:token" element={<ClientPage />} />
          <Route path="/p/:token/receipt/:mid" element={<ReceiptPage />} />
          <Route path="/" element={<Protected><Dashboard /></Protected>} />
          <Route path="/proposals/:id" element={<Protected><Editor /></Protected>} />
          <Route path="/connect" element={<Protected><ConnectClaude /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" />
    </AuthProvider>
  );
}

export default App;
