"""Write sitemap.xml: static pages, their Bengali versions (bn/), plus each project page in English and Bengali (projects/*.md)."""
import os, datetime
SITE = "https://adscreativespace.com/"
today = datetime.date.today().isoformat()
static = [("", "1.0", "weekly"), ("projects.html", "0.9", "weekly"), ("services.html", "0.9", "monthly"),
          ("about.html", "0.8", "monthly"), ("founder.html", "0.8", "monthly"), ("gallery.html", "0.8", "weekly"), ("packages.html", "0.8", "monthly"),
          ("interior-design-execution/", "0.9", "monthly"),
          ("interior-design-execution/false-ceiling/", "0.8", "monthly"), ("interior-design-execution/marble-tiles/", "0.8", "monthly"),
          ("interior-design-execution/carpentry-furniture/", "0.8", "monthly"), ("interior-design-execution/painting/", "0.8", "monthly"),
          ("interior-design-execution/electrical-plumbing/", "0.8", "monthly"),
          ("service-areas/", "0.8", "monthly"), ("service-areas/gangarampur/", "0.8", "monthly"),
          ("service-areas/balurghat/", "0.8", "monthly"), ("service-areas/kaliaganj/", "0.8", "monthly"),
          ("contact.html", "0.8", "yearly"), ("consultation.html", "0.7", "yearly"),
          ("terms.html", "0.3", "yearly"), ("privacy.html", "0.3", "yearly")]
urls = [(SITE + p, pr, cf) for p, pr, cf in static]
# Bengali versions (bn/), one step lower priority
urls += [(SITE + "bn/" + p, str(round(float(pr) - 0.1, 1)), cf) for p, pr, cf in static]
for n in sorted(os.listdir("projects")):
    if n.endswith(".md"):
        urls.append((SITE + "projects/" + n[:-3] + ".html", "0.8", "monthly"))      # own page (scripts/prerender_projects.mjs)
        urls.append((SITE + "bn/projects/" + n[:-3] + ".html", "0.7", "monthly"))
out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for u, pr, cf in urls:
    out.append(f"  <url><loc>{u.replace('&', '&amp;')}</loc><lastmod>{today}</lastmod><changefreq>{cf}</changefreq><priority>{pr}</priority></url>")
out.append("</urlset>")
open("sitemap.xml", "w").write("\n".join(out) + "\n")
print(len(urls), "urls")
