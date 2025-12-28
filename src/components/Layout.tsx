import { ReactNode, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calendar, Trophy, Info, RefreshCw, LogIn } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import AuthModal from './AuthModal';
import UserMenu from './UserMenu';
import NotificationBell from './NotificationBell';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['radarsport-filters'] });
    queryClient.invalidateQueries({ queryKey: ['organization-filters'] });
    queryClient.invalidateQueries({ queryKey: ['radarsport-events'] });
    queryClient.invalidateQueries({ queryKey: ['organization-events'] });
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/calendar" className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center">
                <Trophy className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-gray-900">MMA Events</span>
            </Link>

            <nav className="flex items-center space-x-1">
              <Link
                to="/calendar"
                className={`px-3 py-2 rounded-lg flex items-center space-x-2 transition-colors ${
                  isActive('/calendar')
                    ? 'bg-red-50 text-red-600'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Calendar className="w-4 h-4" />
                <span className="hidden sm:inline">Calendrier</span>
              </Link>
              <Link
                to="/about"
                className={`px-3 py-2 rounded-lg flex items-center space-x-2 transition-colors ${
                  isActive('/about')
                    ? 'bg-red-50 text-red-600'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Info className="w-4 h-4" />
                <span className="hidden sm:inline">À propos</span>
              </Link>
              <button
                onClick={handleRefresh}
                className="px-3 py-2 rounded-lg flex items-center space-x-2 transition-colors text-gray-600 hover:bg-gray-100"
                title="Rafraîchir les données"
              >
                <RefreshCw className="w-4 h-4" />
                <span className="hidden sm:inline">Rafraîchir</span>
              </button>
              {user ? (
                <>
                  <NotificationBell />
                  <UserMenu />
                </>
              ) : (
                <button
                  onClick={() => setAuthModalOpen(true)}
                  className="px-3 py-2 rounded-lg flex items-center space-x-2 transition-colors bg-red-600 text-white hover:bg-red-700"
                >
                  <LogIn className="w-4 h-4" />
                  <span className="hidden sm:inline">Connexion</span>
                </button>
              )}
            </nav>
          </div>
        </div>
      </header>

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />

      <main className="flex-1">
        {children}
      </main>

      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-sm text-gray-500">
            Agrégateur d'événements publics • Données issues de sources tierces
          </p>
        </div>
      </footer>
    </div>
  );
}
