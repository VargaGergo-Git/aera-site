"""Choose art by the canonical English topic. Keep the labels inside the art in the reader's language."""
from html import escape
from pathlib import Path
from .languages import BASE, REGIONS, translate

SHARED = {'pulse':'pulse', 'trail':'trail', 'moon':'night'}
ALT = {
    'mornings': 'Two Recovery dials show 89 and 81 after the same 7 h 46 m of sleep.',
    'range': 'An HRV chart puts 71 ms at the top of a personal range of 58–71 ms.',
    'steps': 'Aera’s activity dial shows 4,622 steps above a mountain trail.',
    'climb': 'The elevation profile of a 10.23 km route across Seceda in the Dolomites.',
    'record': 'A gold medal for a 5 km personal best of 23:40.',
    'night': 'A sleep chart compares 7 h 46 m asleep with a sleep need of 7 h 50 m.',
    'heart': 'Six petals surround a Body age estimate of 35 years and 10 months.',
    'sleep': 'The Sleep screen shows a score of 92 and seven nights of sleep.',
    'vitals': 'Aera shows five overnight vitals on an iPhone above a sunlit mountain trail.',
    'book': 'Aera’s guide to heart rate zones beside an open book in the mountains.',
    'pulse': 'A line traces the curves of pink hills at sunrise.',
    'trail': 'A winding trail leads to a flag beneath snowcapped peaks.',
    'moon': 'A crescent moon above a lake between two wooded slopes.',
}

TOPICS = {
    'range': (
        'hrv-baseline', 'apple-watch-hrv-normal-range', 'what-is-hrv', 'what-is-heart-rate-variability',
        'how-aera-works-out-your-usual', 'why-should-a-watch-compare-me-to-myself',
    ),
    'night': (
        'how-much-sleep-do-i-need', 'how-much-sleep-you-need', 'how-much-sleep-you-actually-need',
        'how-sleep-need-and-debt-work', 'what-is-sleep-debt', 'does-exercise-help-you-sleep-deeper',
        'how-much-time-asleep-vs-time-in-bed', 'watch-sleep-stages-are-an-estimate', 'what-is-sleep-architecture',
        'how-sleep-works', 'six-hours-of-sleep-lab-study', 'does-sleeping-in-at-the-weekend-make-up-for-lost-sleep',
    ),
    'sleep': (
        'log', 'what-is-a-good-sleep-score', 'what-does-a-sleep-score-mean', 'how-sleep-score-works',
        'apple-watch-sleep-and-training-without-a-subscription', 'does-sleep-regularity-matter-more-than-duration',
        'regular-sleep-schedule-vs-hours-of-sleep', 'how-aera-sets-bedtime-regularity-daylight',
    ),
    'moon': (
        'what-is-my-body-clock', 'what-is-a-bedtime-window', 'does-afternoon-coffee-affect-sleep',
        'does-camping-reset-your-body-clock', 'does-evening-room-light-delay-melatonin', 'does-alcohol-affect-sleep',
        'how-your-body-clock-works', 'do-bright-days-and-dark-nights-lower-risk-of-dying',
        'how-did-people-sleep-before-electric-light', 'alcohol-sleep-heart-rate-apple-watch',
    ),
    'mornings': (
        'film', 'should-i-run-after-bad-sleep', 'what-does-a-readiness-score-mean', 'what-moved-my-recovery',
        'what-does-recovery-actually-measure', 'how-will-training-affect-tomorrows-recovery', 'how-energy-works',
        'how-do-i-balance-push-and-rest', 'recovery', 'how-aera-works-out-your-recovery-score',
        'what-is-work-and-rest', 'how-room-to-train-works', 'should-i-make-up-a-missed-workout',
    ),
    'heart': (
        'biological-age', 'biological-age-apple-watch', 'biological-age-apps-iphone', 'apple-health-age-vs-aera',
        'how-body-age-works', 'what-is-biological-age', 'why-does-biological-age-move-slowly',
        'why-strength-matters-with-age',
    ),
    'record': (
        'how-far', 'what-are-record-distances', 'what-is-a-recent-best-vs-a-record', 'what-are-splits',
        'how-aera-predicts-your-race-times', 'what-is-pacing', 'how-long-should-a-taper-be',
        'what-is-durability', 'how-fitness-trends-work',
    ),
    'climb': (
        'flyover', 'replay-a-garmin-run-in-3d', 'run-replay-apps-3d-iphone', 'how-long-will-this-climb-take-me',
        'what-is-grade-adjusted-pace', 'how-long-will-this-route-take-me',
    ),
    'trail': (
        'plan', 'plan-a-running-route', 'what-are-running-segments', 'what-is-a-repeated-running-route',
        'when-should-i-start-a-training-plan', 'what-is-running-form', 'should-i-sometimes-push-harder-on-an-easy-day',
        'what-are-intervals', 'what-is-effort-mix', 'what-is-workout-effort', 'how-workout-effort-works',
        'what-is-exercise-intensity', 'does-any-running-lower-risk-of-dying', 'what-is-training-load',
        'apple-watch-vo2-max', 'vo2-max', 'what-is-vo2max-on-a-watch',
    ),
    'steps': (
        'how-many-steps-are-enough', 'how-much-daily-movement-matters', 'what-is-movement-rhythm',
        'what-does-walking-pace-say-about-fitness', 'where-your-calories-go', 'what-does-a-training-streak-mean',
        'what-does-a-hard-day-cost-me', 'what-is-training-strain', 'how-strain-score-works',
    ),
    'vitals': (
        'press', 'what-can-a-consumer-watch-not-measure', 'how-a-watch-measures-you', 'where-aera-gets-your-numbers',
        'what-stays-on-your-phone', 'apple-watch-resting-heart-rate', 'why-is-my-resting-heart-rate-up',
        'what-resting-heart-rate-says', 'what-is-sleeping-heart-rate', 'what-does-blood-oxygen-on-a-watch-mean',
        'blood-oxygen-what-the-numbers-mean', 'what-does-wrist-skin-temperature-mean', 'wrist-temperature-explained',
        'what-is-overnight-breathing-rate', 'breathing-rate-in-sleep', 'bevel-athlytic-or-aera',
        'garmin-data-on-iphone-explained', 'aera-with-garmin-oura-whoop',
    ),
    'pulse': (
        'what-does-stress-mean-on-a-watch', 'how-stress-score-works', 'stress', 'why-does-the-week-matter-for-stress',
        'what-does-all-day-heart-rate-tell-me', 'apple-watch-hypertension-notification', 'how-blood-pressure-average-works',
        'blood-pressure-two-numbers', 'blood-pressure-log-for-your-doctor', 'what-is-cardio-load', 'how-cardio-load-works',
        'why-does-heat-raise-my-heart-rate', 'what-is-heart-drift-on-a-run', '220-minus-age-max-heart-rate-formula',
        'how-fast-should-my-heart-settle-after-exercise', 'how-should-i-read-heart-rate-recovery',
        'heart-rate-recovery-after-exercise', 'smartwatch-irregular-pulse-alert-atrial-fibrillation',
    ),
    'book': (
        'learn', 'guides', 'how-heart-rate-zones-work', 'what-are-heart-rate-zones', 'what-is-zone-2-training',
        'zone-2-heart-rate-running', 'how-muscle-grows', 'light-weights-vs-heavy-weights-muscle',
    ),
}
ART = {slug:name for name,topics in TOPICS.items() for slug in topics}


def asset(name, lang):
    return f'assets/covers/{name}' + ('' if name in SHARED else '-'+lang.lower()) + '.jpg'


def cover(topic, lang):
    key = ART[Path(topic).stem]
    return BASE+'/'+asset(key,lang), translate(ALT[key],lang,'home')


def image_tags(topic, lang):
    url, alt = cover(topic, lang)
    return f'''<meta property="og:locale" content="{REGIONS[lang]}">
<meta property="og:image" content="{url}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="720">
<meta property="og:image:alt" content="{escape(alt)}">'''
