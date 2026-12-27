from playwright.sync_api import sync_playwright
src = open('/home/claude/echecs/src/pieces.svg').read()
knight = ('<svg x="5" y="4" width="54" height="54" viewBox="0 0 45 45" style="--pf:#FFF6E8;--ps:#1D2347;--pdc:#1D2347;--peye:#1D2347"><use href="#pc-n"/></svg>'
          '<circle cx="25.6" cy="21.4" r="4.4" fill="#fff" stroke="#1D2347" stroke-width="1.6"/><circle cx="24.6" cy="21.8" r="2.1" fill="#1D2347"/>'
          '<path d="M22.5 37.5c6 3 13 3 19.5-.5" stroke="#FF6A5C" stroke-width="4.5" fill="none" stroke-linecap="round"/>')
def page(full, scale):
    bg = '<rect width="64" height="64" fill="#FFC23D"/>' if full else '<circle cx="32" cy="32" r="31" fill="#FFC23D"/>'
    return f'''<html><head><style>.pf {{ fill: var(--pf); stroke: var(--ps); stroke-width: 1.7; stroke-linejoin: round; }} .pd {{ fill: none; stroke: var(--pdc); stroke-width: 1.5; stroke-linecap: round; }} .ps {{ fill: var(--peye); }}</style></head><body style="margin:0;background:transparent">{src}
<svg id="ic" width="512" height="512" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">{bg}
<g transform="translate(32 33) scale({scale}) translate(-32 -32)">{knight}</g></svg></body></html>'''
with sync_playwright() as p:
    br = p.chromium.launch()
    for name, full, scale, size in [('icon-512', False, 1, 512), ('icon-192', False, 1, 192), ('maskable-512', True, 0.72, 512), ('apple-touch-icon', True, 0.8, 180)]:
        pg = br.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=size / 512)
        pg.set_content(page(full, scale)); pg.wait_for_timeout(200)
        pg.locator('#ic').screenshot(path=f'/home/claude/echecs/pwa/icons/{name}.png', omit_background=not full)
        pg.close()
    br.close()
