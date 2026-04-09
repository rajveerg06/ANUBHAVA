import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import SessionManagement from "@/pages/SessionManagement";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/components/auth/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import AdminLogin from "./pages/AdminLogin";
import Organizations from "./pages/Organizations";
import Profile from "./pages/Profile";
import CreateOrganization from "./pages/CreateOrganization";
import Session from "./pages/Session";
import SharedEventLink from "./pages/SharedEventLink";
import Community from "./pages/Community";
import NotFound from "./pages/NotFound";
import { useEffect } from "react";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Avoid visible flicker when switching away from and back to a browser tab.
      refetchOnWindowFocus: false,
    },
  },
});

const App = () => {
  useEffect(() => {
    let timeoutId: number | null = null;

    const stabilizeAfterTabSwitch = () => {
      document.documentElement.classList.add("tab-restore-stabilizing");
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      timeoutId = window.setTimeout(() => {
        document.documentElement.classList.remove("tab-restore-stabilizing");
      }, 220);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        stabilizeAfterTabSwitch();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }
      document.documentElement.classList.remove("tab-restore-stabilizing");
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/admin-login" element={<AdminLogin />} />
              <Route path="/organizations" element={<ProtectedRoute><Organizations /></ProtectedRoute>} />
              <Route path="/organizations/create" element={<ProtectedRoute><CreateOrganization /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
              <Route path="/community" element={<ProtectedRoute><Community /></ProtectedRoute>} />
              <Route path="/session/:roomId" element={<ProtectedRoute><Session /></ProtectedRoute>} />
              <Route path="/join/:roomId" element={<SharedEventLink />} />
              <Route path="/sessions" element={<ProtectedRoute><SessionManagement /></ProtectedRoute>} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
