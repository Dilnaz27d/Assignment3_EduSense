"""
Замер сетевых запросов EduSense (Assignment 3, Task 4).

Что измеряется (на production-сборке, API с задержкой 500 мс):
  1. Быстрый ввод в поиск (интервал 80 мс)  -> сколько запросов ушло на сервер
  2. Медленный ввод (интервал 400 мс)         -> сколько запросов отменено, верный ли итог
  3. «Назад» со страницы студента к списку    -> сколько запросов (кэш)
  4. Повторное открытие той же страницы        -> сколько запросов (кэш 30 с)
  5. Lazy-модули: когда загружаются файлы reports/admin
  6. Обход интерфейса: прямой запрос с токеном обычного пользователя

Запуск (нужен Python 3 и Playwright):
  pip install playwright && playwright install chromium
  npm run build
  API_DELAY=500 npm run api          (Windows PowerShell: $env:API_DELAY=500; npm run api)
  npm run preview                    (в другом терминале)
  python scripts/measure_requests.py
"""
import asyncio
import json
import os
import sys

from playwright.async_api import async_playwright

BASE = os.environ.get('APP_URL', 'http://localhost:4173')
API = os.environ.get('API_URL', 'http://localhost:3001')
CHROME = os.environ.get('CHROME_PATH')  # необязательно: путь к установленному Chrome


class NetLog:
    """Считает запросы к /students: отправленные, завершённые и отменённые."""

    def __init__(self, page):
        self.events = []
        page.on('request', lambda r: self._add('sent', r))
        page.on('requestfinished', lambda r: self._add('done', r))
        page.on('requestfailed', lambda r: self._add('failed', r))

    def _add(self, kind, request):
        if '/students' in request.url and request.method == 'GET' and ':3001' in request.url:
            self.events.append((kind, request.url))

    def reset(self):
        self.events.clear()

    def count(self, kind):
        return sum(1 for k, _ in self.events if k == kind)

    def summary(self):
        return {'sent': self.count('sent'), 'completed': self.count('done'), 'aborted': self.count('failed')}


async def login(page, role_button):
    await page.goto(f'{BASE}/login')
    await page.get_by_role('button', name=role_button).click()
    await page.wait_for_selector('text=Welcome')


async def type_and_wait(page, text, delay_ms):
    box = page.get_by_label('Search students')
    for ch in text:
        await box.press_sequentially(ch)
        await page.wait_for_timeout(delay_ms)
    await page.wait_for_function(f"new URLSearchParams(location.search).get('q') === {json.dumps(text)}")
    await page.wait_for_load_state('networkidle')
    await page.wait_for_timeout(300)


async def main():
    results = {}
    async with async_playwright() as p:
        launch = {'args': ['--no-sandbox']}
        if CHROME:
            launch['executable_path'] = CHROME
        browser = await p.chromium.launch(**launch)
        page = await browser.new_page(viewport={'width': 1280, 'height': 800})
        net = NetLog(page)
        chunks = []
        page.on('request', lambda r: chunks.append(r.url.split('/')[-1]) if r.url.endswith('.js') else None)

        await login(page, 'Counselor')
        await page.goto(f'{BASE}/students')
        await page.wait_for_selector('[data-testid=students-count]')

        async def clear_search():
            await page.get_by_label('Search students').fill('')
            await page.wait_for_load_state('networkidle')
            await page.wait_for_timeout(400)

        # 1. Быстрый ввод: 5 символов с интервалом 80 мс (быстрее debounce 300 мс)
        net.reset()
        await type_and_wait(page, 'askar', 80)
        results['fast_typing'] = {**net.summary(), 'keystrokes': 5,
                                  'shown': await page.inner_text('[data-testid=students-count]')}

        # 2. Медленный ввод: 400 мс между символами — debounce срабатывает на каждый
        #    символ, но ответ (500 мс) приходит позже следующего символа.
        await clear_search()
        net.reset()
        await type_and_wait(page, 'nur', 400)
        slow = net.summary()  # фиксируем ДО контрольного запроса ниже
        names = await page.locator('tbody tr td:first-child a').all_inner_texts()
        api_names = await page.evaluate(
            """async () => {
                const t = JSON.parse(localStorage.getItem('edusense-session')).token;
                const r = await fetch('%s/students?q=nur&_sort=riskScore&_order=desc&_page=1&_limit=15',
                                      { headers: { Authorization: 'Bearer ' + t } });
                return (await r.json()).map(s => s.name);
            }""" % API)
        results['slow_typing'] = {**slow, 'keystrokes': 3,
                                  'final_list_matches_query': names == api_names,
                                  'shown': await page.inner_text('[data-testid=students-count]')}

        # 3. Список -> карточка студента -> «Назад»
        await page.locator('tbody a').first.click()
        await page.wait_for_selector('text=Back to risk monitoring')
        net.reset()
        await page.go_back()
        await page.wait_for_selector('[data-testid=students-count]')
        await page.wait_for_timeout(700)
        results['back_to_list'] = {**net.summary(), 'url': page.url}

        # 4. Ещё раз тот же фильтр через меню (кэш 30 с) — переход по ссылке
        await page.get_by_role('link', name='Dashboard').click()
        await page.wait_for_selector('text=Welcome')
        net.reset()
        await page.get_by_role('link', name='Risk monitoring').first.click()
        await page.wait_for_selector('[data-testid=students-count]')
        await page.wait_for_timeout(700)
        results['reopen_within_30s'] = net.summary()

        # 5. Lazy-модули
        chunks.clear()
        await page.get_by_role('link', name='Analytics').click()
        await page.wait_for_selector('text=Average week-8 signals')
        results['lazy_reports_counselor'] = [c for c in chunks if c.startswith(('reports', 'admin'))]

        # Обычный пользователь: проверка права выполняется до загрузки данных
        await page.get_by_role('button', name='Log out').click()
        await login(page, 'Student')
        chunks.clear()
        net.reset()
        await page.goto(f'{BASE}/students')
        await page.wait_for_selector('[data-testid=forbidden-page]')
        results['student_opens_students'] = {'forbidden_page': True, 'students_requests': net.summary()['sent']}
        chunks.clear()
        await page.goto(f'{BASE}/reports')
        await page.wait_for_selector('[data-testid=forbidden-page]')
        await page.wait_for_timeout(500)
        results['student_opens_reports'] = {'forbidden_page': True,
                                         'students_requests': net.summary()['sent'],
                                         'lazy_chunks_loaded': [c for c in chunks if c.startswith(('reports', 'admin'))]}

        # 6. Обход интерфейса: прямые вызовы API с токеном студента
        results['direct_api_as_student'] = await page.evaluate(
            """async () => {
                const t = JSON.parse(localStorage.getItem('edusense-session')).token;
                const h = { Authorization: 'Bearer ' + t };
                const st = async (url, init = {}) => (await fetch('%s' + url, { ...init, headers: { ...h, ...(init.headers || {}) } })).status;
                const mine = await (await fetch('%s/me/checkins', { headers: h })).json();
                const injected = await (await fetch('%s/me/checkins', { method: 'POST',
                    headers: { ...h, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ mood: 3, stress: 3, sleepHours: 7, studentId: 2 }) })).json();
                return {
                  'GET /students': await st('/students'),
                  'GET /signals?studentId=2': await st('/signals?studentId=2'),
                  'GET /checkins (all students)': await st('/checkins'),
                  'DELETE /students/1': await st('/students/1', { method: 'DELETE' }),
                  'GET /users': await st('/users'),
                  'GET /me/checkins: other students in answer': mine.filter(c => c.studentId !== 1).length,
                  'POST /me/checkins with studentId=2: saved for studentId': injected.studentId,
                  'GET /students (no token)': (await fetch('%s/students')).status,
                };
            }""" % (API, API, API, API))

        await browser.close()

    print(json.dumps(results, indent=2, ensure_ascii=False))
    out = os.path.join(os.path.dirname(__file__), '..', 'docs', 'measurements.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    return 0


if __name__ == '__main__':
    sys.exit(asyncio.run(main()))
