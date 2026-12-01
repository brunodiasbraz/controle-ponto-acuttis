import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { completeOnboarding, deleteCompensatoryDayOff, importMarks, isDuplicate, one, query, onboardingComplete, saveSetting, setting, transaction } from './db.js';
import { dashboard } from './dashboard.js';
import { localDate, minutes, shiftTargetForDayOff, weekday } from './calc.js';
import { authenticate, createSession, deleteSession, getSession, register, requestPasswordReset, resetPassword, sessionMaxAge, setUserPassword } from './auth.js';
import { assignSchedule, createSchedule, getSchedule, scheduleList } from './work-schedules.js';
import { holidayName } from './holidays.js';

const port = Number(process.env.PORT || 3000);
const publicRoot = resolve('public');
const appOrigin = process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).origin : '';
if (process.env.NODE_ENV === 'production' && !appOrigin)
  throw new Error('Defina APP_ORIGIN com a URL HTTPS pública da aplicação em produção.');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const json = (res, status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
// Tema de Natal: só é incluído na página quando CHRISTMAS_THEME=true.
const christmasTheme = process.env.CHRISTMAS_THEME === 'true';
const stripChristmas = html => html.replace(/^.*\/christmas\.(css|js).*\r?\n/gm, '');
const cookieSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
const cookieName = cookieSecure ? '__Host-ponto_session' : 'ponto_session';
const loginAttempts = new Map();
function requestCookie(req, name) {
  const cookie = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : '';
}
function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie', `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(sessionMaxAge / 1000)}${cookieSecure ? '; Secure' : ''}`);
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${cookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${cookieSecure ? '; Secure' : ''}`);
}
function enforceOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) throw Object.assign(new Error('Requisição sem origem válida.'), { status: 403 });
  try {
    const parsedOrigin = new URL(origin);
    if (appOrigin ? parsedOrigin.origin !== appOrigin : parsedOrigin.host !== req.headers.host) throw new Error();
  } catch {
    throw Object.assign(new Error('Origem não permitida.'), { status: 403 });
  }
}
function rateLimitKey(req) { return req.socket.remoteAddress || 'unknown'; }
async function body(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 2_000_000) throw Object.assign(new Error('Arquivo muito grande.'), { status: 413 });
  }
  try { return JSON.parse(text || '{}'); } catch { throw Object.assign(new Error('JSON inválido.'), { status: 400 }); }
}
const validDate = value => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value || '') && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET') enforceOrigin(req);
      if (req.method === 'GET' && url.pathname === '/api/auth/status') {
        const user = await getSession(requestCookie(req, cookieName));
        return json(res, 200, { authenticated: !!user, user: user ? { username: user.username, role: user.role } : null });
      }
      if (req.method === 'POST' && ['/api/auth/login', '/api/auth/register'].includes(url.pathname)) {
        const key = rateLimitKey(req);
        const attempt = loginAttempts.get(key) || { count: 0, until: 0 };
        if (attempt.until > Date.now()) throw Object.assign(new Error('Muitas tentativas. Aguarde alguns minutos e tente novamente.'), { status: 429 });
        const input = await body(req);
        try {
          const user = url.pathname.endsWith('/register')
            ? await register(input.username, input.password, input.email)
            : await authenticate(input.username, input.password);
          if (!user) throw Object.assign(new Error('Usuário ou senha incorretos.'), { status: 401 });
          loginAttempts.delete(key);
          const session = await createSession(user.id);
          setSessionCookie(res, session.token);
          return json(res, url.pathname.endsWith('/register') ? 201 : 200, { authenticated: true, user: { username: user.username, role: user.role } });
        } catch (error) {
          if (![400, 409].includes(error.status)) {
            attempt.count++;
            if (attempt.count >= 5) { attempt.count = 0; attempt.until = Date.now() + 15 * 60 * 1000; }
            loginAttempts.set(key, attempt);
          }
          throw error;
        }
      }
      if (req.method === 'POST' && url.pathname === '/api/auth/forgot') {
        await requestPasswordReset((await body(req)).email);
        return json(res, 200, { ok: true, message: 'Se o email estiver cadastrado, enviaremos um código válido por 15 minutos.' });
      }
      if (req.method === 'POST' && url.pathname === '/api/auth/reset') {
        const input = await body(req);
        await resetPassword(input.email, input.code, input.password);
        return json(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
        await deleteSession(requestCookie(req, cookieName));
        clearSessionCookie(res);
        return json(res, 200, { authenticated: false });
      }
      const user = await getSession(requestCookie(req, cookieName));
      if (!user) return json(res, 401, { error: 'Faça login para continuar.', unauthenticated: true });
      const userId = user.id;
      if (url.pathname.startsWith('/api/admin/')) {
        if (user.role !== 'superadmin') return json(res, 403, { error: 'Acesso restrito ao superadministrador.' });
        if (req.method === 'GET' && url.pathname === '/api/admin/users') {
          const today = localDate();
          const month = today.slice(0, 7);
          const users = [];
          for (const account of await query('SELECT id,username,role FROM users ORDER BY username')) {
            const data = await dashboard(month, today, account.id);
            users.push({ id: account.id, username: account.username, balance: data.summary.generalBalance + data.summary.balance });
          }
          return json(res, 200, { users });
        }
        const detailMatch = url.pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
        if (req.method === 'GET' && detailMatch) {
          const account = await one('SELECT id,username FROM users WHERE id=?', [decodeURIComponent(detailMatch[1])]);
          if (!account) return json(res, 404, { error: 'Usuário não encontrado.' });
          const today = localDate();
          const requested = url.searchParams.get('month');
          const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(requested || '') ? requested : today.slice(0, 7);
          const data = await dashboard(month, today, account.id);
          return json(res, 200, { username: account.username, month, today: data.today, days: data.days, summary: data.summary });
        }
        const passwordMatch = url.pathname.match(/^\/api\/admin\/users\/([^/]+)\/password$/);
        if (req.method === 'PUT' && passwordMatch) {
          const input = await body(req);
          const accountId = decodeURIComponent(passwordMatch[1]);
          if (!(await one('SELECT id FROM users WHERE id=?', [accountId]))) return json(res, 404, { error: 'Usuário não encontrado.' });
          await setUserPassword(accountId, input.password);
          return json(res, 200, { ok: true });
        }
      }
      if (req.method === 'GET' && url.pathname === '/api/account/email') {
        const account = await one('SELECT email FROM users WHERE id=?', [userId]);
        return json(res, 200, { email: account?.email || '' });
      }
      if (req.method === 'PUT' && url.pathname === '/api/account/email') {
        const input = await body(req);
        const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254)
          throw Object.assign(new Error('Informe um email válido.'), { status: 400 });
        try { await query('UPDATE users SET email=? WHERE id=?', [email, userId]); }
        catch (error) { if (isDuplicate(error)) throw Object.assign(new Error('Esse email já está associado a outra conta.'), { status: 409 }); throw error; }
        return json(res, 200, { ok: true, email });
      }
      if (req.method === 'GET' && url.pathname === '/api/work-schedules') return json(res, 200, await scheduleList(userId));
      if (req.method === 'POST' && url.pathname === '/api/work-schedules') return json(res, 201, await createSchedule(userId, await body(req)));
      if (req.method === 'PUT' && url.pathname === '/api/work-schedules/assign') {
        const input = await body(req); await assignSchedule(userId, input.scheduleId);
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET' && url.pathname === '/api/dashboard') {
        const today = localDate();
        return json(res, 200, { ...(await dashboard(url.searchParams.get('month') || today.slice(0, 7), today, userId)), sync: { lastSync: (await setting(userId, 'last_sync', '')) || null, lastError: null, connecting: false } });
      }
      if (req.method === 'GET' && url.pathname === '/api/onboarding') return json(res, 200, { complete: await onboardingComplete(userId) });
      if (req.method === 'POST' && url.pathname === '/api/onboarding/complete') {
        if (!(await setting(userId, 'tolerance_minutes', ''))) {
          throw Object.assign(new Error('Configure sua jornada antes de começar.'), { status: 409 });
        }
        await completeOnboarding(userId);
        return json(res, 200, { complete: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/import') {
        const input = await body(req);
        const result = await importMarks(input, userId);
        const syncedAt = input?.source === 'acuttis-extension' ? new Date().toISOString() : null;
        if (syncedAt) await saveSetting(userId, 'last_sync', syncedAt);
        return json(res, 200, { ...result, syncedAt });
      }
      if (req.method === 'POST' && url.pathname === '/api/shifts') {
        const input = await body(req);
        if (!validDate(input.dutyDate) || !validDate(input.dayOffDate) || input.dayOffDate === input.dutyDate || ![1, 2, 3, 4, 5].includes(weekday(input.dayOffDate)) || holidayName(input.dayOffDate)) throw Object.assign(new Error('Informe datas diferentes e escolha para a folga um dia útil que não seja feriado.'), { status: 400 });
        const conflict = await one('SELECT id FROM shift_provisions WHERE user_id = ? AND (duty_date IN (?,?) OR day_off_date IN (?,?))', [userId, input.dutyDate, input.dayOffDate, input.dutyDate, input.dayOffDate]);
        if (conflict) throw Object.assign(new Error('Uma dessas datas já pertence a outro plantão.'), { status: 409 });
        const targetMinutes = shiftTargetForDayOff(input.dayOffDate);
        const result = await query('INSERT INTO shift_provisions(user_id,duty_date,day_off_date,duty_target_minutes) VALUES(?,?,?,?)', [userId, input.dutyDate, input.dayOffDate, targetMinutes]);
        return json(res, 201, { id: Number(result.insertId), targetMinutes });
      }
      if (req.method === 'DELETE' && url.pathname.startsWith('/api/shifts/')) {
        const id = Number(url.pathname.slice('/api/shifts/'.length));
        if (!Number.isSafeInteger(id) || id < 1) return json(res, 400, { error: 'Plantão inválido.' });
        const result = await query('DELETE FROM shift_provisions WHERE id = ? AND user_id = ?', [id, userId]);
        return json(res, result.affectedRows ? 200 : 404, { ok: !!result.affectedRows });
      }
      if (req.method === 'PUT' && url.pathname === '/api/day') {
        const input = await body(req);
        if (!validDate(input.date) || !Number.isInteger(input.targetMinutes) || input.targetMinutes < 0 || input.targetMinutes > 1440 || String(input.note || '').length > 200) throw Object.assign(new Error('Dados do dia inválidos.'), { status: 400 });
        await query("INSERT INTO day_settings(user_id,date,target_minutes,note,kind) VALUES(?,?,?,?,'adjustment') ON DUPLICATE KEY UPDATE target_minutes=VALUES(target_minutes),note=VALUES(note),kind='adjustment'", [userId, input.date, input.targetMinutes, String(input.note || '')]);
        return json(res, 200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/day-off') {
        const input = await body(req);
        if (!validDate(input.date)) throw Object.assign(new Error('Data da folga inválida.'), { status: 400 });
        if (holidayName(input.date)) throw Object.assign(new Error('Essa data já é feriado e não gera jornada prevista.'), { status: 409 });
        const conflict = await one('SELECT id FROM shift_provisions WHERE user_id = ? AND (duty_date = ? OR day_off_date = ?)', [userId, input.date, input.date]);
        if (conflict) throw Object.assign(new Error('Essa data já está vinculada a um plantão.'), { status: 409 });
        await query("INSERT INTO day_settings(user_id,date,target_minutes,note,kind) VALUES(?,?,0,'Folga compensatória','compensatory-off') ON DUPLICATE KEY UPDATE target_minutes=0,note='Folga compensatória',kind='compensatory-off'", [userId, input.date]);
        return json(res, 201, { ok: true, date: input.date });
      }
      if (req.method === 'DELETE' && url.pathname.startsWith('/api/day-off/')) {
        const date = decodeURIComponent(url.pathname.slice('/api/day-off/'.length));
        if (!validDate(date)) throw Object.assign(new Error('Data da folga inválida.'), { status: 400 });
        const removed = await deleteCompensatoryDayOff(userId, date);
        return json(res, removed ? 200 : 404, { ok: removed });
      }
      if (req.method === 'PUT' && url.pathname === '/api/settings') {
        const input = await body(req);
        if (!Number.isInteger(input.toleranceMinutes) || input.toleranceMinutes < 0 || input.toleranceMinutes > 30 || (input.scheduleId !== undefined && (typeof input.scheduleId !== 'string' || !(await getSchedule(input.scheduleId))))) throw Object.assign(new Error('Configurações inválidas.'), { status: 400 });
        await transaction(async conn => {
          if (input.scheduleId !== undefined) await assignSchedule(userId, input.scheduleId, conn);
          await saveSetting(userId, 'tolerance_minutes', input.toleranceMinutes, conn);
        });
        return json(res, 200, { ok: true, scheduleId: input.scheduleId ?? null, toleranceMinutes: input.toleranceMinutes });
      }
      if (req.method === 'POST' && url.pathname === '/api/mark') {
        const input = await body(req);
        if (!validDate(input.date)) throw Object.assign(new Error('Data inválida.'), { status: 400 });
        const at = minutes(input.time);
        const markDatetime = `${input.date} ${input.time}:00`;
        await query('INSERT INTO marks(user_id,id,mark_datetime,origin) VALUES(?,?,?,?)', [userId, `manual:${crypto.randomUUID()}`, markDatetime, 'manual']);
        return json(res, 200, { ok: true, at });
      }
      if (req.method === 'DELETE' && url.pathname.startsWith('/api/mark/')) {
        const id = decodeURIComponent(url.pathname.slice('/api/mark/'.length));
        const result = await query("DELETE FROM marks WHERE user_id = ? AND id = ? AND origin = 'manual'", [userId, id]);
        return json(res, result.affectedRows ? 200 : 404, { ok: !!result.affectedRows });
      }
      return json(res, 404, { error: 'Rota não encontrada.' });
    }
    if (req.method !== 'GET') return json(res, 405, { error: 'Método não permitido.' });
    const file = resolve(publicRoot, `.${url.pathname === '/' ? '/index.html' : url.pathname}`);
    if (!file.startsWith(publicRoot + sep) && file !== publicRoot) return json(res, 403, { error: 'Acesso negado.' });
    let content = await readFile(file);
    if (file === resolve(publicRoot, 'index.html') && !christmasTheme) content = stripChristmas(content.toString('utf8'));
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(content);
  } catch (error) {
    const status = error.code === 'ENOENT' ? 404 : error.status || 500;
    if (status >= 500) console.error(error);
    // Erros do banco não vão para o cliente (podem conter SQL ou dados internos).
    json(res, status, { error: status >= 500 && error.sqlMessage !== undefined ? 'Erro interno no banco de dados.' : error.message });
  }
});
server.listen(port, process.env.HOST || '0.0.0.0', () => console.log(`Controle de Ponto disponível na porta ${port}`));
