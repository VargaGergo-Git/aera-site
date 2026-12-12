"""Press copy and the selection from the iPhone gallery."""
from .releases import RELEASES
from .help import GROUPS
from datetime import datetime

APP_STORE = 'https://apps.apple.com/app/id6762456252'
CONTACT = 'hello@aerahealth.app'

SCREENS = {
    'vitals': 'Vitals', 'sleep-room': 'Sleep', 'age': 'Body age',
    'movement': 'Movement', 'mile': 'Personal bests', 'heart': 'Heart rate recovery',
}
DESCRIPTIONS = (
    ('One line', 'Aera knows your normal. And shows its work.'),
    ('Short', 'Aera is an iPhone health app that uses your Apple Health history to put today’s numbers in context. You can see what changed overnight, how your walk compares with a typical Wednesday and where you ran your fastest mile. Your health numbers stay on your iPhone. No account.'),
    ('Long', 'Two nights, both seven hours and 46 minutes asleep. Why might you wake up with a different Recovery score? Aera shows which overnight readings changed, from your heart rate to your breathing, and how they compare with your own history.\n\nAera reads Apple Health data from your iPhone, watch or ring. It shows when there’s enough history to draw a comparison and when it’s still learning. Open a number to see what went into it and where the estimate has limits.\n\nOut on the trail, Aera helps you plan a route. Back home, Flyover replays your run, walk or ride in 3D. You can follow the climb and see how your pace and heart rate changed along the way.\n\nGergő Varga makes Aera independently in Hungary. It’s free to start, with optional Premium. Your health numbers stay on your iPhone. No account.'),
)


def issue(entry):
    number, stamp, *_ = entry
    return number + ' on ' + datetime.fromisoformat(stamp[:10]).strftime('%d %B %Y').lstrip('0')


FREE = next(row[2][1] for _,_,rows in GROUPS for row in rows if row[0]=='free')
FACTS = (
    ('Name', 'Aera. Listed on the App Store as Aera: Biological Age & HRV.'),
    ('Developer', 'Gergő Varga, an independent iOS developer in Hungary.'),
    ('Platforms', 'iPhone with iOS 26 or later. Optional Apple Watch app for watchOS 26 or later.'),
    ('Devices', 'Start with steps and distance on an iPhone. A compatible watch or ring can share sleep and heart readings through Apple Health. Each reading depends on the data available.'),
    ('Availability', f'First released as {issue(RELEASES[-1])}. Latest public release in this history is {issue(RELEASES[0])}.'),
    ('Price', 'Free to start. Premium is optional. The App Store shows local prices.'),
    ('Included', FREE),
    ('Privacy', 'Your health numbers stay on your iPhone. No account. Aera has separate controls for usage analytics and crash reports.'),
    ('Category', 'Health & Fitness. Aera is a wellness app. Body age and sleep stages are estimates. Aera does not diagnose or treat medical conditions.'),
)
