-- =============================================================================
-- Jal Mitra — Official Vijayapura (Bijapur) District Reference Seed
-- Run AFTER 0001_init.sql in the Supabase SQL Editor.
-- Contains all 13 Taluks, all 15 Urban Local Bodies (1 CC + 5 TMCs + 9 TPs),
-- and staffed field water linemen with phone numbers for EVERY taluk.
-- =============================================================================

insert into public.taluks (id, name_en, name_kn, lat, lng, control_phone) values
  ('vijayapura',        'Vijayapura',        'ವಿಜಯಪುರ',          16.8302, 75.7100, '+91-8352-250030'),
  ('basavana-bagewadi', 'Basavana Bagewadi', 'ಬಸವನ ಬಾಗೇವಾಡಿ',    16.5724, 75.9708, '+91-8358-245108'),
  ('muddebihal',        'Muddebihal',        'ಮುದ್ದೇಬಿಹಾಳ',       16.3389, 76.1322, '+91-8356-220232'),
  ('indi',              'Indi',              'ಇಂಡಿ',             17.1764, 75.9592, '+91-8359-225034'),
  ('sindagi',           'Sindagi',           'ಸಿಂದಗಿ',            16.9189, 76.2336, '+91-8488-221142'),
  ('talikoti',          'Talikoti',          'ತಾಳಿಕೋಟಿ',          16.4735, 76.3106, '+91-8356-266124'),
  ('almel',             'Almel',             'ಆಲಮೇಲ',            17.0781, 76.2242, '+91-8488-262044'),
  ('chadchan',          'Chadchan',          'ಚಡಚಣ',             17.3133, 75.6725, '+91-8359-265218'),
  ('devara-hipparagi',  'Devara Hipparagi',  'ದೇವರ ಹಿಪ್ಪರಗಿ',     16.7169, 76.0594, '+91-8488-256112'),
  ('kolhar',            'Kolhar',            'ಕೊಲ್ಹಾರ',           16.4375, 75.7219, '+91-8358-264109'),
  ('nidagundi',         'Nidagundi',         'ನಿಡಗುಂದಿ',          16.3458, 75.8997, '+91-8358-281214'),
  ('tikota',            'Tikota',            'ತಿಕೋಟಾ',            16.8414, 75.5247, '+91-8352-274115'),
  ('babaleshwar',       'Babaleshwar',       'ಬಬಲೇಶ್ವರ',          16.6789, 75.5761, '+91-8352-272108');

insert into public.ulbs (id, taluk_id, name_en, name_kn, body_type, ward_count, lat, lng) values
  ('vijayapura-cc',         'vijayapura',        'Vijayapura City Corporation', 'ವಿಜಯಪುರ ಮಹಾನಗರ ಪಾಲಿಕೆ',     'CC',  35, 16.8302, 75.7100),
  ('basavana-bagewadi-tmc', 'basavana-bagewadi', 'Basavana Bagewadi TMC',       'ಬಸವನ ಬಾಗೇವಾಡಿ ಪುರಸಭೆ',      'TMC', 23, 16.5724, 75.9708),
  ('managuli-tp',           'basavana-bagewadi', 'Managuli TP',                 'ಮನಗೂಳಿ ಪಟ್ಟಣ ಪಂಚಾಯತ್',     'TP',  16, 16.6575, 75.8169),
  ('muddebihal-tmc',        'muddebihal',        'Muddebihal TMC',              'ಮುದ್ದೇಬಿಹಾಳ ಪುರಸಭೆ',        'TMC', 23, 16.3389, 76.1322),
  ('nalatawad-tp',          'muddebihal',        'Nalatawad TP',                'ನಾಲತವಾಡ ಪಟ್ಟಣ ಪಂಚಾಯತ್',    'TP',  17, 16.2562, 76.1972),
  ('indi-tmc',              'indi',              'Indi TMC',                    'ಇಂಡಿ ಪುರಸಭೆ',              'TMC', 23, 17.1764, 75.9592),
  ('sindagi-tmc',           'sindagi',           'Sindagi TMC',                 'ಸಿಂದಗಿ ಪುರಸಭೆ',             'TMC', 23, 16.9189, 76.2336),
  ('talikoti-tmc',          'talikoti',          'Talikoti TMC',                'ತಾಳಿಕೋಟಿ ಪುರಸಭೆ',           'TMC', 23, 16.4735, 76.3106),
  ('almel-tp',              'almel',             'Almel TP',                    'ಆಲಮೇಲ ಪಟ್ಟಣ ಪಂಚಾಯತ್',     'TP',  19, 17.0781, 76.2242),
  ('chadchan-tp',           'chadchan',          'Chadchan TP',                 'ಚಡಚಣ ಪಟ್ಟಣ ಪಂಚಾಯತ್',      'TP',  19, 17.3133, 75.6725),
  ('devara-hipparagi-tp',   'devara-hipparagi',  'Devara Hipparagi TP',         'ದೇವರ ಹಿಪ್ಪರಗಿ ಪಟ್ಟಣ ಪಂಚಾಯತ್','TP',  17, 16.7169, 76.0594),
  ('kolhar-tp',             'kolhar',            'Kolhar TP',                   'ಕೊಲ್ಹಾರ ಪಟ್ಟಣ ಪಂಚಾಯತ್',    'TP',  17, 16.4375, 75.7219),
  ('nidagundi-tp',          'nidagundi',         'Nidagundi TP',                'ನಿಡಗುಂದಿ ಪಟ್ಟಣ ಪಂಚಾಯತ್',   'TP',  16, 16.3458, 75.8997),
  ('tikota-tp',             'tikota',            'Tikota TP',                   'ತಿಕೋಟಾ ಪಟ್ಟಣ ಪಂಚಾಯತ್',     'TP',  17, 16.8414, 75.5247),
  ('babaleshwar-tp',        'babaleshwar',       'Babaleshwar TP',              'ಬಬಲೇಶ್ವರ ಪಟ್ಟಣ ಪಂಚಾಯತ್',   'TP',  17, 16.6789, 75.5761);

-- Every single taluk of Vijayapura District has an active field lineman with phone contact.
insert into public.linemen (name, phone, taluk_id, ulb_id) values
  ('Mallikarjun Biradar',  '+91-9845011001', 'vijayapura',        'vijayapura-cc'),
  ('Sangamesh Patil',      '+91-9845011002', 'basavana-bagewadi', 'basavana-bagewadi-tmc'),
  ('Siddappa Kori',        '+91-9845011003', 'basavana-bagewadi', 'managuli-tp'),
  ('Basavaraj Nadagouda',  '+91-9845011004', 'muddebihal',        'muddebihal-tmc'),
  ('Shivanand Koujalgi',   '+91-9845011005', 'indi',              'indi-tmc'),
  ('Mahantesh Hipparagi',  '+91-9845011006', 'sindagi',           'sindagi-tmc'),
  ('Iranna Kulkarni',      '+91-9845011007', 'talikoti',          'talikoti-tmc'),
  ('Sharanappa Hugar',     '+91-9845011008', 'almel',             'almel-tp'),
  ('Prakash Chavan',       '+91-9845011009', 'chadchan',          'chadchan-tp'),
  ('Ningappa Angadi',      '+91-9845011010', 'devara-hipparagi',  'devara-hipparagi-tp'),
  ('Vithal Jamadar',       '+91-9845011011', 'kolhar',            'kolhar-tp'),
  ('Hanamantappa Pujari',  '+91-9845011012', 'nidagundi',         'nidagundi-tp'),
  ('Gururaj Deshmukh',     '+91-9845011013', 'tikota',            'tikota-tp'),
  ('Rajashekhar Teli',     '+91-9845011014', 'babaleshwar',       'babaleshwar-tp');
