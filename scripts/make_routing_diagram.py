"""Рисует схему маршрутов docs/routing-diagram.png (SVG -> PNG через Chrome/Playwright)."""
import os
from xml.sax.saxutils import escape

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'docs')

# (id, parent, путь, компонент, право, тип)  тип: root | public | layout | page | lazy | redirect | error
NODES = [
    ('root', None, '/', 'RootLayout', 'полоса загрузки, ScrollRestoration', 'root'),
    ('login', 'root', 'login', 'LoginPage', 'публичная', 'public'),
    ('prot', 'root', '(protected)', 'ProtectedRoute + AppLayout', 'нужен вход', 'layout'),
    ('dash', 'prot', 'index', 'DashboardPage', 'нужен вход', 'page'),
    ('profile', 'prot', 'profile', 'ProfilePage', 'profile:view', 'page'),
    ('students', 'prot', 'students', '(группа)', 'students:read', 'layout'),
    ('slist', 'students', 'index', 'StudentsPage  ?q=&risk=&case=&page=', '', 'page'),
    ('sid', 'students', ':studentId', 'StudentLayout (вкладки)', '', 'layout'),
    ('sov', 'sid', 'index', 'StudentOverview', '', 'page'),
    ('ssig', 'sid', 'signals', 'StudentSignals (мультимодальные)', '', 'page'),
    ('spred', 'sid', 'predictions', 'StudentPredictions', '', 'page'),
    ('model', 'prot', 'model', 'ModelPage  ?status=', 'model:read', 'layout'),
    ('midx', 'model', 'index', 'ModelHint', '', 'page'),
    ('mver', 'model', ':version', 'ModelDetails', '', 'page'),
    ('well', 'prot', 'wellbeing', 'WellbeingLayout (вкладки)', 'wellbeing:self', 'layout'),
    ('wh', 'well', 'index', 'MyCheckins', '', 'page'),
    ('wc', 'well', 'check-in', 'CheckinForm + route action', '', 'page'),
    ('wcon', 'well', 'consent', 'ConsentPage', '', 'page'),
    ('reports', 'prot', 'reports', 'ReportsPage (Analytics)', 'reports:read', 'lazy'),
    ('admin', 'prot', 'admin', 'AdminLayout (вкладки)', 'users:manage', 'lazy'),
    ('aidx', 'admin', 'index', '→ /admin/users', '', 'redirect'),
    ('ausers', 'admin', 'users', 'UsersPage', '', 'lazy'),
    ('aroles', 'admin', 'roles', 'RolesPage', '', 'lazy'),
    ('nf', 'prot', '*', 'NotFoundPage (404)', '', 'error'),
]
STYLE = {
    'root': ('#0f1b3d', '#0f1b3d', '#ffffff', ''),
    'public': ('#f2f4f7', '#98a2b3', '#1c2333', ''),
    'layout': ('#e6ecfb', '#1e40af', '#1c2333', ''),
    'page': ('#ffffff', '#98a2b3', '#1c2333', ''),
    'lazy': ('#fff4ec', '#f47230', '#1c2333', '6 4'),
    'redirect': ('#ffffff', '#98a2b3', '#5d6679', '3 3'),
    'error': ('#fff5f4', '#d92d20', '#1c2333', ''),
}
W, H, COLW, ROWH, PADX, PADY = 250, 52, 290, 64, 30, 90

children = {}
for n in NODES:
    children.setdefault(n[1], []).append(n[0])
info = {n[0]: n for n in NODES}
depth, pos = {}, {}
row = [0]

def place(node, d):
    depth[node] = d
    kids = children.get(node, [])
    if not kids:
        pos[node] = row[0]; row[0] += 1
    else:
        for k in kids:
            place(k, d + 1)
        pos[node] = (pos[kids[0]] + pos[kids[-1]]) / 2

place('root', 0)
width = PADX * 2 + COLW * 4 + W
height = PADY + row[0] * ROWH + 110
xy = {k: (PADX + depth[k] * COLW, PADY + pos[k] * ROWH) for k in info}

parts = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" font-family="DejaVu Sans, Arial, sans-serif">',
         f'<rect width="{width}" height="{height}" fill="#ffffff"/>',
         f'<text x="{PADX}" y="38" font-size="22" font-weight="bold" fill="#1c2333">EduSense — архитектура маршрутизации (React Router 7, data router)</text>',
         f'<text x="{PADX}" y="62" font-size="13" fill="#5d6679">Каждый узел: сегмент пути · компонент · право доступа, проверяемое в loader. Дочерние маршруты рендерятся в &lt;Outlet /&gt; родителя.</text>']
for k, (_id, parent, *_rest) in info.items():
    if parent:
        x1, y1 = xy[parent][0] + W, xy[parent][1] + H / 2
        x2, y2 = xy[k][0], xy[k][1] + H / 2
        mx = x1 + 20
        parts.append(f'<path d="M{x1} {y1} H{mx} V{y2} H{x2}" fill="none" stroke="#b8c0d3" stroke-width="1.5"/>')
for k, (_id, _p, path, comp, perm, kind) in info.items():
    x, y = xy[k]
    fill, stroke, color, dash = STYLE[kind]
    d = f' stroke-dasharray="{dash}"' if dash else ''
    parts.append(f'<rect x="{x}" y="{y}" width="{W}" height="{H}" rx="9" fill="{fill}" stroke="{stroke}" stroke-width="1.6"{d}/>')
    parts.append(f'<text x="{x + 12}" y="{y + 21}" font-size="14" font-weight="bold" fill="{color}">{escape(path)}</text>')
    sub = color if kind == 'root' else '#5d6679'
    parts.append(f'<text x="{x + 12}" y="{y + 40}" font-size="11.5" fill="{sub}">{escape(comp)}</text>')
    if perm and kind not in ('root',):
        tw = 7.0 * len(perm) + 14
        tx = x + W - tw - 8
        if perm in ('публичная', 'нужен вход', '—'):
            parts.append(f'<text x="{x + W - 10}" y="{y + 21}" font-size="11" fill="#5d6679" text-anchor="end">{escape(perm)}</text>')
        else:
            parts.append(f'<rect x="{tx}" y="{y + 8}" width="{tw}" height="18" rx="9" fill="#dcfae6"/>')
            parts.append(f'<text x="{tx + tw / 2}" y="{y + 21}" font-size="11" fill="#05603a" text-anchor="middle" font-family="DejaVu Sans Mono, monospace">{escape(perm)}</text>')
    if kind == 'lazy':
        parts.append(f'<text x="{x + W - 10}" y="{y + 42}" font-size="10.5" fill="#c4320a" text-anchor="end" font-weight="bold">LAZY</text>')

ly = height - 70
legend = [('layout', 'общий layout (Outlet)'), ('page', 'страница'), ('lazy', 'lazy-модуль (отдельный JS-файл)'),
          ('public', 'публичный маршрут'), ('error', 'ошибка / 404')]
lx = PADX
for kind, label in legend:
    fill, stroke, _c, dash = STYLE[kind]
    d = f' stroke-dasharray="{dash}"' if dash else ''
    parts.append(f'<rect x="{lx}" y="{ly}" width="26" height="16" rx="4" fill="{fill}" stroke="{stroke}" stroke-width="1.5"{d}/>')
    parts.append(f'<text x="{lx + 34}" y="{ly + 13}" font-size="12.5" fill="#1c2333">{label}</text>')
    lx += 44 + 7.4 * len(label) + 20
ly2 = ly + 28
parts.append(f'<rect x="{PADX}" y="{ly2}" width="74" height="16" rx="8" fill="#dcfae6"/><text x="{PADX + 37}" y="{ly2 + 12.5}" font-size="11" fill="#05603a" text-anchor="middle">право</text>')
parts.append(f'<text x="{PADX + 84}" y="{ly2 + 13}" font-size="12.5" fill="#1c2333">проверяется в loader: нет права → 403 (errorElement), нет входа → /login?from=…</text>')
parts.append('</svg>')

import tempfile
svg_path = os.path.join(tempfile.gettempdir(), 'routing-diagram.svg')  # SVG — промежуточный файл
with open(svg_path, 'w', encoding='utf-8') as f:
    f.write('\n'.join(parts))
print('saved', svg_path, width, height)

try:
    import asyncio
    from playwright.async_api import async_playwright

    async def to_png():
        async with async_playwright() as p:
            kw = {'args': ['--no-sandbox']}
            if os.environ.get('CHROME_PATH'):
                kw['executable_path'] = os.environ['CHROME_PATH']
            b = await p.chromium.launch(**kw)
            page = await b.new_page(viewport={'width': width, 'height': height}, device_scale_factor=2)
            await page.goto('file://' + os.path.abspath(svg_path))
            await page.screenshot(path=os.path.join(OUT, 'routing-diagram.png'))
            await b.close()
    asyncio.run(to_png())
    print('saved PNG')
except ImportError:
    print('Playwright не установлен — PNG не создан (SVG готов)')
