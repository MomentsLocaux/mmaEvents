import { supabase } from './supabase';

export interface Notification {
  id: string;
  user_id: string;
  type: 'new_event' | 'favorite_starting';
  title: string;
  message: string;
  event_id?: string;
  read: boolean;
  created_at: string;
}

export async function getNotifications() {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data as Notification[];
}

export async function getUnreadCount() {
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('read', false);

  if (error) throw error;
  return count || 0;
}

export async function markAsRead(notificationId: string) {
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', notificationId);

  if (error) throw error;
}

export async function markAllAsRead() {
  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('read', false);

  if (error) throw error;
}

export async function getNotificationPreferences() {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

export async function updateNotificationPreferences(preferences: {
  notify_new_events?: boolean;
  notify_favorite_starts?: boolean;
  email_notifications?: boolean;
}) {
  const { error } = await supabase
    .from('notification_preferences')
    .update(preferences)
    .eq('user_id', (await supabase.auth.getUser()).data.user!.id);

  if (error) throw error;
}
