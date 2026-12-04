"""HRV guides (EN/HU/DE)."""
from article_kit import keys, shot, pull
from article_figs import hrv_band

HRV_KEYS = {
    "en": [("32–93 ms", "range of average SDNN across 44 studies of healthy adults", "Nunan et al. 2010"),
           ("~29%", "average gap between Apple Watch HRV and a chest strap", "O'Grady et al. 2024"),
           ("7 days", "of your readings before Aera calls anything usual or low", "Aera")],
    "hu": [("32–93 ms", "az átlagos SDNN tartománya 44 egészséges felnőttekkel végzett vizsgálatban", "Nunan és mtsai, 2010"),
           ("~29%", "átlagos eltérés az Apple Watch HRV és a mellkaspánt között", "O'Grady és mtsai, 2024"),
           ("7 nap", "méréseid kellenek, mielőtt az Aera bármit szokásosnak vagy alacsonynak mond", "Aera")],
    "de": [("32–93 ms", "Spanne der mittleren SDNN in 44 Studien mit gesunden Erwachsenen", "Nunan et al. 2010"),
           ("~29 %", "mittlere Abweichung der Apple-Watch-HRV vom Brustgurt", "O'Grady et al. 2024"),
           ("7 Tage", "deiner Messungen, bevor Aera etwas üblich oder niedrig nennt", "Aera")],
}
HRV_SHOT = {
    "en": ("Aera's HRV card: 71 ms, Above your usual, with the dot past the person's own usual band", "HRV in Aera", "The card holds last night against your own usual range from the last two weeks, and says Usual, Below your usual or Notably low (or the same above). No population scale."),
    "hu": ("Az Aera HRV-kártyája: 71 ms, a saját szokásos sávja fölött", "HRV az Aerában", "A kártya a múlt éjszakát a saját, elmúlt két hétből számolt szokásos tartományodhoz méri: Szokásos, A szokásos alatt vagy Jóval alacsonyabb (illetve ugyanez felfelé). Nincs népességi skála."),
    "de": ("Die HRV-Kachel in Aera: 71 ms, über dem eigenen üblichen Bereich", "HRV in Aera", "Die Kachel misst die letzte Nacht an deinem üblichen Bereich der letzten zwei Wochen: Üblich, Niedriger als üblich oder Auffällig niedrig (und dasselbe nach oben). Keine Bevölkerungsskala."),
}
HRV_PULL = {
    "en": "Two healthy 40-year-olds can sit 40 ms apart and both be fine.",
    "hu": "Két egészséges negyvenéves HRV-je 40 ms-mal is eltérhet, és mindkettejük rendben van.",
    "de": "Zwei gesunde 40-Jährige können 40 ms auseinanderliegen, und beiden geht es gut.",
}

# file: (lang, [(anchor_regex, position 'after'|'before', block_name, html)])
ARTICLES = {}
for lang, fn, trend_h2, aera_h2 in [
    ("en", "apple-watch-hrv-normal-range.html", "Read the trend, not the morning", "How Aera does this"),
    ("hu", "apple-watch-hrv-ertek.html", None, None),
    ("de", "apple-watch-hrv-normalwert.html", None, None),
]:
    ARTICLES[fn] = (lang, [
        ("lead", "keys", keys(HRV_KEYS[lang])),
        ("h2:2", "pull", pull(HRV_PULL[lang])),
        ("h2:4", "fig", hrv_band(lang)),
        ("aera", "shot", shot("hrv-card", *HRV_SHOT[lang], w=704, h=340, dark=False)),
    ])
