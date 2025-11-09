import { useEffect, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabaseClient';
import { AuthPage } from './pages/AuthPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { BuyerPage } from './pages/BuyerPage';
import { CatalogPage } from './pages/CatalogPage';

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        const role = session.user.user_metadata?.role || session.user.app_metadata?.role;
        setUserRole(role);
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        if (session?.user) {
          const role = session.user.user_metadata?.role || session.user.app_metadata?.role;
          setUserRole(role);
        }
      }
    );

    return () => subscription?.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-orange-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-50 to-orange-50">
      {userRole === 'admin' && <AdminDashboard />}
      {userRole === 'buyer' && <BuyerPage />}
      {userRole === 'catalog' && <CatalogPage />}
      {!userRole && (
        <div className="min-h-screen flex items-center justify-center">
          <p className="text-red-600">Error: Rol de usuario no definido</p>
        </div>
      )}
    </div>
  );
}

export default App;
