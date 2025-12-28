-- Sample data for development and testing
-- Run this SQL in your Supabase SQL editor to populate the database with test data

-- Insert a sample source
INSERT INTO sources (name, sitemap_url, enabled)
VALUES (
  'Événements Demo',
  'https://example.com/sitemap.xml',
  true
)
ON CONFLICT DO NOTHING;

-- Get the source ID (you'll need to replace this with the actual UUID from your database)
-- SELECT id FROM sources WHERE name = 'Événements Demo';

-- Insert sample events (replace 'YOUR-SOURCE-ID' with the actual source ID)
INSERT INTO events (
  source_id,
  source_url,
  title,
  description,
  category,
  event_type,
  city,
  venue,
  date_start,
  date_end,
  image_url
) VALUES
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/concert-jazz-paris',
  'Concert de Jazz à Paris',
  'Soirée jazz exceptionnelle avec les plus grands artistes de la scène internationale. Une soirée inoubliable dans un cadre intimiste.',
  'Musique',
  'concert',
  'Paris',
  'Le New Morning',
  NOW() + INTERVAL '5 days',
  NOW() + INTERVAL '5 days' + INTERVAL '3 hours',
  'https://images.pexels.com/photos/1047442/pexels-photo-1047442.jpeg'
),
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/match-football-lyon',
  'Match de Football - OL vs PSG',
  'Grande rencontre de Ligue 1 entre l''Olympique Lyonnais et le Paris Saint-Germain. Un match à ne pas manquer !',
  'Sport',
  'sport',
  'Lyon',
  'Groupama Stadium',
  NOW() + INTERVAL '10 days',
  NOW() + INTERVAL '10 days' + INTERVAL '2 hours',
  'https://images.pexels.com/photos/274506/pexels-photo-274506.jpeg'
),
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/conference-tech-marseille',
  'Conférence Tech Innovation 2024',
  'Conférence sur l''innovation technologique et le digital. Retrouvez les meilleurs speakers et startups françaises.',
  'Technologie',
  'conference',
  'Marseille',
  'Palais du Pharo',
  NOW() + INTERVAL '15 days',
  NOW() + INTERVAL '17 days',
  'https://images.pexels.com/photos/2774556/pexels-photo-2774556.jpeg'
),
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/exposition-louvre',
  'Exposition Renaissance au Louvre',
  'Découvrez les chefs-d''œuvre de la Renaissance italienne dans cette exposition exceptionnelle au musée du Louvre.',
  'Art',
  'exposition',
  'Paris',
  'Musée du Louvre',
  NOW() + INTERVAL '3 days',
  NOW() + INTERVAL '90 days',
  'https://images.pexels.com/photos/1194420/pexels-photo-1194420.jpeg'
),
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/spectacle-theatre-avignon',
  'Festival de Théâtre d''Avignon',
  'Le plus grand festival de théâtre et des arts du spectacle au monde. Des centaines de représentations pendant tout le mois.',
  'Culture',
  'spectacle',
  'Avignon',
  'Divers lieux',
  NOW() + INTERVAL '30 days',
  NOW() + INTERVAL '60 days',
  'https://images.pexels.com/photos/109669/pexels-photo-109669.jpeg'
),
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/atelier-cuisine-toulouse',
  'Atelier Cuisine Méditerranéenne',
  'Apprenez à préparer les meilleurs plats méditerranéens avec un chef étoilé. Dégustation incluse.',
  'Gastronomie',
  'atelier',
  'Toulouse',
  'L''Atelier des Chefs',
  NOW() + INTERVAL '7 days',
  NOW() + INTERVAL '7 days' + INTERVAL '3 hours',
  'https://images.pexels.com/photos/2232/vegetables-italian-pizza-restaurant.jpg'
),
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/festival-musique-nantes',
  'Festival de Musiques Électroniques',
  'Trois jours de musique électronique non-stop avec les meilleurs DJs internationaux.',
  'Musique',
  'concert',
  'Nantes',
  'Parc des Expositions',
  NOW() + INTERVAL '20 days',
  NOW() + INTERVAL '23 days',
  'https://images.pexels.com/photos/1763075/pexels-photo-1763075.jpeg'
),
(
  'YOUR-SOURCE-ID',
  'https://example.com/events/marathon-bordeaux',
  'Marathon de Bordeaux',
  'Course internationale à travers les plus beaux quartiers de Bordeaux. Inscription ouverte.',
  'Sport',
  'sport',
  'Bordeaux',
  'Centre-ville',
  NOW() + INTERVAL '45 days',
  NOW() + INTERVAL '45 days' + INTERVAL '6 hours',
  'https://images.pexels.com/photos/2526878/pexels-photo-2526878.jpeg'
)
ON CONFLICT (source_url) DO NOTHING;

-- Note: Remember to replace 'YOUR-SOURCE-ID' with the actual UUID from the sources table
-- You can get it with: SELECT id FROM sources WHERE name = 'Événements Demo';
