import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    let newEventsNotified = 0;
    let favoriteStartingNotified = 0;

    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);
    const oneDayFromNow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const { data: newEvents } = await supabase
      .from('events')
      .select('id, name, date_start, promoter')
      .gte('created_at', oneDayAgo.toISOString())
      .order('created_at', { ascending: false });

    if (newEvents && newEvents.length > 0) {
      const { data: usersToNotify } = await supabase
        .from('notification_preferences')
        .select('user_id')
        .eq('notify_new_events', true);

      if (usersToNotify) {
        for (const event of newEvents) {
          for (const user of usersToNotify) {
            const { data: existingNotif } = await supabase
              .from('notifications')
              .select('id')
              .eq('user_id', user.user_id)
              .eq('event_id', event.id)
              .eq('type', 'new_event')
              .maybeSingle();

            if (!existingNotif) {
              await supabase.from('notifications').insert({
                user_id: user.user_id,
                type: 'new_event',
                title: 'Nouvel événement ajouté',
                message: `${event.name || 'Un nouvel événement'} ${event.promoter ? 'de ' + event.promoter : ''} a été ajouté au calendrier.`,
                event_id: event.id,
              });
              newEventsNotified++;
            }
          }
        }
      }
    }

    const { data: favorites } = await supabase
      .from('favorites')
      .select('user_id, event_id, events(id, name, date_start, promoter)');

    if (favorites) {
      for (const favorite of favorites) {
        const event = favorite.events as any;
        const eventStart = new Date(event.date_start);

        if (eventStart >= oneHourFromNow && eventStart <= oneDayFromNow) {
          const { data: userPref } = await supabase
            .from('notification_preferences')
            .select('notify_favorite_starts')
            .eq('user_id', favorite.user_id)
            .maybeSingle();

          if (userPref?.notify_favorite_starts) {
            const { data: existingNotif } = await supabase
              .from('notifications')
              .select('id')
              .eq('user_id', favorite.user_id)
              .eq('event_id', event.id)
              .eq('type', 'favorite_starting')
              .gte('created_at', oneDayAgo.toISOString())
              .maybeSingle();

            if (!existingNotif) {
              const hoursUntil = Math.round((eventStart.getTime() - now.getTime()) / (1000 * 60 * 60));
              await supabase.from('notifications').insert({
                user_id: favorite.user_id,
                type: 'favorite_starting',
                title: 'Événement favori bientôt',
                message: `${event.name || 'Votre événement favori'} ${event.promoter ? 'de ' + event.promoter : ''} commence dans ${hoursUntil}h.`,
                event_id: event.id,
              });
              favoriteStartingNotified++;
            }
          }
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        new_events_notified: newEventsNotified,
        favorite_starting_notified: favoriteStartingNotified,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Notification error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
