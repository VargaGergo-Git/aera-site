"""Build the public boards for the existing /api/requests worker."""
import re
from journal.languages import pick
from journal.layout import FILES, HOME, MENU, ROOT, data, draw, icon, link

WORDS = {
    'title': ('Feature requests', 'Ötletek az Aerához', 'Wünsche für Aera'),
    'intro': ('What would make Aera better for you? Suggest a feature or vote for one. I read every request.', 'Mitől lenne neked jobb az Aera? Írd meg az ötleted, vagy szavazz másokéra. Mindegyiket elolvasom.', 'Was fehlt dir in Aera? Schlag eine Funktion vor oder stimme für eine Idee. Ich lese jeden Wunsch.'),
    'newTitle': ('Suggest a feature', 'Ötletet küldök', 'Idee einreichen'),
    'desc': ('Request a feature for Aera, vote on ideas and follow what ships. No account needed.', 'Küldj ötletet az Aerához, szavazz, és nézd meg, mi készült el. Fiók nélkül.', 'Schlag eine Funktion für Aera vor, stimme ab und sieh nach, was umgesetzt wurde. Ohne Konto.'),
    'send': ('Post request', 'Közzététel', 'Veröffentlichen'),
    'share': ('Post detail', 'Kiegészítés közzététele', 'Ergänzung veröffentlichen'),
    'public': ('Posts and replies are public. Leave out personal and health details.', 'Az ötletek és a hozzászólások nyilvánosak. Személyes vagy egészségügyi adatot ne írj ide.', 'Beiträge und Antworten sind öffentlich. Lass persönliche Angaben und Gesundheitsdaten weg.'),
    'ph': ('What would you like to do?', 'Mit szeretnél csinálni?', 'Was möchtest du tun?'),
    'example': ('Give your idea a short title', 'Rövid cím az ötletedhez', 'Ein kurzer Titel für deine Idee'),
    'det': ('How would you use it? (optional)', 'Mire használnád? (nem kötelező)', 'Wie würdest du es nutzen? (optional)'),
    'why': ('Tell me about a moment you needed it.', 'Mikor lett volna rá szükséged?', 'Wann hättest du das gebraucht?'),
    'mail': ('Email for updates (private, optional)', 'E-mail az értesítéshez (privát, nem kötelező)', 'E-Mail für Neuigkeiten (privat, optional)'),
    'notify': ('Only to let you know when it ships', 'Csak akkor írok, ha elkészült', 'Nur für die Nachricht, wenn es so weit ist'),
    'list': ('Community ideas', 'Közös ötletek', 'Ideen aus der Community'),
    'trending': ('Trending', 'Népszerű', 'Beliebt'),
    'top': ('Top', 'Legjobb', 'Top'),
    'new': ('New', 'Újak', 'Neu'),
    'shipped': ('Shipped', 'Kész', 'Fertig'),
    'search': ('Search ideas', 'Ötlet keresése', 'Ideen suchen'),
    'sort': ('Sort ideas', 'Ötletek sorrendje', 'Ideen sortieren'),
    'bug': ('Something not working?', 'Valami nem működik?', 'Etwas funktioniert nicht?'),
    'loading': ('Loading ideas…', 'Ötletek betöltése…', 'Ideen werden geladen…'),
    'open': ('Open', 'Nyitott', 'Offen'),
    'review': ('In review', 'Átnézés alatt', 'In Prüfung'),
    'planned': ('Planned', 'Tervben', 'Geplant'),
    'progress': ('In progress', 'Készül', 'In Arbeit'),
    'done': ('Shipped', 'Elkészült', 'Umgesetzt'),
    'one': ('reply', 'hozzászólás', 'Antwort'),
    'many': ('replies', 'hozzászólás', 'Antworten'),
    'add': ('Add a detail', 'Kiegészítem', 'Ergänzen'),
    'empty': ('Yours could be first.', 'A tiéd lehet az első.', 'Deine Idee könnte die erste sein.'),
    'prompt': ('Think of the last time you opened Aera and wished you could do one more thing.', 'Mi hiányzott, amikor legutóbb megnyitottad az Aerát?', 'Was hat dir beim letzten Mal in Aera gefehlt?'),
    'nomatch': ('No matching ideas.', 'Nincs ilyen ötlet.', 'Keine passenden Ideen.'),
    'clear': ('Clear search', 'Keresés törlése', 'Suche löschen'),
    'noship': ('No completed requests yet.', 'Még egyetlen ötlet sem valósult meg.', 'Noch keine umgesetzten Wünsche.'),
    'all': ('See all ideas', 'Összes ötlet', 'Alle Ideen'),
    'similar': ('Is this what you meant?', 'Erre gondoltál?', 'Meinst du diese Idee?'),
    'vote': ('Vote', 'Szavazás', 'Abstimmen'),
    'voted': ('Remove vote', 'Szavazat visszavonása', 'Stimme zurückziehen'),
    'votes': ('votes', 'szavazat', 'Stimmen'),
    'thanksSent': ('Posted with your vote. Thank you.', 'Megjelent a szavazatoddal együtt. Köszönöm.', 'Mit deiner Stimme veröffentlicht. Danke.'),
    'thanksAdd': ('Your reply was posted.', 'A hozzászólásod megjelent.', 'Deine Antwort ist veröffentlicht.'),
    'fail': ('That didn’t go through. Please try again.', 'Nem sikerült elküldeni. Próbáld újra.', 'Das hat nicht geklappt. Versuch es erneut.'),
    'offline': ('Couldn’t load the board.', 'Az ötletek nem töltődtek be.', 'Die Ideen konnten nicht geladen werden.'),
    'retry': ('Try again', 'Újra', 'Erneut versuchen'),
    'limited': ('Daily limit reached. Try again tomorrow.', 'Elérted a napi korlátot. Próbáld újra holnap.', 'Tageslimit erreicht. Versuch es morgen erneut.'),
    'short': ('Use at least four characters.', 'Legalább négy karaktert írj.', 'Bitte mindestens vier Zeichen eingeben.'),
    'close': ('Close', 'Bezárás', 'Schließen'),
    'already': ('Already in Aera', 'Már az Aerában', 'Schon in Aera'),
    'discover': ('Three things you can try today, from a night’s sleep to a run worth reliving.', 'Három dolog, amit már ma kipróbálhatsz, az alvástól egy emlékezetes futásig.', 'Drei Dinge zum Ausprobieren, von der letzten Nacht bis zu einem Lauf, den du noch mal erleben möchtest.'),
    'sleep': ('Find your sleep need', 'Mennyi alvás kell neked?', 'Dein persönlicher Schlafbedarf'),
    'replay': ('Replay a route in 3D', 'Útvonal visszajátszása 3D-ben', 'Eine Strecke in 3D abspielen'),
    'age': ('See what shapes your body age', 'Mitől függ a tested kora?', 'Was dein Körperalter beeinflusst'),
    'enable': ('Turn on JavaScript to vote here, or email your idea.', 'Szavazáshoz engedélyezd a JavaScriptet, vagy küldd el e-mailben az ötleted.', 'Aktiviere JavaScript zum Abstimmen oder schick deine Idee per E-Mail.'),
}


VOTE = {'en':'vote','de':'Stimme','hu':'szavazat','es':'voto','fr':'voix','it':'voto',
        'ja':'票','pt-BR':'voto','pt-PT':'voto','zh-Hant':'票'}


def render(lang):
    t = {k:pick(v,lang) for k,v in WORDS.items()}
    t['singleVote'] = VOTE[lang]
    keys = ('open review planned progress done one many add empty prompt nomatch clear noship all similar vote voted votes singleVote thanksSent thanksAdd fail offline retry limited short newTitle loading').split()
    val = dict(t, copy=data({k:t[k] for k in keys}), sprout=icon('sprout',36), sendIcon=icon('plane',20),
               up=icon('up'), searchIcon=icon('search'), book=icon('book'), bubble=icon('bubbles',17),
               closeIcon=icon('close'), logLink=link(FILES['log'][lang],MENU[lang][2]),
               help=link(FILES['support'][lang],MENU[lang][4]),
               topics=''.join(f'<a href="{HOME[lang]}#{k}">{icon(mark)}{t[k]}{icon("arrow")}</a>' for k,mark in [('sleep','clock'),('replay','mountains'),('age','leaf')]),
               filters=''.join(f'<input type="radio" name="frSort" id="s{i}" value="{f}"{" checked" if i==1 else ""}><label for="s{i}">{t[f]}</label>' for i,f in enumerate(('trending','top','new','shipped'),1)))
    template=(ROOT/'scripts/requests_body.html').read_text()
    content=re.sub(r'{{(\w+)}}',lambda m:val[m[1]],template)
    action=f'<div class="vista-actions needs-js"><button type="button" class="action" id="suggest" aria-haspopup="dialog" aria-controls="compose">{icon("note",20)}{t["newTitle"]}</button></div>'
    draw('board',lang,t['title']+' · Aera',t['desc'],t['title'],t['intro'],content,extra=action,script='board',head='<link rel="stylesheet" href="assets/journal/board.css">')


if __name__ == '__main__':
    for lang in HOME:
        render(lang)
