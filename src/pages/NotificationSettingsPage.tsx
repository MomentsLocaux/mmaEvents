import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Save } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { getNotificationPreferences, updateNotificationPreferences } from '../lib/notifications';

export default function NotificationSettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [notifyNewEvents, setNotifyNewEvents] = useState(true);
  const [notifyFavoriteStarts, setNotifyFavoriteStarts] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(false);
  const [saved, setSaved] = useState(false);

  const { data: preferences } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: getNotificationPreferences,
    enabled: !!user,
  });

  useEffect(() => {
    if (preferences) {
      setNotifyNewEvents(preferences.notify_new_events);
      setNotifyFavoriteStarts(preferences.notify_favorite_starts);
      setEmailNotifications(preferences.email_notifications);
    }
  }, [preferences]);

  const updateMutation = useMutation({
    mutationFn: updateNotificationPreferences,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const handleSave = () => {
    updateMutation.mutate({
      notify_new_events: notifyNewEvents,
      notify_favorite_starts: notifyFavoriteStarts,
      email_notifications: emailNotifications,
    });
  };

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center">
          <Settings className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Connectez-vous pour gérer vos préférences</h2>
          <p className="text-gray-600">
            Vous devez être connecté pour accéder aux paramètres de notification.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center space-x-3">
          <Settings className="w-8 h-8 text-red-600" />
          <span>Paramètres de notification</span>
        </h1>
        <p className="text-gray-600">
          Gérez vos préférences de notification.
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              Nouveaux événements
            </h3>
            <p className="text-sm text-gray-600">
              Recevez une notification lorsqu'un nouvel événement est ajouté au calendrier.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={notifyNewEvents}
              onChange={(e) => setNotifyNewEvents(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-red-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
          </label>
        </div>

        <div className="border-t border-gray-200 pt-6 flex items-start justify-between">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              Événements favoris
            </h3>
            <p className="text-sm text-gray-600">
              Recevez une notification lorsqu'un de vos événements favoris commence bientôt.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={notifyFavoriteStarts}
              onChange={(e) => setNotifyFavoriteStarts(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-red-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
          </label>
        </div>

        <div className="border-t border-gray-200 pt-6 flex items-start justify-between">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              Notifications par email
            </h3>
            <p className="text-sm text-gray-600">
              Recevez également les notifications par email (à venir).
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              className="sr-only peer"
              disabled
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-red-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600 opacity-50"></div>
          </label>
        </div>

        <div className="border-t border-gray-200 pt-6">
          <button
            onClick={handleSave}
            disabled={updateMutation.isPending}
            className="w-full sm:w-auto px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium flex items-center justify-center space-x-2"
          >
            <Save className="w-5 h-5" />
            <span>{updateMutation.isPending ? 'Enregistrement...' : 'Enregistrer les préférences'}</span>
          </button>
          {saved && (
            <p className="mt-3 text-sm text-green-600">
              Préférences enregistrées avec succès !
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
