-- Seed Demo Data for MMA Events Aggregator
-- This script inserts realistic demo data for testing the UI
-- All events are clearly marked as DEMO data

-- Create a demo source if it doesn't exist
INSERT INTO sources (id, name, sitemap_url, enabled)
VALUES (
  'demo-source-0000-0000-0000-000000000001'::uuid,
  '🎭 DONNÉES DE DÉMO',
  'https://demo.example.com/sitemap.xml',
  false
)
ON CONFLICT (id) DO NOTHING;

-- Insert demo events
INSERT INTO events (
  id,
  source_id,
  source_url,
  title,
  description,
  category,
  event_type,
  city,
  venue,
  date_start,
  image_url,
  created_at,
  updated_at,
  last_seen_at
) VALUES
-- Event 1: ARES FC Paris
(
  'demo-event-0000-0000-0000-000000000001'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/ares-fc-paris-2024',
  '🎭 DÉMO - ARES FC 10: Guerre des Titans',
  'Le plus grand événement MMA français de l''année à Paris. Carte exceptionnelle avec plusieurs combats pour la ceinture et les meilleurs combattants français. Une soirée de MMA inoubliable qui marquera l''histoire du sport en France.',
  'MMA',
  'sport',
  'Paris',
  'Accor Arena',
  NOW() + INTERVAL '15 days',
  'https://images.pexels.com/photos/163444/sport-treadmill-tor-training-163444.jpeg',
  NOW(),
  NOW(),
  NOW()
),
-- Event 2: Hexagone MMA Lyon
(
  'demo-event-0000-0000-0000-000000000002'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/hexagone-mma-lyon',
  '🎭 DÉMO - Hexagone MMA 25: Combat Night',
  'Soirée spectaculaire de MMA à Lyon avec des combattants locaux et internationaux. Ambiance garantie dans la salle de la Halle Tony Garnier. 12 combats dont 3 championnats régionaux.',
  'MMA',
  'sport',
  'Lyon',
  'Halle Tony Garnier',
  NOW() + INTERVAL '22 days',
  'https://images.pexels.com/photos/260447/pexels-photo-260447.jpeg',
  NOW(),
  NOW(),
  NOW()
),
-- Event 3: Bellator Paris
(
  'demo-event-0000-0000-0000-000000000003'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/bellator-paris-2024',
  '🎭 DÉMO - Bellator 350: Champions de France',
  'Bellator débarque à Paris pour un événement exceptionnel. Main event: Combat pour le titre des poids welters. Co-main event avec une légende française du MMA. 10 combats au programme.',
  'MMA',
  'sport',
  'Paris',
  'Paris La Défense Arena',
  NOW() + INTERVAL '30 days',
  'https://images.pexels.com/photos/3764011/pexels-photo-3764011.jpeg',
  NOW(),
  NOW(),
  NOW()
),
-- Event 4: Cage Warriors Marseille
(
  'demo-event-0000-0000-0000-000000000004'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/cage-warriors-marseille',
  '🎭 DÉMO - Cage Warriors 170: Mediterranean Clash',
  'La plus grande organisation européenne de MMA arrive à Marseille. Découvrez les futurs champions de demain dans une carte explosive. 8 combats professionnels.',
  'MMA',
  'sport',
  'Marseille',
  'Le Dôme',
  NOW() + INTERVAL '45 days',
  'https://images.pexels.com/photos/4761663/pexels-photo-4761663.jpeg',
  NOW(),
  NOW(),
  NOW()
),
-- Event 5: 100% Fight Toulouse
(
  'demo-event-0000-0000-0000-000000000005'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/100fight-toulouse',
  '🎭 DÉMO - 100% Fight 55: Sud-Ouest Championship',
  'Soirée MMA et Kickboxing à Toulouse. Format unique mêlant plusieurs disciplines de combat. Venez encourager les champions du Sud-Ouest face à des adversaires internationaux.',
  'MMA',
  'sport',
  'Toulouse',
  'Zénith de Toulouse',
  NOW() + INTERVAL '52 days',
  'https://images.pexels.com/photos/163403/box-sport-men-training-163403.jpeg',
  NOW(),
  NOW(),
  NOW()
),
-- Event 6: ARES FC Bordeaux
(
  'demo-event-0000-0000-0000-000000000006'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/ares-fc-bordeaux',
  '🎭 DÉMO - ARES FC 11: Nouvelle Ère',
  'ARES Fighting Championship revient avec une carte explosive à Bordeaux. Combat principal pour déterminer le challenger #1 dans la division des poids légers.',
  'MMA',
  'sport',
  'Bordeaux',
  'Patinoire Mériadeck',
  NOW() + INTERVAL '60 days',
  'https://images.pexels.com/photos/4761778/pexels-photo-4761778.jpeg',
  NOW(),
  NOW(),
  NOW()
),
-- Event 7: MMA Grand Prix Strasbourg
(
  'demo-event-0000-0000-0000-000000000007'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/mma-gp-strasbourg',
  '🎭 DÉMO - MMA Grand Prix: Est de France',
  'Tournoi de MMA regroupant les meilleurs combattants de l''Est de la France. Format Grand Prix avec demi-finales et finale le même soir. Prize money de 20,000€.',
  'MMA',
  'sport',
  'Strasbourg',
  'Rhénus Sport',
  NOW() + INTERVAL '75 days',
  'https://images.pexels.com/photos/1552242/pexels-photo-1552242.jpeg',
  NOW(),
  NOW(),
  NOW()
),
-- Event 8: Hexagone MMA Nice
(
  'demo-event-0000-0000-0000-000000000008'::uuid,
  'demo-source-0000-0000-0000-000000000001'::uuid,
  'https://demo.example.com/events/hexagone-nice-riviera',
  '🎭 DÉMO - Hexagone MMA 26: Riviera Fight Night',
  'La Côte d''Azur accueille une soirée mémorable de MMA. Vue sur la mer et combats explosifs au programme. 10 combats dont 2 championnats.',
  'MMA',
  'sport',
  'Nice',
  'Palais Nikaia',
  NOW() + INTERVAL '90 days',
  'https://images.pexels.com/photos/4761779/pexels-photo-4761779.jpeg',
  NOW(),
  NOW(),
  NOW()
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  date_start = EXCLUDED.date_start,
  updated_at = NOW();

-- Insert fight cards for some events

-- Fight card for ARES FC 10
INSERT INTO fights (
  id,
  event_id,
  fighter_red,
  fighter_blue,
  weight_class,
  bout_order,
  is_title_fight,
  is_main_event,
  rounds
) VALUES
(
  'demo-fight-0000-0000-0000-000000000001'::uuid,
  'demo-event-0000-0000-0000-000000000001'::uuid,
  'Jean "Le Marteau" Dupont',
  'Mohamed "L''Éclair" Benali',
  'Welterweight',
  0,
  true,
  true,
  5
),
(
  'demo-fight-0000-0000-0000-000000000002'::uuid,
  'demo-event-0000-0000-0000-000000000001'::uuid,
  'Alexandre "Spartacus" Laurent',
  'Dimitri "Le Russe" Volkov',
  'Light Heavyweight',
  1,
  true,
  false,
  5
),
(
  'demo-fight-0000-0000-0000-000000000003'::uuid,
  'demo-event-0000-0000-0000-000000000001'::uuid,
  'Sophie "La Guerrière" Martin',
  'Lisa "Thunder" Anderson',
  'Flyweight',
  2,
  false,
  false,
  3
),
(
  'demo-fight-0000-0000-0000-000000000004'::uuid,
  'demo-event-0000-0000-0000-000000000001'::uuid,
  'Thomas "Le Lion" Petit',
  'Carlos "El Toro" Rodriguez',
  'Featherweight',
  3,
  false,
  false,
  3
),
(
  'demo-fight-0000-0000-0000-000000000005'::uuid,
  'demo-event-0000-0000-0000-000000000001'::uuid,
  'Yannick "Le Boxeur" Dubois',
  'Karim "K.O." Mansour',
  'Lightweight',
  4,
  false,
  false,
  3
)
ON CONFLICT (id) DO NOTHING;

-- Fight card for Bellator Paris
INSERT INTO fights (
  id,
  event_id,
  fighter_red,
  fighter_blue,
  weight_class,
  bout_order,
  is_title_fight,
  is_main_event,
  rounds
) VALUES
(
  'demo-fight-0000-0000-0000-000000000011'::uuid,
  'demo-event-0000-0000-0000-000000000003'::uuid,
  'Cédric "Le Prédateur" Doumbé',
  'Michael "MVP" Page',
  'Welterweight',
  0,
  true,
  true,
  5
),
(
  'demo-fight-0000-0000-0000-000000000012'::uuid,
  'demo-event-0000-0000-0000-000000000003'::uuid,
  'Taylor "Tornado" Johnson',
  'Pierre "French Touch" Dubois',
  'Middleweight',
  1,
  false,
  false,
  3
),
(
  'demo-fight-0000-0000-0000-000000000013'::uuid,
  'demo-event-0000-0000-0000-000000000003'::uuid,
  'Amanda "The Machine" Miller',
  'Lucie "La Rocheuse" Bernard',
  'Bantamweight',
  2,
  false,
  false,
  3
),
(
  'demo-fight-0000-0000-0000-000000000014'::uuid,
  'demo-event-0000-0000-0000-000000000003'::uuid,
  'Kevin "The Kid" Martin',
  'Hassan "Le Cobra" Amir',
  'Featherweight',
  3,
  false,
  false,
  3
)
ON CONFLICT (id) DO NOTHING;

-- Fight card for Cage Warriors Marseille
INSERT INTO fights (
  id,
  event_id,
  fighter_red,
  fighter_blue,
  weight_class,
  bout_order,
  is_title_fight,
  is_main_event,
  rounds
) VALUES
(
  'demo-fight-0000-0000-0000-000000000021'::uuid,
  'demo-event-0000-0000-0000-000000000004'::uuid,
  'Morgan "Madman" Charrière',
  'Dean "Lightning" Thompson',
  'Lightweight',
  0,
  true,
  true,
  5
),
(
  'demo-fight-0000-0000-0000-000000000022'::uuid,
  'demo-event-0000-0000-0000-000000000004'::uuid,
  'Fabio "Le Brésilien" Silva',
  'Marc "Marseille" Garnier',
  'Welterweight',
  1,
  false,
  false,
  3
),
(
  'demo-fight-0000-0000-0000-000000000023'::uuid,
  'demo-event-0000-0000-0000-000000000004'::uuid,
  'Emma "La Tigresse" Rousseau',
  'Sarah "Savage" Williams',
  'Strawweight',
  2,
  false,
  false,
  3
)
ON CONFLICT (id) DO NOTHING;

-- Display summary
SELECT
  'Demo data inserted successfully!' as status,
  COUNT(DISTINCT e.id) as total_events,
  COUNT(f.id) as total_fights
FROM events e
LEFT JOIN fights f ON f.event_id = e.id
WHERE e.source_id = 'demo-source-0000-0000-0000-000000000001'::uuid;
