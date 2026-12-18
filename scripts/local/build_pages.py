"""Build the trade pages (interior-design-execution/<trade>/) and town pages (service-areas/...)
from pages.py, using the Execution Team page as the template for head, menu, footer and styles.
Also writes scripts/bn/strings/src_<key>.json + tr_<key>.json so scripts/bn/build.py can make the
Bengali pages. Run:  python3 scripts/local/build_pages.py && python3 scripts/bn/build.py"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import ROOT, SITE, PAIRS, T, t, esc, img_for, S
from pages import PAGES, PROJ, TRADES, DESIGN_LINKS, TOWN_LINKS, WORK_LINKS, trade_links, LINKS_TOWNS, LINKS_OTHER, LINKS_DESIGN, LINKS_WORK, CTA, HOW, FAQ_H, TOWN

TPL = open(ROOT + '/interior-design-execution/index.html', encoding='utf-8').read()
def cut(a, b, inclusive_b=True):
    i = TPL.index(a); j = TPL.index(b, i) + (len(b) if inclusive_b else 0); return TPL[i:j]
HEAD_TOP = TPL[:TPL.index('<!-- SEO -->') + len('<!-- SEO -->')]
SITE_LD = cut('    <script type="application/ld+json">', '</script>')
AFTER_SEO = cut('<!-- /SEO -->', '    <style>', inclusive_b=False)
STYLE = cut('    <style>', '    </style>')
NAV = cut('    <nav>', '</nav>')
TAIL = TPL[TPL.index('    <footer class="advanced-footer">'):]
NAV_PLAIN = NAV.replace(' class="active" aria-current="page"', '')

EXTRA_CSS = '''
        .lp-sec { padding: 80px 5%; background: #fff; border-top: 1px solid var(--border); }
        .lp-sec.alt { background: var(--light-bg); }
        .lp-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; max-width: 1300px; margin: 0 auto; }
        .lp-steps { display: grid; grid-template-columns: repeat(5, 1fr); gap: 20px; max-width: 1300px; margin: 0 auto; counter-reset: lpstep; }
        .lp-step { border-top: 2px solid var(--gold); padding: 22px 4px 0; }
        .lp-step h3 { font-size: 1.02rem; color: #111; margin-bottom: 8px; font-weight: 700; }
        .lp-step h3::before { counter-increment: lpstep; content: counter(lpstep, decimal-leading-zero); display: block; font-family: 'Playfair Display', serif; color: var(--gold); font-size: 1.6rem; margin-bottom: 6px; }
        .lp-step p { color: #555; font-size: .93rem; line-height: 1.75; }
        .lp-proj-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 24px; max-width: 1300px; margin: 0 auto; }
        .lp-proj { border: 1px solid var(--border); border-radius: 8px; overflow: hidden; background: #fff; }
        .lp-proj img { width: 100%; height: 200px; object-fit: cover; display: block; }
        .lp-proj-body { padding: 16px 18px 20px; }
        .lp-proj h3 { font-family: 'Playfair Display', 'Noto Serif Bengali', serif; font-size: 1.15rem; margin-bottom: 4px; }
        .lp-proj h3 a { color: #111; text-decoration: none; }
        .lp-proj h3 a:hover { color: var(--gold-ink); }
        .lp-loc { font-size: .72rem; letter-spacing: 1px; text-transform: uppercase; color: var(--gold-ink); margin-bottom: 8px; font-weight: 700; }
        .lp-proj p { color: #555; font-size: .9rem; line-height: 1.7; }
        .lp-links { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; max-width: 1050px; margin: 0 auto; }
        .lp-links a { padding: 10px 18px; border: 1px solid var(--gold); border-radius: 30px; color: #111; text-decoration: none; font-weight: 600; font-size: .88rem; }
        .lp-links a:hover { background: var(--gold); color: #fff; }
        .lp-link-group + .lp-link-group { margin-top: 48px; }
        .lp-towns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 24px; max-width: 1300px; margin: 0 auto; }
        .lp-town { border: 1px solid var(--border); border-radius: 8px; padding: 26px 24px; background: #fff; }
        .lp-town h3 { font-family: 'Playfair Display', 'Noto Serif Bengali', serif; font-size: 1.35rem; color: #111; margin-bottom: 8px; }
        .lp-town p { color: #555; font-size: .93rem; line-height: 1.75; margin-bottom: 10px; }
        .lp-town a { color: var(--gold-ink); font-weight: 700; font-size: .85rem; text-decoration: none; letter-spacing: .5px; text-transform: uppercase; }
        .lp-intro-solo { max-width: 900px; margin: 0 auto; padding: 70px 5% 30px; }
        .lp-intro-solo p { color: #555; line-height: 1.85; margin-bottom: 16px; }
        @media (max-width: 1100px) { .lp-proj-grid { grid-template-columns: repeat(2, 1fr); } .lp-steps { grid-template-columns: repeat(3, 1fr); } .lp-cards, .lp-towns { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 600px) { .lp-sec { padding: 56px 5%; } .lp-proj-grid, .lp-cards, .lp-towns, .lp-steps { grid-template-columns: 1fr; } }
'''

def J(s): return re.sub(r'&amp;', '&', s.replace('&quot;', '"').replace('&lt;', '<').replace('&gt;', '>'))

def head(p):
    title, desc = t(p['title']), t(p['desc'])
    url = SITE + p['rel']; burl = SITE + 'bn/' + p['rel']
    og = p.get('figure') and p['figure'] or (None,)
    if og[0]:
        ogsrc, _, _ = img_for(og[0]); ogimg = SITE + ogsrc.replace('-web.jpg', '.jpg') if os.path.exists(ROOT + '/' + ogsrc.replace('-web.jpg', '.jpg')) else SITE + ogsrc
        ogalt = esc(og[1])
    else:
        ogimg = SITE + 'images/uploads/execution-team-ghosh-health-care-office-og.jpg'
        ogalt = 'Completed executive office for Ghosh Health Care with custom carpentry, display niches and wood-finish flooring'
    town = p.get('town', 'Gangarampur')
    return f'''
    <title>{title}</title>
    <meta name="description" content="{desc}">
    <meta name="keywords" content="{esc(p['keywords'])}">
    <meta name="author" content="ADS Creative Space">
    <meta name="robots" content="index, follow, max-image-preview:large">
    <link rel="canonical" href="{url}">
    <link rel="alternate" hreflang="en" href="{url}">
    <link rel="alternate" hreflang="bn" href="{burl}">
    <link rel="alternate" hreflang="x-default" href="{url}">
    <meta name="geo.region" content="IN-WB">
    <meta name="geo.placename" content="Gangarampur, Dakshin Dinajpur, West Bengal">
    <meta name="geo.position" content="25.4061;88.5198">
    <meta name="ICBM" content="25.4061, 88.5198">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="ADS Creative Space">
    <meta property="og:locale" content="en_IN">
    <meta property="og:title" content="{title}">
    <meta property="og:description" content="{desc}">
    <meta property="og:url" content="{url}">
    <meta property="og:image" content="{ogimg}">
    <meta property="og:image:alt" content="{ogalt}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{title}">
    <meta name="twitter:description" content="{desc}">
    <meta name="twitter:image" content="{ogimg}">
    <meta name="theme-color" content="#c59d5f">
    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" href="/favicon-32.png" sizes="32x32">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
'''

AREA_SERVED_TRADE = [('City', 'Gangarampur'), ('City', 'Buniadpur'), ('City', 'Balurghat'), ('City', 'Kaliaganj'), ('City', 'Raiganj'), ('City', 'Malda'), ('AdministrativeArea', 'Dakshin Dinajpur'), ('AdministrativeArea', 'Uttar Dinajpur')]
def ld(p):
    url = SITE + p['rel']
    g = [{"@type": "WebPage", "@id": url + "#webpage", "url": url, "name": J(t(p['title'])), "description": J(t(p['desc'])), "inLanguage": "en-IN",
          "isPartOf": {"@type": "WebSite", "@id": SITE + "#website"}, "breadcrumb": {"@id": url + "#breadcrumb"}}]
    if p.get('figure'):
        g[0]["primaryImageOfPage"] = {"@type": "ImageObject", "url": SITE + p['figure'][0].lstrip('/')}
    items = []
    for i, (lab, href) in enumerate(p['crumbs'], 1):
        items.append({"@type": "ListItem", "position": i, "name": J(t(lab)), "item": (SITE if href == 'index.html' else SITE + href) if href else url})
    g.append({"@type": "BreadcrumbList", "@id": url + "#breadcrumb", "itemListElement": items})
    if p.get('service'):
        stype, sname = p['service']
        areas = AREA_SERVED_TRADE if p['kind'] == 'trade' else [('City', p['town']), ('AdministrativeArea', {'Gangarampur': 'Dakshin Dinajpur', 'Balurghat': 'Dakshin Dinajpur', 'Kaliaganj': 'Uttar Dinajpur'}[p['town']])]
        g[0]["about"] = {"@id": url + "#service"}
        g.append({"@type": "Service", "@id": url + "#service", "name": J(t(sname)), "serviceType": stype, "description": J(t(p['desc'])), "url": url,
                  "provider": {"@id": SITE + "#studio"}, "areaServed": [{"@type": a, "name": n} for a, n in areas]})
    if p.get('faq'):
        g.append({"@type": "FAQPage", "@id": url + "#faq", "mainEntity": [{"@type": "Question", "name": J(t(q)), "acceptedAnswer": {"@type": "Answer", "text": J(t(a))}} for q, a in p['faq']]})
    s = json.dumps({"@context": "https://schema.org", "@graph": g}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return f'    <script type="application/ld+json" id="ld-page">{s}</script>\n'

def nav(p):
    n = NAV if p['kind'] == 'trade' else NAV_PLAIN
    if p['kind'] == 'trade': n = n.replace(' aria-current="page"', '')
    n, k = re.subn(r'<li><a href="bn/[^"]*" class="lang-switch"', f'<li><a href="bn/{p["rel"]}" class="lang-switch"', n); assert k == 1
    return n

def crumbs(p):
    parts = []
    for lab, href in p['crumbs']:
        parts.append(f'<a href="{href}">{t(lab)}</a>' if href else f'<span aria-current="page">{t(lab)}</span>')
    sep = '<span aria-hidden="true">/</span>'
    return f'<div class="ex-crumbs" role="navigation" aria-label="{T("Breadcrumb")}">' + sep.join(parts) + '</div>'

def figure(f, eager=True):
    src, w, h = img_for(f[0])
    return f'''        <figure>
            <img src="{src}" alt="{esc(f[1])}" width="{w}" height="{h}"{' fetchpriority="high"' if eager else ' loading="lazy"'}>
            <figcaption>{t(f[2])}</figcaption>
        </figure>'''

def head2(h, p=None):
    return f'''        <div class="ex-section-head">
            <h2>{t(h)}</h2>
            {f'<p>{t(p)}</p>' if p else ''}
            <div class="gold-line"></div>
        </div>'''

def projects(p):
    out = []
    for slug, cap, im, alt in p['projects']:
        name, loc = PROJ[slug]
        src, w, h = img_for(im)
        out.append(f'''            <article class="lp-proj">
                <a href="projects/{slug}.html"><img src="{src}" alt="{esc(alt)}" width="{w}" height="{h}" loading="lazy"></a>
                <div class="lp-proj-body">
                    <h3><a href="projects/{slug}.html">{t(name)}</a></h3>
                    <p class="lp-loc">{t(loc)}</p>
                    <p>{t(cap)}</p>
                </div>
            </article>''')
    return f'''    <section class="lp-sec alt" id="projects">
{head2(*p['projects_head'])}
        <div class="lp-proj-grid">
{chr(10).join(out)}
        </div>
    </section>
'''

def link_group(hd, links):
    a = '\n'.join(f'            <a href="{href}">{t(lab)}</a>' for lab, href in links)
    return f'''      <div class="lp-link-group">
{head2(*hd)}
        <div class="lp-links">
{a}
        </div>
      </div>'''

def faq(p):
    items = '\n'.join(f'                <details class="ex-faq-item"><summary>{t(q)}</summary><p>{t(a)}</p></details>' for q, a in p['faq'])
    return f'''    <section class="ex-faq" id="faq">
{head2(FAQ_H)}
        <div class="ex-faq-list">
{items}
        </div>
    </section>
'''

def cta():
    return f'''    <section class="ex-cta">
        <h2>{t(CTA['h2'])}</h2>
        <p>{t(CTA['p'])}</p>
        <div class="ex-cta-buttons">
            <a href="contact.html" class="btn-solid-gold"><i class="fa-regular fa-envelope"></i> {T('Get in Touch')}</a>
            <a href="consultation.html" class="btn-outline-dark"><i class="fa-regular fa-calendar" style="margin-right:8px;"></i> {T('Request a Project Consultation')}</a>
        </div>
    </section>
'''

def main(p):
    m = [f'''    <section class="ex-hero">
        {crumbs(p)}
        <h1>{t(p['h1'])}</h1>
        <h2>{t(p['h2'])}</h2>
        <div class="gold-line"></div>
        <p class="ex-hero-sub">{t(p['sub'])}</p>
    </section>
''']
    paras = '\n'.join(f'            <p>{t(x)}</p>' for x in p['intro'])
    if p.get('figure'):
        m.append(f'''    <section class="ex-intro">
        <div>
{paras}
        </div>
{figure(p['figure'])}
    </section>
''')
    else:
        m.append(f'''    <section class="lp-intro-solo">
{paras}
    </section>
''')
    if p['kind'] == 'hub':
        cards = []
        for name, txt, href in p['towns']:
            more = ''
            if href:
                lab = T('See projects', 'প্রজেক্ট দেখুন') if href.startswith('projects/') else T('Read more', 'আরও পড়ুন')
                more = f'\n                <a href="{href}">{lab}</a>'
            cards.append(f'            <article class="lp-town">\n                <h3>{t(name)}</h3>\n                <p>{t(txt)}</p>{more}\n            </article>')
        m.append(f'''    <section class="lp-sec" id="towns">
{head2(*p['towns_head'])}
        <div class="lp-towns">
{chr(10).join(cards)}
        </div>
    </section>
    <section class="lp-sec alt" id="work">
{link_group(LINKS_WORK, WORK_LINKS)}
    </section>
''')
    if p.get('cards'):
        cs = '\n'.join(f'            <div class="ex-coord-item"><i class="{ic}" aria-hidden="true"></i><h3>{t(h)}</h3><p>{t(x)}</p></div>' for ic, h, x in p['cards'])
        m.append(f'''    <section class="lp-sec" id="work">
{head2(*p['cards_head'])}
        <div class="lp-cards">
{cs}
        </div>
    </section>
''')
    if p.get('steps'):
        ss = '\n'.join(f'            <div class="lp-step"><h3>{t(h)}</h3><p>{t(x)}</p></div>' for h, x in p['steps'])
        m.append(f'''    <section class="lp-sec alt" id="how">
{head2(HOW)}
        <div class="lp-steps">
{ss}
        </div>
    </section>
''')
    if p.get('projects'):
        m.append(projects(p).replace('lp-sec alt', 'lp-sec' if p.get('steps') else 'lp-sec alt'))
    if p['kind'] == 'trade':
        m.append(f'''    <section class="lp-sec alt" id="more">
{link_group(LINKS_TOWNS, TOWN_LINKS)}
{link_group(LINKS_OTHER, trade_links(p['rel']))}
{link_group(LINKS_DESIGN, DESIGN_LINKS[:3])}
    </section>
''')
    if p['kind'] == 'town':
        m.append(f'''    <section class="lp-sec" id="work">
{link_group(LINKS_WORK, WORK_LINKS)}
    </section>
''')
    m.append(faq(p)); m.append(cta())
    return '<main>\n\n' + '\n'.join(m) + '\n</main>\n'

def render(p):
    h = HEAD_TOP + head(p) + SITE_LD + '\n' + ld(p) + '    ' + AFTER_SEO + STYLE.replace('    </style>', EXTRA_CSS + '    </style>') + '\n</head>\n<body>\n\n' + nav(p) + '\n' + main(p) + TAIL
    return h

if __name__ == '__main__':
    import collections
    from_existing = {}
    sys.path.insert(0, ROOT + '/scripts/bn')
    from tok import units
    # existing translations (for strings shared with other pages)
    D = {}
    sd = ROOT + '/scripts/bn/strings'
    for f in sorted(os.listdir(sd)):
        if f.startswith('src_') and f[4:-5] not in {q['key'] for q in PAGES} and f != 'src_all.json':
            s = json.load(open(sd + '/' + f)); tr = json.load(open(sd + '/tr_' + f[4:]))
            for a, b in zip(s, tr): D.setdefault(a, b)
    if os.path.exists(sd + '/extra.json'):
        for a, b in json.load(open(sd + '/extra.json')): D[a] = b
    for p in PAGES:
        PAIRS_before = set(PAIRS)
        html_ = render(p)
        out = ROOT + '/' + p['rel'] + 'index.html'
        os.makedirs(os.path.dirname(out), exist_ok=True)
        open(out, 'w', encoding='utf-8').write(html_)
        src, tr, miss = [], [], []
        for k, s0, e0, text in units(html_):
            if text in src: continue
            b = PAIRS.get(text) or D.get(text)
            if b is None: miss.append(text); continue
            src.append(text); tr.append(b)
        json.dump(src, open(f'{sd}/src_{p["key"]}.json', 'w'), ensure_ascii=False, indent=0)
        json.dump(tr, open(f'{sd}/tr_{p["key"]}.json', 'w'), ensure_ascii=False, indent=0)
        print(p['rel'], len(html_) // 1024, 'KB', len(src), 'strings', 'MISSING:' if miss else '', miss[:20])
