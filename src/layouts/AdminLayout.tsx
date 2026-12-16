import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useLanguage } from '@/contexts/LanguageContext';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { Loader2 } from 'lucide-react';
import { useSEO } from '@/hooks/useSEO';

export default function AdminLayout() {
  const { isRTL: seoAr } = useLanguage();
  useSEO({ title: seoAr ? "لوحة التحكم" : "Admin", description: '', noindex: true });
  const { user, isLoading, isAdmin } = useAuth();
  const navigate = useNavigate();

  // Redirect if not authenticated or not admin
  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        navigate('/auth');
      } else if (!isAdmin) {
        navigate('/');
      }
    }
  }, [user, isLoading, isAdmin, navigate]);

  // Show loading while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="h-12 w-12 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
          </div>
          <p className="text-muted-foreground text-sm">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  // Don't render if not admin
  if (!user || !isAdmin) {
    return null;
  }

  return (
    <SidebarProvider>
      {/* The page already sets dir="rtl" for Arabic, which puts the first flex child (the sidebar's
          spacer) on the right by itself. Reversing the row on top of that moved the spacer to the
          left while the fixed sidebar stayed on the right, covering the content. */}
      <div className="min-h-screen flex w-full bg-background">
        {/* Sidebar - handles RTL positioning internally via side prop */}
        <AdminSidebar />

        {/* Main content - flex-1 fills remaining space after sidebar's spacer div */}
        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          <AdminHeader />
          <main className="flex-1 p-4 md:p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
