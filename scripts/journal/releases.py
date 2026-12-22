"""Every public version of Aera, newest first.
Versions and dates come from Apple's version history (UTC), not from when a draft was made:
https://apps.apple.com/us/app/aera-biological-age-hrv/id6762456252
What changed comes from the notes published with each version, and for 3.1 to 3.3 from the full lists the app itself carried.
Those notes repeat themselves, so a change is told once, under the version that brought it. What the newest public version no
longer has is under "Since retired". Each entry records the app revision(s) behind it.

(version, published, revisions, dict)
  name    the release in a few words
  line    one or two sentences under it
  first   what to show first: (heading, sentence)
  all     every other change: (area, ((what, detail), ...))
"""

RELEASES = [
    ('4.2', '2026-11-27T17:14:25Z', '73047ed04 95d6af373', dict(
        name='Your day, in plain words',
        line='Aera tells you how you are. The rest is up to you.',
        first=(
            ('Full night, or short night', 'A word beside your sleep score compares last night with the sleep you need.'),
            ('A nudge, never an order', 'Home, Sleep and Recovery describe your day. They no longer tell you when to go to bed or take it easy.'),
            ('A sky for every room', 'Every page stands on its own painted landscape, by day and by night.'),
        ),
        all=(
            ('Home', (
                ('Your own order', 'Hold a card or a pinned number and drag it into place.'),
                ('Good news looks like good news', 'A change for the better no longer looks like a warning.'),
                ('Without a watch', 'Empty spots say what would fill them: a watch or a ring.'))),
            ('Sleep and Recovery', (
                ('Your cycle', 'Turn it on at the foot of Recovery, and each morning is read against what’s usual for that half of your cycle.'),
                ('Sleep debt widget', 'On your Home Screen and Lock Screen: what short nights have left you owing, and how it’s paid back.'))),
            ('iPhone Duo', (
                ('Both halves of the screen', 'Aera uses them when it’s open.'),)),
            ('Map and sharing', (
                ('A smoother Map', 'When you plan, draw and zoom.'),
                ('Race courses', 'Opened from an organiser’s link, they follow the line the organiser drew.'),
                ('Flyover films', 'They now end on “Your health data, in plain words.”'),
                ('Year Book', 'Your newest one became free for everyone.'))),
            ('Fixed', (
                ('iPhone', 'Three problems that could close or freeze Aera.'),
                ('Apple Watch', 'One crash.'))),
        ))),
    ('4.1', '2026-11-25T07:39:46Z', '72b627369 20fbd16a1', dict(
        name='The map comes with you',
        line='Plan on real paths, download the map, and follow your route on iPhone or Apple Watch.',
        first=(
            ('Draw with one finger', 'Your line keeps to real paths and streets. Or ask for a loop, with its hills counted in.'),
            ('Know your race times', 'Predictions for 5 km, 10 km, the half and the marathon, each as soon as your own runs reach far enough.'),
            ('Body age, part by part', 'Each part has its own page, with the one step worth most.'),
        ),
        all=(
            ('Plan a route', (
                ('Loops that count the hills', 'By distance, or by time for a run or a ride.'),
                ('One suggestion at a time', 'Each with its reason.'))),
            ('The Map', (
                ('Offline maps', 'Download a city, a region or a whole country. It carries on after you leave Aera, and a big one waits for Wi-Fi.'),
                ('Marked trails in Hungary', 'With their painted signs.'),
                ('Paths a street map leaves out', 'Forest tracks, footpaths and bike lanes.'),
                ('Worth a stop', 'Sights with a photo and their story, and public toilets.'),
                ('Hills that rise', 'Tilt the map and the land stands up.'))),
            ('Follow it', (
                ('The way to the start', 'Start on a route and Aera leads you to it.'),
                ('What’s left', 'Each turn and the distance to go, on screen and aloud.'),
                ('The way back', 'Step off the line and Aera draws the way back to it.'))),
            ('Apple Watch', (
                ('A new Watch app', 'Your iPhone’s routes with their map, the next turn, and a tap when you drift out of your pace or heart range.'),
                ('From your watch face', 'Start a workout there.'))),
            ('Fitness', (
                ('Your lifts', 'From Hevy or a Strong export, on the gym page.'),)),
            ('Everywhere', (
                ('Edit Home', 'Hide sections and pin up to four numbers.'),
                ('Share a Flyover', 'As a video, free for any outing from the last 7 days, ending on Aera’s card.'),
                ('Learn', 'Rewritten, article by article.'),
                ('Easier to read and hear', 'Larger text, VoiceOver and Smart Invert across the app.'))),
        ))),
    ('4.0.1', '2026-11-12T00:13:34Z', '11b22a50e a2632f5cf', dict(
        name='A freeze after updating, fixed',
        line='After the 4.0 update, Aera could stop responding a few seconds after you opened it. That is fixed, and so is a rarer stop in the route planner. I’m sorry if it happened to you.',
        first=(), all=())),
    ('4.0', '2026-11-09T22:37:07Z', '6b22c28fb 75f5d27fa', dict(
        name='Your outing, as a film',
        line='The biggest update so far. Flyover is rebuilt with live figures, camera views and map styles, and a 20-second video to share.',
        first=(
            ('What changed, and is it real?', 'Trends follow your cardio fitness, resting heart rate, effort and endurance, and say when a change is real.'),
            ('Where this run ranks', 'Best efforts put a run beside all your others, like 2nd fastest of 41.'),
            ('Any watch, or none', 'Garmin, Polar, COROS and every watch that writes to Apple Health get full pages, which say what they can read.'),
        ),
        all=(
            ('Workouts', (
                ('Flyover, rebuilt', 'Four live figures, camera views and map styles.'),
                ('Twenty seconds to share', 'A vertical video of your outing.'),
                ('How hard it felt', 'Tap 1 to 10 on any workout, saved to Apple Health with your OK.'))),
            ('Your other devices', (
                ('Polar, linked directly', 'For its nights and workouts.'),
                ('Import', 'Garmin exports and FIT, GPX or TCX files, with their GPS tracks, ready to replay.'))),
            ('Sleep and reports', (
                ('Sleep score', 'Over weeks and months, and last night as a card to share.'),
                ('Blood pressure report', 'As a PDF, a spreadsheet or a QR code for your doctor to scan.'))),
            ('Map and Apple Watch', (
                ('Satellite first', 'Turn the Map and tilt it.'),
                ('Your best against your last', 'On a stretch you repeat, the two passes race.'),
                ('Watch pages', 'Pick them for each sport, and follow turns.'))),
            ('Siri and notes', (
                ('Siri', 'Starts, pauses and ends a workout.'),
                ('Control Center', 'Plan a route from there.'),
                ('How’s today?', 'Say how the day feels, and your scores and notes allow for it.'),
                ('At most three notes a day', 'Your morning, How’s today? and blood pressure.'))),
            ('Learn', (
                ('A bigger Learn', '16 reads rebuilt and 10 new, each with its sources.'),)),
            ('Free and Premium', (
                ('Free', 'Every score, every day, with its last 30 days, and the replays of the past week.'),
                ('Premium, rebuilt', 'It keeps your whole history, every replay and the longer reports.'))),
            ('Since retired', (
                ('Colour', 'A third look beside light and dark.'),)),
        ))),
    ('3.3', '2026-10-11T23:39:44Z', '9b531b402 c76d0d1dc', dict(
        name='Loops downtown, and blood pressure',
        line='Ask for a loop in the middle of a city. See your cuff’s readings beside the rest of your day.',
        first=(
            ('Your day as one line', 'Timeline shows your sessions, where the day is now and tonight’s bedtime. Swipe back through the week.'),
            ('VO₂ max, on the run itself', 'Outdoor workouts show it with its change over the month, beside your usual for everything else.'),
            ('Loops in the city', 'Ask for one from a city centre and Aera now finds it. It finds more from everywhere else too.'),
        ),
        all=(
            ('The Map', (
                ('Search', 'Find a place on the map.'),
                ('Drinking water', 'A switch shows the fountains.'),
                ('Where you’ve been', 'Filter it by sport or year.'),
                ('Light mode', 'On the Street look.'),
                ('Unfinished routes', 'They wait on the map until you resume.'),
                ('Planner', 'One card with the distance, Undo and Save.'),
                ('Touch and hold', 'Every choice for a pin in one card.'))),
            ('Blood pressure', (
                ('From your cuff', 'Averages, a daily range chart, and mornings beside evenings.'),
                ('Tags', 'Mark a reading with coffee or a short night.'),
                ('For your doctor', 'A report as a PDF or a spreadsheet, with Premium.'))),
            ('Home and your body', (
                ('At a glance', 'Recovery, Stress and Strain sit side by side on Home.'),
                ('Stress', 'Your day as one line, its tense stretches named, and a note if one is still going.'),
                ('Body age', 'Shown beside your calendar age.'),
                ('Room to train', 'Fitness says how much you have today, and what holds the day back.'))),
            ('Apple Watch', (
                ('Laps', 'Double tap to mark one.'),
                ('Pool length', 'Set it before a swim.'),
                ('Your next turn', 'On the watch map.'),
                ('Your day', 'On a page of its own.'),
                ('Your own workout pages', 'With Premium.'),
                ('Pace or heart range', 'A tap on the wrist when you drift out, with Premium.'))),
            ('Workouts and sleep', (
                ('Hill pace', 'Shown only when the hills changed it.'),
                ('The map of a workout', 'Street or satellite.'),
                ('Splits', 'Touch one to see that stretch on the chart.'),
                ('Place card', 'The one you share draws the facts you choose.'),
                ('Sleep charts', 'Every heart rate reading behind the trend, cleaner stages, and a nap beside its night.'))),
            ('Look and settings', (
                ('A lighter look', 'One drawn background everywhere, in place of nature photographs.'),
                ('Notifications', 'A page that shows what each note will say.'),
                ('Learn', 'Search by any word inside an article.'),
                ('Tips', 'Each gesture shown once, with a switch to turn them off.'),
                ('Language and units', 'Together in one row.'),
                ('Wording', 'More natural in every language.'))),
            ('Fixed', (
                ('Stress', 'A hard run’s cool-down no longer reads as tension, and two tense weeks no longer become your normal.'),
                ('Sleep charts', 'They show the night, and only the night.'),
                ('Laps after a pause', 'They sit in the right place in Apple Health.'),
                ('Flyover videos', 'The first and last 50 m are trimmed, as on share cards.'),
                ('Larger text', 'It no longer cuts off titles or blood pressure history.'),
                ('Routes and map pages', 'They open and close without a jump.'))),
            ('Since retired', (
                ('Three rings', 'Recovery, Stress and Strain as rings on Home, with the score on touch and hold.'),)),
        ))),
    ('3.2', '2026-09-29T21:38:46Z', 'ef0622cd0 4c4f75709', dict(
        name='Bend a route with your finger',
        line='Picked the wrong side of the river? Drag that stretch to the other bank. A magnifier shows the ground under your thumb.',
        first=(
            ('Flyover, as a short film', 'It opens high above, with your whole route below, then follows it round.'),
            ('A loop past the sights', 'It takes in the best-known places, numbered, with photos, and can reach a viewpoint for the sunset.'),
            ('Your whole history', 'Map, routes and personal bests reach back through every workout you’ve recorded.'),
        ),
        all=(
            ('Routes', (
                ('More ways to bend it', 'Pull a corner, or tap a point to turn around there. Undo and Redo stay close by.'),
                ('Sized your way', 'By distance or minutes, from wherever you press and hold the map.'),
                ('Marked trails', 'Loops lean onto them and onto signed cycle routes, stay off ground too hard for your sport, and show their climb.'))),
            ('Workouts', (
                ('Flyover stops for the best parts', 'Your photos, your fastest split and the top of the climb.'),
                ('Splits and intervals', 'They show your cadence, and the chart names your pauses.'),
                ('Elevation', 'Your real altitude and the true summit.'),
                ('Share cards', 'Rewrite any word, pick any colour. A new Effort look shows how hard you worked.'))),
            ('Apple Watch', (
                ('One crown turn at a time', 'Sleep with its score and stages, then body and fitness.'),
                ('Smart Stack', 'Last night in the morning, bedtime in the evening.'),
                ('Maps on the wrist', 'Every route brings its own, with contour lines, even with no signal.'))),
            ('Your data', (
                ('For your doctor', 'A report with only the readings a doctor can use, with Premium.'),
                ('From another app', 'Years of workouts from its export, into Apple Health, with no duplicates.'))),
            ('Fixed', (
                ('Steep climbs', 'The clock keeps running.'),
                ('A day your watch missed', 'It stays empty instead of getting a recovery score.'),
                ('After a sync', 'No more freeze.'),
                ('Words', 'Kept whole on widgets, the watch and charts, in all ten languages.'))),
            ('Since retired', (
                ('Three kinds of loop', 'Familiar, New to you and Off-road, side by side. Aera now suggests one at a time, with its reason.'),
                ('Today’s plan on your watch', 'It opened first, and Siri, Control Center or the Action button could start it.'))),
        ))),
    ('3.1.1', '2026-09-26T23:07:53Z', 'b0d651c74 82a20fd87', dict(
        name='Walks that keep their time',
        line='A walk started on iPhone and recorded on Apple Watch keeps its true time and distance.',
        first=(),
        all=(
            ('iPhone and Apple Watch', (
                ('Saved routes', 'One you save on your phone guides you on your watch too.'),
                ('Walks', 'They keep their true time and distance.'),
                ('Ending a workout', 'End it on your phone and it stops on your watch.'))),
            ('Loops', (
                ('New every day', 'Suggested loops change from day to day.'),
                ('Your style', 'They follow the route style you choose for each sport, and can keep off busy roads.'),
                ('Longer', 'Up to 100 km for a ride and 42 km for a run.'),
                ('Surfaces and sights', 'They appear sooner, and photos load faster.'))),
            ('Fixed', (
                ('Location', 'The Map asks for it the first time you open it.'),
                ('Bedtime and wake times', 'They show in full in every language.'),
                ('Translations', 'Every screen, your watch and your widgets.'),
                ('Fitness and Recovery', 'They open on days with missing or repeated data.'))),
        ))),
    ('3.1', '2026-09-26T07:37:35Z', 'de5818a5d d959a4970', dict(
        name='Ten languages, and every turn aloud',
        line='Aera now speaks German, Spanish, French, Hungarian, Italian, Japanese, two kinds of Portuguese and Traditional Chinese.',
        first=(
            ('Every turn, spoken', 'On the Lock Screen and on your wrist, even with no signal. Aera says when you’ve left the route, and when you’re back on it.'),
            ('Are you getting fitter?', 'Cardio fitness, pace at the same effort, resting heart rate and heart rate recovery each give an answer.'),
            ('Zones that are yours', 'Set your own max, resting and threshold heart rate, and every zone follows.'),
        ),
        all=(
            ('Routes', (
                ('Pick a distance, get a loop', 'From where you stand: on ground you know, on new ground, or on the quietest streets.'),
                ('GPX files', 'Open one from Files or a message and it’s ready to follow.'),
                ('Your routes, yours', 'Hold one to rename it, reshape it or give it another activity.'),
                ('Walks you repeat', 'They become routes, named after where they start.'),
                ('Sights on the way', 'Routes point out the ones they pass, and you choose which.'),
                ('Planned and walked', 'A workout shows the line you took over the one you planned.'))),
            ('Apple Watch', (
                ('Leave your phone at home', 'Record on your watch alone, with auto-pause.'),
                ('Follow a route', 'Feel each turn, with the next corner on your watch face.'),
                ('Last night, on your wrist', 'Heart rate, HRV and wrist temperature, and your last session.'))),
            ('Fitness', (
                ('Every workout in one picture', 'Pace with every split, heart rate by zone, and every hill.'),
                ('Race times', 'Whether yours are getting quicker.'),
                ('Start from anywhere', 'Home, Fitness or the Map.'),
                ('A picture to share', 'Eight looks for any session, and a reel that moves.'))),
            ('Home and vitals', (
                ('What moved', 'Home leads with the read that changed most, and you can step back through the days.'),
                ('Recovery, Stress and Strain', 'Each in one plain sentence, against your usual.'),
                ('Nine more vitals', 'With a day view for HRV, breathing and blood oxygen.'),
                ('While Aera learns you', 'A new read shows how far along it is, in place of an empty screen.'))),
            ('Sleep', (
                ('In one word', 'Then your score and time asleep, weighed the way published studies do.'),
                ('Each stage', 'Against your usual. Tap one for more.'),
                ('Naps', 'They add to your sleep.'))),
            ('For everyone', (
                ('Ten languages', 'With a picker in Settings.'),
                ('Light mode', 'Aera follows your phone.'),
                ('Easier to see', 'Reduce motion, higher contrast and colour-blind friendly colours.'),
                ('Fourteen widgets', 'About what you did, never a score.'),
                ('Sources', 'Every study in Learn links to the paper itself.'),
                ('Short tours', 'They show each screen the first time.'))),
            ('Now free', (
                ('Charts', 'Twelve months of every one.'),
                ('Every personal best', 'And recap films.'),
                ('Flyover', 'For anything from the last seven days.'),
                ('Your data', 'As JSON or GPX, for any dates.'))),
            ('Faster', (
                ('Opening', 'About a quarter of a second, down from three.'),
                ('First launch', 'Seconds, where it could take half a minute.'),
                ('Drawing in a new city', 'About 15 seconds for a whole route.'),
                ('The Map', 'Smooth, even with thousands of trails on it.'))),
            ('Fixed', (
                ('Nights', 'Part of one no longer replaces the whole, and late corrections arrive.'),
                ('Stress history', 'It fills in on a new iPhone.'),
                ('Other devices', 'Their nights, workouts and zones read correctly.'),
                ('Walkers', 'On a walk, your watch gives the time to the top.'),
                ('Deleting your data', 'It clears widgets and settings too.'))),
            ('Since retired', (
                ('Today’s session', 'Fitness picked a session and a place for it, and Control Center could start it.'),)),
        ))),
    ('3.0', '2026-09-20T10:32:28Z', '220baea5e 0e8d4a1e7', dict(
        name='The ground you cover',
        line='A tab for the Map. Every walk, run and ride is drawn where it happened, and your photos wait where you took them.',
        first=(
            ('Plan it, then follow it', 'See the surface, the climb and what’s worth a stop. Then the turn ahead and the time to the top.'),
            ('The Year Book', 'Your months, gathered into a year you can page through and share.'),
            ('Fitness, rebuilt', 'Your weeks and your sessions in one place, with personal bests in a room of their own.'),
        ),
        all=(
            ('The Map', (
                ('A tab of its own', 'With a heat map of every path you’ve covered.'),
                ('Off the line', 'Aera says so when you drift away from your route.'),
                ('Saved routes', 'They come with you, offline.'))),
            ('Workouts', (
                ('Your photos', 'Pinned where you took them on the route.'),
                ('Heart rate zones', 'Four ways to set them, and each says where it came from.'))),
            ('Home Screen and Siri', (
                ('Ten widgets', 'Your week, your steps, last night and your last session, never a score.'),
                ('Ask Siri', '“How did I sleep?” “What did I do this week?” “How was my last workout?”'))),
            ('Home and sleep', (
                ('Home', 'One thing in plain words, in place of stacked scores.'),
                ('Sleep', 'Night by night, with your body clock.'),
                ('Notifications', 'They learn the hours you’re awake.'),
                ('Settings', 'Shorter, in seven rows.'))),
            ('Looking back', (
                ('Your month', 'A story in six chapters.'),)),
            ('Your data and accessibility', (
                ('Export', 'An Excel workbook, FIT files, GPX tracks, JSON and a PDF season report.'),
                ('Sources', 'Shown in every explainer.'),
                ('VoiceOver', 'Reads the charts aloud, and nineteen of them play as sound.'),
                ('Colour', 'Never the only signal.'),
                ('Larger text and Reduce Motion', 'Respected across the app.'))),
            ('Fixed', (
                ('Crashes', 'When drawing a route and in Flyover.'),
                ('Workouts with a route', 'They open without hanging.'),
                ('Lost runs', 'If the app closes mid-run, the run comes back, with your watch’s numbers.'),
                ('Naps', 'No longer folded into the night before.'),
                ('Labels', 'Splits, watch cards and maps no longer clip their text.'))),
            ('Since retired', (
                ('Spotlight', 'It could find your nights and workouts. It now finds Learn articles only, so your health stays out of search.'),)),
        ))),
    ('2.3', '2026-08-08T08:59:58Z', '20f7f5d0c b1118f595 89c58a2fd', dict(
        name='How old is your body?',
        line='Body age arrives, and shows what each part of you adds or takes away. Almost every other screen was rebuilt with it.',
        first=(
            ('The method behind every number', 'Learn says how each one is worked out, the research behind it, and what it can’t tell you.'),
            ('Your night on one chart', 'Stages, vitals and restlessness together, with the sleep you need and the debt you carry.'),
            ('Your day, hour by hour', 'Movement, against what’s usual for you on that day of the week.'),
        ),
        all=(
            ('New', (
                ('Body age', 'Read from seven signals, on a page that says where the estimate ends.'),
                ('Your routes and places', 'Aera recognises the runs you repeat, on your iPhone, times every pass, and says if you’re faster at the same heart rate.'),
                ('Monthly review', 'Steps, effort, sleep, and a Flyover of your standout session.'),
                ('Bedtime window', 'Learned from your own nights, with a reminder and a widget.'),
                ('Weight', 'Real change told apart from water.'))),
            ('Workouts', (
                ('Flyover', 'Any route again, in 3D over the real land.'),
                ('Splits', 'Coloured by heart rate zone.'),
                ('Hills', 'Pace adjusted for the grade.'),
                ('Stronger, or easing off', 'How you finished, and how your pace held against your heart rate.'),
                ('Form and records', 'Running form, work and rest, heat, and personal bests.'))),
            ('Sleep and Recovery', (
                ('Need, reserve and debt', 'Counting what training took out of you.'),
                ('Your bedtime', 'Which end of the night drifts, and what keeping to it is worth.'),
                ('Recovery', 'What moved with it, and what a hard day usually costs you.'),
                ('Stress and Strain', 'Both rebuilt.'),
                ('Unusually calm mornings', 'No longer misread as a green light.'))),
            ('Home, widgets and Watch', (
                ('Home', 'Built around your day, with a background that follows the hour.'),
                ('Widgets', 'Redrawn to read on busy wallpapers.'),
                ('Apple Watch', 'The same reads on your watch face.'))),
            ('Everywhere', (
                ('Export', 'Any range of dates, as JSON, a spreadsheet or a PDF.'),
                ('Themes and units', 'Metric or imperial.'),
                ('First steps', 'A new setup for your first day.'),
                ('The Labs tab', 'Its useful reads moved next to the numbers they explain.'),
                ('Steadier', 'Sync recovers by itself, a crash on long histories is fixed, and more than twenty bugs are gone.'))),
            ('Since retired', (
                ('Training readiness', 'A call to go hard, go easy or rest, with a session to match.'),)),
        ))),
    ('1.3.5', '2026-04-29T16:11:37Z', '656483eb7', dict(
        name='Smoother, faster, calmer',
        line='Strain, Stress and Sleep glide on ProMotion displays, and Aera opens faster.',
        first=(),
        all=(
            ('Also in this version', (
                ('First sync', 'It feels shorter, and so does setup.'),
                ('Wording', 'Plainer, with fewer clinical phrases.'),
                ('Stability', 'Fixes throughout.'))),
        ))),
    ('1.3', '2026-04-28T08:51:41Z', 'c3ab47521 2105b9a27', dict(
        name='Every workout in one PDF',
        line='Export your whole library as one document, for a doctor or for yourself.',
        first=(),
        all=(
            ('Also in this version', (
                ('Bedtime', 'Tonight’s bedtime, duration and wake time agree with each other.'),
                ('The bedtime reminder', 'It arrives on time, and a tap opens Sleep.'),
                ('First sync', 'It shows its real progress.'),
                ('Sleep', 'Its page is translated throughout.'),
                ('Fixed', 'Crashes in trends, sleep vitals, share cards and export.'))),
        ))),
    ('1.2', '2026-04-26T03:34:55Z', 'ff72282fc b2721c623', dict(
        name='A nudge before bed',
        line='Choose when you want to wake up, and get a quiet reminder the night before.',
        first=(),
        all=(
            ('Also in this version', (
                ('Share cards', 'Seven looks for your workouts.'),
                ('Distance personal bests', 'With their history, and a PDF to share.'),
                ('Sharper scores', 'New sleep and readiness models, and a smoother stress curve.'),
                ('After midnight', 'Today is no longer empty.'),
                ('Sleep', 'Loads about five times faster.'),
                ('Setup and detail pages', 'Rebuilt to be clearer.'),
                ('Fixed', 'Dozens of details on iPhone 13 mini, in light mode and in sync.'))),
        ))),
    ('1.0', '2026-04-21T20:11:18Z', '0d067fdaa d54fa362c', dict(
        name='The first release',
        line='Aera arrives on iPhone, with sleep, readiness and workout details from Apple Health.',
        first=(), all=())),
]
